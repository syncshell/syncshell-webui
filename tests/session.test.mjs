import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createSession,
  runReportedSessionAction,
} from '../app/core/session/createSession.mjs';
import {
  createInitialState,
  reduceDaemonEvent,
  reduceFolderEvent,
  withConfig,
} from '../app/core/session/sessionState.mjs';
import { completionTotal } from '../app/core/session/connectionState.mjs';

async function createSessionFixture(testContext) {
  const calls = [];
  const failures = new Map();
  const interruptions = new Map();
  let eventHandlers;
  let latestState;
  let ready;
  let authExpirations = 0;

  const loaded = new Promise((resolve) => {
    ready = resolve;
  });
  const responses = {
    config: { folders: [], devices: [], options: {}, gui: {} },
    'system/status': { myID: 'local' },
    'system/version': { version: 'v2.1.3' },
    'stats/folder': {},
    'stats/device': { peer: { lastSeen: '2026-09-08T12:00:00Z' } },
    'system/connections': {
      total: { inBytesTotal: 100, outBytesTotal: 200 },
      connections: {
        peer: { connected: true, inBytesTotal: 50, outBytesTotal: 75 },
      },
    },
    'config/insync': { configInSync: true },
    'system/discovery': {},
    'cluster/pending/devices': {},
    'cluster/pending/folders': {},
    'system/error': { errors: [] },
    'events/disk': [],
    'system/upgrade': null,
  };
  function failIfRequested(method, path) {
    const error = failures.get(`${method} ${path}`);
    if (error) throw error;
  }
  const api = {
    async request(method, path, { body, query } = {}) {
      calls.push({ method, path, body, query });
      failIfRequested(method, path);
    },
    async get(path, { query } = {}) {
      calls.push({ method: 'GET', path, query });
      failIfRequested('GET', path);
      const answer = responses[path];
      const interrupt = interruptions.get(path);
      interruptions.delete(path);
      await interrupt?.();
      return answer;
    },
    async post(path, { body, query } = {}) {
      calls.push({ method: 'POST', path, body, query });
      failIfRequested('POST', path);
    },
    async put(path, { body } = {}) {
      calls.push({ method: 'PUT', path, body });
      failIfRequested('PUT', path);
    },
    async delete(path, { query } = {}) {
      calls.push({ method: 'DELETE', path, query });
      failIfRequested('DELETE', path);
    },
  };
  const createEventStream = (_api, handlers) => {
    eventHandlers = handlers;
    return {
      start() {
        handlers.onOnline();
      },
      async stop() {},
    };
  };
  const session = createSession(api, {
    createEventStream,
    onAuthExpired() {
      authExpirations += 1;
    },
    publish(state) {
      latestState = state;
      if (state.ready) ready();
    },
    refreshMs: 60000,
  });
  testContext.after(() => session.stop());
  session.start();
  await loaded;

  async function settle() {
    await new Promise((resolve) => setImmediate(resolve));
  }

  await settle();

  async function emit(type, data) {
    eventHandlers.onEvent({ type, data });
    await settle();
    return latestState;
  }

  async function goOnline() {
    eventHandlers.onOnline();
    await settle();
    await settle();
    return latestState;
  }

  async function goOffline(error) {
    eventHandlers.onOffline(error);
    await settle();
    return latestState;
  }

  function writes() {
    return calls
      .filter((call) => call.path.startsWith('config') && call.method !== 'GET')
      .map(({ method, path, body }) => ({ method, path, body }));
  }

  function callsFor(path, method) {
    return calls.filter(
      (call) => call.path === path && (!method || call.method === method),
    );
  }

  return {
    authExpirations: () => authExpirations,
    callsFor,
    emit,
    beforeAnswer: (path, action) => interruptions.set(path, action),
    failures,
    goOffline,
    goOnline,
    responses,
    session,
    state: () => latestState,
    writes,
  };
}

test('reported session actions pass rejection to their error owner and settle', async () => {
  const failure = new Error('command failed');
  let calls = 0;
  let reported;

  await runReportedSessionAction(
    async () => {
      calls++;
      throw failure;
    },
    (error) => {
      reported = error;
    },
  );

  assert.equal(calls, 1);
  assert.equal(reported, failure);
});

test('completion aggregates keep folder identifiers separate from totals', () => {
  const folders = {
    _archive: {
      globalBytes: 1000,
      needBytes: 250,
      needItems: 2,
      needDeletes: 0,
    },
  };
  assert.deepEqual(completionTotal(folders), {
    folders,
    totalPercentage: 75,
    neededBytes: 250,
    neededItems: 2,
  });
});

