import { completionTotal } from './connectionState.mjs';
import { countWaiting } from './folderErrors.mjs';
import { endedTransfers, transferProgress } from './transferState.mjs';

export function createInitialState() {
  return {
    online: false,
    loaded: false,
    ready: false,
    error: null,
    errorPasses: false,
    config: { folders: [], devices: [], options: {}, gui: {} },
    system: {},
    version: {},
    model: {},
    scanProgress: {},
    folderStats: {},
    deviceStats: {},
    connections: {},
    connectionsTotal: {},
    completion: {},
    discoveryCache: {},
    pendingDevices: {},
    pendingFolders: {},
    globalChanges: [],
    errors: [],
    seenError: '',
    configInSync: true,
    downloadProgress: {},
    itemsRevision: {},
    upgradeInfo: null,
  };
}

/**
 * Takes over a configuration and forgets what was known of folders and shares
 * that are gone. A new device starts with nothing to synchronize.
 */
export function withConfig(state, config) {
  const folders = new Map(config.folders.map((folder) => [folder.id, folder]));
  const isShared = (id, deviceID) =>
    folders.get(id)?.devices?.some((member) => member.deviceID === deviceID);
  return {
    ...state,
    config,
    model: Object.fromEntries(
      Object.entries(state.model).filter(([id]) => folders.has(id)),
    ),
    completion: Object.fromEntries(
      config.devices.map(({ deviceID }) => [
        deviceID,
        completionTotal(
          Object.fromEntries(
            Object.entries(state.completion[deviceID]?.folders || {}).filter(
              ([id]) => isShared(id, deviceID),
            ),
          ),
        ),
      ]),
    ),
  };
}

/** A summary has the number of errors, but not what they are about. */
export function withSummary(state, folder, summary) {
  const { errors, waitingItems } = state.model[folder] || {};
  const known = waitingItems !== undefined && errors === summary?.errors;
  return {
    ...state,
    model: {
      ...state.model,
      [folder]: known ? { ...summary, waitingItems } : summary,
    },
  };
}

export function withErrors(state, folder, errors) {
  if (!state.model[folder]) return state;
  return {
    ...state,
    model: {
      ...state.model,
      [folder]: {
        ...state.model[folder],
        errors: errors.length,
        waitingItems: countWaiting(errors),
      },
    },
  };
}

export function reduceFolderEvent(state, event) {
  const data = event.data;
  switch (event.type) {
    case 'FolderSummary':
      return withSummary(state, data.folder, data.summary);
    case 'StateChanged': {
      if (!state.model[data.folder]) return state;
      const scanProgress = { ...state.scanProgress };
      if (data.to === 'scanning') delete scanProgress[data.folder];
      const isOver = data.to !== 'error' && state.error?.folder === data.folder;
      return {
        ...state,
        error: isOver ? null : state.error,
        scanProgress,
        model: {
          ...state.model,
          [data.folder]: {
            ...state.model[data.folder],
            state: data.to,
            error: data.error,
          },
        },
      };
    }
    case 'FolderErrors':
      return withErrors(state, data.folder, data.errors);
    case 'FolderScanProgress':
      return {
        ...state,
        scanProgress: {
          ...state.scanProgress,
          [data.folder]: {
            current: data.current,
            total: data.total,
            rate: data.rate,
          },
        },
      };
    default:
      return state;
  }
}

export function reduceDaemonEvent(state, event) {
  const next = reduceFolderEvent(state, event);
  const data = event.data;

  switch (event.type) {
    case 'DownloadProgress': {
      const progress = transferProgress(data);
      const itemsRevision = { ...next.itemsRevision };
      for (const folder of endedTransfers(next.downloadProgress, progress))
        itemsRevision[folder] = (itemsRevision[folder] || 0) + 1;
      return { ...next, downloadProgress: progress, itemsRevision };
    }
    case 'FolderErrors':
    case 'LocalIndexUpdated':
    case 'RemoteIndexUpdated':
      return {
        ...next,
        itemsRevision: {
          ...next.itemsRevision,
          [data.folder]: (next.itemsRevision[data.folder] || 0) + 1,
        },
      };
    case 'FolderCompletion':
      return {
        ...next,
        completion: {
          ...next.completion,
          [data.device]: completionTotal({
            ...next.completion[data.device]?.folders,
            [data.folder]: data,
          }),
        },
      };
    case 'DeviceDisconnected':
      if (!next.connections[data.id]) return next;
      return {
        ...next,
        connections: {
          ...next.connections,
          [data.id]: { ...next.connections[data.id], connected: false },
        },
      };
    case 'ConfigSaved':
      return withConfig(next, data);
    default:
      return next;
  }
}
