// Copyright (C) 2026 The Syncshell Authors.
// SPDX-License-Identifier: MPL-2.0

import { completionTotal, connectionRates } from './connectionState.mjs';
import { createEventStream as defaultEventStream } from './createEventStream.mjs';
import { cloneConfig } from '../config/configValues.mjs';
import { applyEdits, configRequests } from '../config/configChanges.mjs';
import {
  createInitialState,
  reduceDaemonEvent,
  withConfig,
  withErrors,
  withSummary,
} from './sessionState.mjs';

export async function runReportedSessionAction(action, reportError) {
  try {
    await action();
  } catch (error) {
    reportError(error);
  }
}

export function createSession(
  api,
  {
    publish,
    onAuthExpired,
    refreshMs = 10000,
    connectionsMs = 3000,
    retryMs = 1000,
    createEventStream = defaultEventStream,
  } = {},
) {
  let state = createInitialState();
  let controller;
  let refreshInterval;
  let connectionsInterval;
  let readingConnections = false;
  let hydrating;
  let previousConnectionTime = 0;
  let configEvents = 0;

  function update(next) {
    if (controller?.signal.aborted) return;
    state = next;
    publish(state);
  }

  function fail(error) {
    if (controller?.signal.aborted) return;
    if (error.status === 403) onAuthExpired?.();
    update({ ...state, error, errorPasses: true });
  }

  /** For what the user asked for. It stays until it is closed or works. */
  function reportError(error) {
    if (controller?.signal.aborted) return;
    if (error.status === 403) onAuthExpired?.();
    update({ ...state, error, errorPasses: false });
  }

  const clearError = () => update({ ...state, error: null });

  function rethrowCommandError(error) {
    if (error.status === 403) onAuthExpired?.();
    throw error;
  }

  function clearUnavailableUpgradeInfo() {
    update({ ...state, upgradeInfo: null });
  }

  async function read(path, query) {
    return api.get(path, { query, signal: controller.signal });
  }

  async function refreshFolderStats() {
    const stats = await read('stats/folder');
    update({ ...state, folderStats: stats });
  }

  function rates(connections) {
    // Syncthing says when it counted; an answer can be late.
    const now = Date.parse(connections.total?.at) || Date.now();
    const result = connectionRates(
      connections,
      state,
      (now - previousConnectionTime) / 1000,
    );
    previousConnectionTime = now;
    return result;
  }

  function cleanDiscovery(cache = {}) {
    return Object.fromEntries(
      Object.entries(cache).map(([id, entry]) => [
        id,
        {
          ...entry,
          addresses: (entry.addresses || []).map((address) =>
            address.replace(/\/\?.*/, ''),
          ),
        },
      ]),
    );
  }

  async function refreshPendingOffers() {
    const [pendingDevices, pendingFolders] = await Promise.all([
      read('cluster/pending/devices'),
      read('cluster/pending/folders'),
    ]);
    update({
      ...state,
      pendingDevices: pendingDevices || {},
      pendingFolders: pendingFolders || {},
    });
  }

  async function refreshGlobalChanges() {
    // Without a timeout Syncthing waits a minute if there is nothing to tell.
    const changes = await read('events/disk', { limit: 25, timeout: 0 });
    if (changes) update({ ...state, globalChanges: changes.slice().reverse() });
  }

  // There is no event for the transfer rates.
  async function refreshConnections() {
    if (readingConnections) return;
    readingConnections = true;
    try {
      const connections = await read('system/connections');
      update({ ...state, ...rates(connections) });
    } finally {
      readingConnections = false;
    }
  }

  async function refreshSessionOverview() {
    const [system, errors, discovery] = await Promise.all([
      read('system/status'),
      read('system/error'),
      read('system/discovery'),
      refreshConnections(),
    ]);
    update({
      ...state,
      system,
      // Syncthing answers again, so what failed before is over.
      error: state.errorPasses ? null : state.error,
      discoveryCache: cleanDiscovery(discovery),
      errors: errors?.errors || [],
    });
  }

  // Only their texts tell whether a file failed or waits for a device.
  async function refreshFolderErrors(folder) {
    const model = state.model[folder];
    if (!(model?.errors > 0) || model.waitingItems !== undefined) return;
    const answer = await read('folder/errors', { folder });
    update(withErrors(state, folder, answer?.errors || []));
  }

  async function refreshFolderModels(config) {
    await Promise.all(
      config.folders
        .filter((folder) => !folder.paused)
        .map(async (folder) => {
          let model;
          try {
            model = await read('db/status', { folder: folder.id });
          } catch (error) {
            // It was removed while this was on its way.
            if (!state.config.folders.some(({ id }) => id === folder.id))
              return;
            throw error;
          }
          // Both at once, or a folder that only waits is red for a moment.
          const errors =
            model?.errors > 0 &&
            (await read('folder/errors', { folder: folder.id }).catch(
              () => null,
            ));
          const next = withSummary(state, folder.id, model);
          update(
            errors ? withErrors(next, folder.id, errors.errors || []) : next,
          );
        }),
    );
    await Promise.all(
      config.folders
        .flatMap((folder) => folder.devices || [])
        .filter(
          (device, index, devices) =>
            device.deviceID !== state.system.myID &&
            devices.findIndex((item) => item.deviceID === device.deviceID) ===
              index,
        )
        .flatMap((device) =>
          config.folders
            .filter(
              (folder) =>
                !folder.paused &&
                folder.devices.some(
                  (item) => item.deviceID === device.deviceID,
                ),
            )
            .map(async (folder) => {
              try {
                const result = await read('db/completion', {
                  device: device.deviceID,
                  folder: folder.id,
                });
                update({
                  ...state,
                  completion: {
                    ...state.completion,
                    [device.deviceID]: completionTotal({
                      ...state.completion[device.deviceID]?.folders,
                      [folder.id]: result,
                    }),
                  },
                });
              } catch (error) {
                if (error.status !== 404) fail(error);
              }
            }),
        ),
    );
  }

  // An event that arrived meanwhile brought a newer configuration.
  const unlessNewer = (config, seenEvents) =>
    seenEvents === configEvents ? config : state.config;

  async function refreshConfig() {
    const seenEvents = configEvents;
    const [config, inSync] = await Promise.all([
      read('config'),
      read('config/insync'),
    ]);
    update({
      ...withConfig(state, unlessNewer(config, seenEvents)),
      configInSync: inSync.configInSync,
    });
  }

  async function hydrateSession() {
    const seenEvents = configEvents;
    const [
      loadedConfig,
      system,
      version,
      stats,
      deviceStats,
      connections,
      inSync,
      discovery,
      pendingDevices,
      pendingFolders,
      errors,
    ] = await Promise.all(
      [
        'config',
        'system/status',
        'system/version',
        'stats/folder',
        'stats/device',
        'system/connections',
        'config/insync',
        'system/discovery',
        'cluster/pending/devices',
        'cluster/pending/folders',
        'system/error',
      ].map((path) => read(path)),
    );
    if (state.version.version && state.version.version !== version.version) {
      onAuthExpired?.();
      return;
    }
    const config = unlessNewer(loadedConfig, seenEvents);
    update({
      ...withConfig(state, config),
      online: true,
      loaded: true,
      loadedTLS: state.loadedTLS ?? !!config.gui?.useTLS,
      error: null,
      system,
      version,
      folderStats: stats,
      deviceStats,
      ...rates(connections),
      configInSync: inSync.configInSync,
      discoveryCache: cleanDiscovery(discovery),
      pendingDevices: pendingDevices || {},
      pendingFolders: pendingFolders || {},
      errors: errors?.errors || [],
    });
    await refreshFolderModels(config);
    update({ ...state, ready: true });
    refreshGlobalChanges().catch(fail);
    read('system/upgrade')
      .then((upgradeInfo) =>
        update({ ...state, upgradeInfo: upgradeInfo || null }),
      )
      .catch(clearUnavailableUpgradeInfo);
  }

  function runDaemonEventEffects(event) {
    switch (event.type) {
      case 'DeviceDisconnected':
        read('stats/device')
          .then((deviceStats) => update({ ...state, deviceStats }))
          .catch(fail);
        break;
      case 'DeviceConnected':
        refreshSessionOverview().catch(fail);
        break;
      case 'PendingDevicesChanged':
      case 'PendingFoldersChanged':
        refreshPendingOffers().catch(fail);
        break;
      case 'ConfigSaved':
        refreshFolderModels(event.data).catch(fail);
        read('config/insync')
          .then((value) =>
            update({ ...state, configInSync: value.configInSync }),
          )
          .catch(fail);
        break;
      case 'FolderSummary':
        refreshFolderErrors(event.data.folder).catch(fail);
        break;
      case 'LocalIndexUpdated':
        refreshFolderStats().catch(fail);
        refreshGlobalChanges().catch(fail);
        break;
      case 'StateChanged':
        if (event.data.from === 'scanning' && event.data.to === 'idle') {
          refreshFolderStats().catch(fail);
          refreshGlobalChanges().catch(fail);
        }
        break;
    }
  }

  function startHydration() {
    if (state.online || hydrating) return;
    hydrating = hydrateSession()
      .catch(fail)
      .finally(() => {
        hydrating = undefined;
      });
  }

  function hydrateAgain() {
    hydrating = Promise.resolve(hydrating)
      .then(hydrateSession)
      .catch(fail)
      .finally(() => {
        hydrating = undefined;
      });
  }

  function startPeriodicRefresh() {
    refreshInterval = setInterval(
      () => refreshSessionOverview().catch(fail),
      refreshMs,
    );
    connectionsInterval = setInterval(() => {
      if (state.online) refreshConnections().catch(fail);
    }, connectionsMs);
  }

  const events = createEventStream(api, {
    retryMs,
    onAuthExpired,
    onOnline: startHydration,
    onMissed: hydrateAgain,
    onOffline(error) {
      update({ ...state, online: false, error });
    },
    onEvent(event) {
      if (event.type === 'ConfigSaved') configEvents++;
      update(reduceDaemonEvent(state, event));
      runDaemonEventEffects(event);
    },
  });

  function start() {
    if (controller && !controller.signal.aborted) return;
    controller = new AbortController();
    startPeriodicRefresh();
    events.start();
  }

  async function stop() {
    controller?.abort();
    clearInterval(refreshInterval);
    clearInterval(connectionsInterval);
    await events.stop();
  }

  async function send(requests) {
    try {
      for (const { method, path, body } of requests)
        await api.request(method, path, { body, signal: controller.signal });
    } catch (error) {
      rethrowCommandError(error);
    }
    // It is saved. Failing to read it back is a problem of the connection.
    if (requests.length) await refreshConfig().catch(fail);
  }

  /** Edits the configuration as Syncthing has it now, not as shown here. */
  async function changeConfig(edit) {
    let current;
    try {
      current = await read('config');
    } catch (error) {
      rethrowCommandError(error);
    }
    const next = cloneConfig(current);
    edit(next);
    await send(configRequests(current, next));
  }

  /** Saves what was edited in a copy of the whole configuration. */
  function saveConfig(before, after) {
    return changeConfig((config) =>
      Object.assign(config, applyEdits(config, before, after)),
    );
  }

  function setPaused(kind, id, paused) {
    return changeConfig((config) => {
      for (const item of config[kind]) {
        if (kind === 'devices' && item.deviceID === state.system.myID) continue;
        if (
          id === undefined ||
          (kind === 'folders' ? item.id : item.deviceID) === id
        )
          item.paused = paused;
      }
    });
  }

  function dismissNotification(id) {
    return changeConfig((config) => {
      config.options.unackedNotificationIDs = (
        config.options.unackedNotificationIDs || []
      ).filter((value) => value !== id);
    });
  }

  async function ignorePending(device, folder, pending) {
    await changeConfig((config) => {
      if (folder) {
        const target = config.devices.find((item) => item.deviceID === device);
        target.ignoredFolders = [
          ...(target.ignoredFolders || []).filter((item) => item.id !== folder),
          { id: folder, label: pending.label, time: new Date().toISOString() },
        ];
      } else {
        config.remoteIgnoredDevices = [
          ...(config.remoteIgnoredDevices || []).filter(
            (item) => item.deviceID !== device,
          ),
          {
            deviceID: device,
            name: pending.name,
            address: pending.address,
            time: new Date().toISOString(),
          },
        ];
      }
    });
    await dismissPending(device, folder);
  }

  async function rescan(folder, sub) {
    try {
      await api.post('db/scan', {
        query: { folder, sub },
        signal: controller.signal,
      });
      clearError();
    } catch (error) {
      const { label } =
        state.config.folders.find((item) => item.id === folder) || {};
      if (folder) {
        error.message = `${label || folder}: ${error.message}`;
        error.folder = folder;
      }
      rethrowCommandError(error);
    }
  }

  async function clearErrors() {
    const seenError = state.errors.at(-1)?.when || state.seenError;
    try {
      await api.post('system/error/clear', { signal: controller.signal });
      update({ ...state, errors: [], seenError });
    } catch (error) {
      rethrowCommandError(error);
    }
  }

  async function dismissPending(device, folder) {
    try {
      await api.delete(
        folder ? 'cluster/pending/folders' : 'cluster/pending/devices',
        { query: { device, folder }, signal: controller.signal },
      );
      await refreshPendingOffers();
    } catch (error) {
      rethrowCommandError(error);
    }
  }

  async function systemAction(action) {
    try {
      await api.post('system/' + action, { signal: controller.signal });
    } catch (error) {
      rethrowCommandError(error);
    }
  }

  const configCommands = {
    saveConfig,
    changeConfig,
    setPaused,
    dismissNotification,
    ignorePending,
  };
  const systemCommands = {
    rescan,
    clearErrors,
    dismissPending,
    systemAction,
  };

  return {
    start,
    stop,
    refresh: refreshSessionOverview,
    refreshGlobalChanges,
    reportError,
    clearError,
    ...configCommands,
    ...systemCommands,
  };
}