test('folder events leave other folders unchanged and clear obsolete scan data', () => {
  const original = {
    ...createInitialState(),
    model: { a: { state: 'idle' }, b: { state: 'idle' } },
    scanProgress: { a: { current: 50 }, b: { current: 20 } },
  };
  const scanning = reduceFolderEvent(original, {
    type: 'StateChanged',
    data: { folder: 'a', from: 'idle', to: 'scanning' },
  });
  assert.equal(scanning.model.a.state, 'scanning');
  assert.equal(scanning.model.b, original.model.b);
  assert.equal(scanning.scanProgress.a, undefined);
  assert.equal(original.model.a.state, 'idle');
  const summary = { state: 'idle', localFiles: 3 };
  assert.equal(
    reduceFolderEvent(scanning, {
      type: 'FolderSummary',
      data: { folder: 'a', summary },
    }).model.a,
    summary,
  );
  assert.equal(
    reduceFolderEvent(scanning, {
      type: 'FolderErrors',
      data: { folder: 'unknown', errors: ['bad'] },
    }),
    scanning,
  );
});

test('daemon event reduction updates transfers, revisions and connections', () => {
  const original = {
    ...createInitialState(),
    connections: { peer: { connected: true, type: 'tcp-server' } },
    downloadProgress: {
      photos: { 'done.jpg': { bytesTotal: 100, bytesDone: 90 } },
    },
  };
  const progress = reduceDaemonEvent(original, {
    type: 'DownloadProgress',
    data: {},
  });
  assert.deepEqual(progress.downloadProgress, {});
  assert.equal(progress.itemsRevision.photos, 1);

  const indexed = reduceDaemonEvent(progress, {
    type: 'RemoteIndexUpdated',
    data: { folder: 'photos' },
  });
  assert.equal(indexed.itemsRevision.photos, 2);

  const disconnected = reduceDaemonEvent(indexed, {
    type: 'DeviceDisconnected',
    data: { id: 'peer' },
  });
  assert.equal(disconnected.connections.peer.connected, false);
  assert.equal(disconnected.connections.peer.type, 'tcp-server');
  assert.equal(original.connections.peer.connected, true);
});

test('daemon event reduction updates completion and saved configuration', () => {
  const original = createInitialState();
  const completion = reduceDaemonEvent(original, {
    type: 'FolderCompletion',
    data: {
      folder: 'photos',
      device: 'peer',
      globalBytes: 1000,
      needBytes: 250,
      needItems: 2,
      needDeletes: 0,
    },
  });
  assert.equal(completion.completion.peer.totalPercentage, 75);
  assert.equal(completion.completion.peer.neededItems, 2);
  assert.equal(completion.completion.peer.folders.photos.needBytes, 250);

  const config = { folders: [], devices: [], options: {}, gui: {} };
  const saved = reduceDaemonEvent(completion, {
    type: 'ConfigSaved',
    data: config,
  });
  assert.equal(saved.config, config);
});

test('session hydrates, scans only the selected directory and cancels on disposal', async () => {
  const calls = [];
  let ready;
  const loaded = new Promise((resolve) => {
    ready = resolve;
  });
  let events = 0;
  const data = {
    config: {
      folders: [{ id: 'a' }, { id: 'paused', paused: true }],
      devices: [],
    },
    'system/status': { myID: 'local' },
    'system/version': { version: 'v2.1.3' },
    'stats/folder': {},
    'stats/device': {},
    'system/connections': { connections: {} },
    'config/insync': { configInSync: true },
    'db/status': { state: 'idle' },
  };
  const api = {
    async get(path, { query, signal } = {}) {
      calls.push({ path, query });
      if (path !== 'events') return data[path];
      if (events++ === 0) return [{ id: 1, type: 'Starting' }];
      return new Promise((_, reject) =>
        signal.addEventListener(
          'abort',
          () => reject(new DOMException('Aborted', 'AbortError')),
          { once: true },
        ),
      );
    },
    async post(path, { body, query } = {}) {
      calls.push({ path, body, query, method: 'POST' });
    },
    async request(_method, path, { body } = {}) {
      data[path] = body;
    },
    async delete(path, { query } = {}) {
      calls.push({ path, query, method: 'DELETE' });
    },
  };
  const session = createSession(api, {
    publish: (state) => {
      if (state.ready) ready(state);
    },
  });
  session.start();
  const state = await loaded;
  assert.equal(state.model.a.state, 'idle');
  assert.equal(state.model.paused, undefined);
  await session.rescan('a', 'nested');
  assert.deepEqual(calls.at(-1), {
    path: 'db/scan',
    body: undefined,
    query: { folder: 'a', sub: 'nested' },
    method: 'POST',
  });
  await session.ignorePending('ignored-peer', undefined, {
    name: 'Ignored peer',
    address: '127.0.0.1:1',
  });
  assert.equal(data.config.remoteIgnoredDevices[0].deviceID, 'ignored-peer');
  assert.ok(data.config.remoteIgnoredDevices[0].time);
  assert.equal(data.config.ignoredDevices, undefined);
  await session.stop();
});

test('daemon events publish folder and transfer state', async (testContext) => {
  const fixture = await createSessionFixture(testContext);

  let state = await fixture.emit('FolderSummary', {
    folder: 'photos',
    summary: { state: 'idle', localFiles: 3 },
  });
  assert.equal(state.model.photos.localFiles, 3);

  state = await fixture.emit('FolderScanProgress', {
    folder: 'photos',
    current: 20,
    total: 100,
    rate: 5,
  });
  assert.deepEqual(state.scanProgress.photos, {
    current: 20,
    total: 100,
    rate: 5,
  });

  state = await fixture.emit('StateChanged', {
    folder: 'photos',
    from: 'idle',
    to: 'scanning',
  });
  assert.equal(state.model.photos.state, 'scanning');
  assert.equal(state.scanProgress.photos, undefined);

  state = await fixture.emit('FolderErrors', {
    folder: 'photos',
    errors: [{ message: 'permission denied' }, { message: 'file vanished' }],
  });
  assert.equal(state.model.photos.errors, 2);
  assert.equal(state.itemsRevision.photos, 1);

  state = await fixture.emit('DownloadProgress', {
    photos: {
      'image.jpg': {
        total: 10,
        reused: 2,
        copiedFromOrigin: 2,
        copiedFromElsewhere: 1,
        pulled: 4,
        pulling: 1,
        bytesTotal: 1000,
        bytesDone: 900,
      },
    },
  });
  assert.equal(state.downloadProgress.photos['image.jpg'].bytesDone, 900);
  assert.equal(state.itemsRevision.photos, 1);

  state = await fixture.emit('DownloadProgress', {});
  assert.equal(state.itemsRevision.photos, 2);
});

test('daemon events update completion and connection lifecycle', async (testContext) => {
  const fixture = await createSessionFixture(testContext);

  let state = await fixture.emit('FolderCompletion', {
    folder: 'photos',
    device: 'peer',
    globalBytes: 1000,
    needBytes: 250,
    needItems: 2,
    needDeletes: 0,
  });
  assert.equal(state.completion.peer.totalPercentage, 75);
  assert.equal(state.completion.peer.neededItems, 2);

  fixture.responses['stats/device'] = {
    peer: { lastSeen: '2026-09-09T12:00:00Z' },
  };
  state = await fixture.emit('DeviceDisconnected', { id: 'peer' });
  assert.equal(state.connections.peer.connected, false);
  assert.equal(state.deviceStats.peer.lastSeen, '2026-09-09T12:00:00Z');

  fixture.responses['system/status'] = { myID: 'local', uptime: 123 };
  fixture.responses['system/connections'] = {
    total: { inBytesTotal: 150, outBytesTotal: 260 },
    connections: {
      peer: { connected: true, inBytesTotal: 75, outBytesTotal: 105 },
    },
  };
  fixture.responses['system/error'] = {
    errors: [{ when: '2026-09-09T12:00:00Z', message: 'temporary warning' }],
  };
  fixture.responses['system/discovery'] = {
    peer: { addresses: ['tcp://192.0.2.10:22000/?id=peer'] },
  };
  state = await fixture.emit('DeviceConnected', { id: 'peer' });
  assert.equal(state.system.uptime, 123);
  assert.equal(state.connections.peer.connected, true);
  assert.deepEqual(state.discoveryCache.peer.addresses, [
    'tcp://192.0.2.10:22000',
  ]);
  assert.equal(state.errors[0].message, 'temporary warning');

  const offlineError = new Error('event stream unavailable');
  state = await fixture.goOffline(offlineError);
  assert.equal(state.online, false);
  assert.equal(state.error, offlineError);
});

test('daemon events refresh pending offers and saved configuration', async (testContext) => {
  const fixture = await createSessionFixture(testContext);
  fixture.responses['cluster/pending/devices'] = {
    peer: { name: 'New peer' },
  };

  let state = await fixture.emit('PendingDevicesChanged', {});
  assert.equal(state.pendingDevices.peer.name, 'New peer');

  fixture.responses['cluster/pending/folders'] = {
    photos: { offeredBy: { peer: { label: 'Photos' } } },
  };
  state = await fixture.emit('PendingFoldersChanged', {});
  assert.equal(state.pendingFolders.photos.offeredBy.peer.label, 'Photos');

  const config = {
    folders: [
      {
        id: 'photos',
        devices: [{ deviceID: 'local' }, { deviceID: 'peer' }],
      },
    ],
    devices: [{ deviceID: 'local' }, { deviceID: 'peer' }],
    options: { urAccepted: -1 },
    gui: {},
  };
  fixture.responses['db/status'] = { state: 'idle', localFiles: 4 };
  fixture.responses['db/completion'] = {
    globalBytes: 1000,
    needBytes: 100,
    needItems: 1,
    needDeletes: 0,
  };
  fixture.responses['config/insync'] = { configInSync: false };
  state = await fixture.emit('ConfigSaved', config);
  assert.equal(state.config, config);
  assert.equal(state.model.photos.localFiles, 4);
  assert.equal(state.completion.peer.totalPercentage, 90);
  assert.equal(state.configInSync, false);
});

test('index events refresh revisions and folder activity', async (testContext) => {
  const fixture = await createSessionFixture(testContext);
  await fixture.emit('FolderSummary', {
    folder: 'photos',
    summary: { state: 'scanning', localFiles: 3 },
  });
  fixture.responses['stats/folder'] = { photos: { lastScan: '2026-09-09' } };
  fixture.responses['events/disk'] = [
    { id: 1, data: { path: 'first.txt' } },
    { id: 2, data: { path: 'second.txt' } },
  ];

  const statsBefore = fixture.callsFor('stats/folder').length;
  const changesBefore = fixture.callsFor('events/disk').length;
  let state = await fixture.emit('LocalIndexUpdated', { folder: 'photos' });
  assert.equal(state.itemsRevision.photos, 1);
  assert.equal(state.folderStats.photos.lastScan, '2026-09-09');
  assert.deepEqual(
    state.globalChanges.map((event) => event.id),
    [2, 1],
  );
  assert.equal(fixture.callsFor('stats/folder').length, statsBefore + 1);
  assert.equal(fixture.callsFor('events/disk').length, changesBefore + 1);

  state = await fixture.emit('RemoteIndexUpdated', { folder: 'photos' });
  assert.equal(state.itemsRevision.photos, 2);
  assert.equal(fixture.callsFor('stats/folder').length, statsBefore + 1);

  state = await fixture.emit('StateChanged', {
    folder: 'photos',
    from: 'scanning',
    to: 'idle',
  });
  assert.equal(state.model.photos.state, 'idle');
  assert.equal(fixture.callsFor('stats/folder').length, statsBefore + 2);
  assert.equal(fixture.callsFor('events/disk').length, changesBefore + 2);
});

test('one click sends only what was clicked', async (testContext) => {
  const fixture = await createSessionFixture(testContext);
  fixture.responses['db/status'] = { state: 'idle' };
  const config = {
    folders: [
      { id: 'photos', paused: false, devices: [{ deviceID: 'local' }] },
      { id: 'archive', paused: true, devices: [{ deviceID: 'local' }] },
    ],
    devices: [
      { deviceID: 'local', paused: false },
      { deviceID: 'peer', paused: false },
      { deviceID: 'offline-peer', paused: true },
    ],
    options: { maxSendKbps: 0, unackedNotificationIDs: ['keep', 'dismiss'] },
    gui: {},
  };
  await fixture.emit('ConfigSaved', config);
  // Another program changed this; the page has not heard of it yet.
  const newer = structuredClone(config);
  newer.options.maxSendKbps = 444;
  newer.options.unackedNotificationIDs.push('new');
  fixture.responses.config = newer;
  const writes = async (action) => {
    const before = fixture.writes().length;
    await action();
    return fixture.writes().slice(before);
  };

  assert.deepEqual(
    await writes(() => fixture.session.setPaused('folders', undefined, true)),
    [
      {
        method: 'PATCH',
        path: 'config/folders/photos',
        body: { paused: true },
      },
    ],
  );
  assert.deepEqual(
    await writes(() => fixture.session.setPaused('devices', undefined, true)),
    [
      {
        method: 'PATCH',
        path: 'config/devices/peer',
        body: { paused: true },
      },
    ],
  );
  assert.deepEqual(
    await writes(() => fixture.session.dismissNotification('dismiss')),
    [
      {
        method: 'PATCH',
        path: 'config/options',
        body: { unackedNotificationIDs: ['keep', 'new'] },
      },
    ],
  );
  assert.deepEqual(
    await writes(() => fixture.session.setPaused('folders', 'archive', true)),
    [],
  );
  assert.equal(fixture.state().config, newer);
});

test('a configuration event wins over an answer that was asked for earlier', async (testContext) => {
  const fixture = await createSessionFixture(testContext);
  const newer = {
    folders: [],
    devices: [{ deviceID: 'local', name: 'New name' }],
    options: {},
    gui: {},
  };
  fixture.responses.config = {
    ...newer,
    devices: [{ deviceID: 'local', name: 'Old name' }],
  };
  fixture.beforeAnswer('config/insync', () =>
    fixture.emit('ConfigSaved', newer),
  );

  await fixture.session.changeConfig((config) => {
    config.options.maxSendKbps = 1;
  });

  assert.equal(fixture.state().config.devices[0].name, 'New name');
});

test('a change during loading is not replaced by what was read before it', async (testContext) => {
  const fixture = await createSessionFixture(testContext);
  await fixture.goOffline(new Error('connection lost'));
  const config = { folders: [], devices: [], options: {}, gui: {} };
  fixture.responses.config = { ...config, options: { maxSendKbps: 1 } };
  fixture.beforeAnswer('system/error', () =>
    fixture.emit('ConfigSaved', { ...config, options: { maxSendKbps: 2 } }),
  );

  const state = await fixture.goOnline();

  assert.equal(state.online, true);
  assert.equal(state.config.options.maxSendKbps, 2);
});

test('a save that cannot be read back is still a success', async (testContext) => {
  const fixture = await createSessionFixture(testContext);
  const unreachable = new Error('Failed to fetch');
  fixture.failures.set('GET config/insync', unreachable);

  await fixture.session.changeConfig((config) => {
    config.gui.address = '127.0.0.1:9999';
  });

  assert.equal(fixture.state().error, unreachable);
});

test('service commands clear errors and dismiss pending devices', async (testContext) => {
  const fixture = await createSessionFixture(testContext);
  fixture.responses['system/error'] = {
    errors: [
      { when: '2026-09-09T11:00:00Z', message: 'first warning' },
      { when: '2026-09-09T12:00:00Z', message: 'latest warning' },
    ],
  };
  await fixture.emit('DeviceConnected', { id: 'peer' });

  await fixture.session.clearErrors();
  assert.equal(fixture.callsFor('system/error/clear', 'POST').length, 1);
  assert.deepEqual(fixture.state().errors, []);
  assert.equal(fixture.state().seenError, '2026-09-09T12:00:00Z');

  fixture.responses['cluster/pending/devices'] = {
    peer: { name: 'Pending peer' },
  };
  await fixture.emit('PendingDevicesChanged', {});
  fixture.responses['cluster/pending/devices'] = {};
  await fixture.session.dismissPending('peer');
  assert.deepEqual(
    fixture.callsFor('cluster/pending/devices', 'DELETE').at(-1),
    {
      method: 'DELETE',
      path: 'cluster/pending/devices',
      query: { device: 'peer', folder: undefined },
    },
  );
  assert.deepEqual(fixture.state().pendingDevices, {});

  await fixture.session.systemAction('restart');
  assert.equal(fixture.callsFor('system/restart', 'POST').length, 1);
});

test('failed commands reject, leave state unchanged, and expire authentication', async (testContext) => {
  const fixture = await createSessionFixture(testContext);
  const originalConfig = fixture.state().config;
  const saveError = Object.assign(new Error('authentication expired'), {
    status: 403,
  });
  fixture.failures.set('PATCH config/options', saveError);

  await assert.rejects(
    fixture.session.changeConfig((config) => {
      config.options.maxSendKbps = 1;
    }),
    (error) => error === saveError,
  );
  assert.equal(fixture.state().config, originalConfig);
  assert.equal(fixture.state().error, null);
  assert.equal(fixture.authExpirations(), 1);

  const restartError = Object.assign(new Error('restart unavailable'), {
    status: 500,
  });
  fixture.failures.set('POST system/restart', restartError);
  await assert.rejects(
    fixture.session.systemAction('restart'),
    (error) => error === restartError,
  );
  assert.equal(fixture.state().error, null);
  assert.equal(fixture.authExpirations(), 1);
});

test('errors that only wait for a device are told from failures', async (t) => {
  const fixture = await createSessionFixture(t);
  const missing =
    'syncing: no connected device has the required version of this file';
  fixture.responses['folder/errors'] = {
    errors: [
      { path: 'a', error: missing },
      { path: 'b', error: 'syncing: disk full' },
    ],
  };
  const summary = (errors) =>
    fixture.emit('FolderSummary', {
      folder: 'docs',
      summary: { state: 'idle', errors },
    });
  let state = await summary(2);
  assert.equal(state.model.docs.waitingItems, 1);
  state = await summary(2);
  assert.equal(state.model.docs.waitingItems, 1);
  assert.equal(fixture.callsFor('folder/errors').length, 1);

  state = await fixture.emit('FolderErrors', {
    folder: 'docs',
    errors: [{ path: 'a', error: missing }],
  });
  assert.deepEqual(state.model.docs, {
    state: 'idle',
    errors: 1,
    waitingItems: 1,
  });
  state = await summary(0);
  assert.equal(state.model.docs.waitingItems, undefined);
  assert.equal(fixture.callsFor('folder/errors').length, 1);
});

test('a folder that waits for a device is never shown as failed on loading', async (t) => {
  const fixture = await createSessionFixture(t);
  const folder = { id: 'docs', devices: [] };
  fixture.responses['db/status'] = { state: 'idle', errors: 1 };
  fixture.responses['folder/errors'] = {
    errors: [{ path: 'a', error: 'syncing: pull: connection closed' }],
  };
  let whileReading;
  fixture.beforeAnswer('folder/errors', () => {
    whileReading = fixture.state().model.docs;
  });
  const state = await fixture.emit('ConfigSaved', {
    ...fixture.responses.config,
    folders: [folder],
  });
  assert.equal(whileReading, undefined);
  assert.equal(state.model.docs.waitingItems, 1);

  fixture.failures.set('GET folder/errors', new Error('busy'));
  const failed = await fixture.emit('ConfigSaved', {
    ...fixture.responses.config,
    folders: [{ ...folder, id: 'other' }],
  });
  assert.equal(failed.model.other.errors, 1);
  assert.equal(failed.model.other.waitingItems, undefined);
});

test('a new configuration forgets folders and shares that are gone', () => {
  const share = (more) => ({ globalBytes: 10, needBytes: 0, ...more });
  const state = {
    ...createInitialState(),
    model: { kept: {}, gone: {} },
    completion: {
      peer: {
        folders: {
          kept: share({ needItems: 0, needDeletes: 0 }),
          gone: share({ needBytes: 5, needItems: 1, needDeletes: 0 }),
        },
      },
      removed: { folders: {} },
    },
  };
  const next = withConfig(state, {
    folders: [{ id: 'kept', devices: [{ deviceID: 'peer' }] }],
    devices: [{ deviceID: 'peer' }, { deviceID: 'new' }],
  });
  assert.deepEqual(Object.keys(next.model), ['kept']);
  assert.deepEqual(Object.keys(next.completion), ['peer', 'new']);
  assert.equal(next.completion.peer.totalPercentage, 100);
  assert.equal(next.completion.new.totalPercentage, 100);
});

test('a failed read clears when Syncthing answers again, a failed action stays', async (t) => {
  const fixture = await createSessionFixture(t);
  const { session, failures } = fixture;
  failures.set('GET cluster/pending/devices', new Error('hiccup'));
  await fixture.emit('PendingDevicesChanged', {});
  assert.equal(fixture.state().error.message, 'hiccup');
  await session.refresh();
  assert.equal(fixture.state().error, null);

  await fixture.emit('ConfigSaved', {
    ...fixture.responses.config,
    folders: [{ id: 'docs', label: 'Documents', devices: [] }],
  });
  failures.set('POST db/scan', new Error('folder path missing'));
  await runReportedSessionAction(
    () => session.rescan('docs'),
    session.reportError,
  );
  await session.refresh();
  assert.equal(fixture.state().error.message, 'Documents: folder path missing');
  await fixture.emit('FolderSummary', {
    folder: 'docs',
    summary: { state: 'error', errors: 0 },
  });
  await fixture.emit('StateChanged', { folder: 'docs', to: 'scanning' });
  assert.equal(fixture.state().error, null);
});
