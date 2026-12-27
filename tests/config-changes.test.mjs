import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyEdits,
  configRequests,
} from '../app/core/config/configChanges.mjs';

const member = (deviceID, extra = {}) => ({
  deviceID,
  introducedBy: '',
  encryptionPassword: '',
  ...extra,
});

function config() {
  return {
    version: 52,
    folders: [
      {
        id: 'photos',
        label: 'Photos',
        paused: false,
        versioning: { type: 'trashcan', params: { cleanoutDays: '0' } },
        devices: [
          member('LOCAL'),
          member('OLD', {
            encryptionPassword: 'secret',
            introducedBy: 'LOCAL',
          }),
        ],
      },
      {
        id: 'music',
        label: 'Music',
        paused: false,
        versioning: { type: '', params: {} },
        devices: [member('LOCAL'), member('OLD')],
      },
    ],
    devices: [
      { deviceID: 'LOCAL', name: 'This device', paused: false },
      { deviceID: 'OLD', name: 'Laptop', paused: false },
      { deviceID: 'NEW', name: 'Tablet', paused: false },
    ],
    options: { maxSendKbps: 0, listenAddresses: ['default'] },
    ldap: { address: '' },
    gui: { address: '127.0.0.1:8384', theme: 'default' },
    defaults: {
      folder: { path: '~', versioning: { type: '', params: {} }, devices: [] },
      device: { compression: 'metadata' },
      ignores: { lines: [] },
    },
    remoteIgnoredDevices: [],
  };
}

function requestsFor(edit, before = config()) {
  const after = structuredClone(before);
  edit(after);
  return configRequests(before, after);
}

test('an unchanged configuration sends nothing', () => {
  assert.deepEqual(
    requestsFor(() => {}),
    [],
  );
});

test('a draft made before anything was loaded cannot remove anything', () => {
  const empty = { folders: [], devices: [], options: {}, gui: {} };
  const current = config();

  assert.deepEqual(applyEdits(current, empty, structuredClone(empty)), current);

  const saved = applyEdits(current, empty, {
    ...empty,
    devices: [{ deviceID: 'ADDED', name: 'Phone' }],
  });
  assert.deepEqual(saved.folders, current.folders);
  assert.deepEqual(
    saved.devices.map((device) => device.deviceID),
    ['LOCAL', 'OLD', 'NEW', 'ADDED'],
  );
});

test('changes made elsewhere while a form was open survive its save', () => {
  const opened = config();
  const draft = structuredClone(opened);
  draft.options.maxSendKbps = 7;
  draft.folders[0].label = 'Pictures';
  const current = config();
  current.folders[0].paused = true;
  current.folders.push({ id: 'late', label: 'Late', devices: [] });
  current.folders = current.folders.filter((folder) => folder.id !== 'music');
  current.options.listenAddresses = ['tcp://:22001'];

  const saved = applyEdits(current, opened, draft);

  assert.deepEqual(
    saved.folders.map(({ id, label, paused }) => ({ id, label, paused })),
    [
      { id: 'photos', label: 'Pictures', paused: true },
      { id: 'late', label: 'Late', paused: undefined },
    ],
  );
  assert.deepEqual(saved.options, {
    maxSendKbps: 7,
    listenAddresses: ['tcp://:22001'],
  });
});

test('an edit to something that was removed elsewhere is refused', () => {
  const opened = config();
  const draft = structuredClone(opened);
  draft.folders[1].label = 'Songs';
  const current = config();
  current.folders.pop();

  assert.throws(
    () => applyEdits(current, opened, draft),
    /removed elsewhere in the meantime/,
  );
});

test('a device that takes the place of another one inherits nothing', () => {
  const [request, ...rest] = requestsFor((next) => {
    next.folders[0].devices = [member('LOCAL'), { deviceID: 'NEW' }];
  });

  assert.deepEqual(rest, []);
  assert.deepEqual(request, {
    method: 'PATCH',
    path: 'config/folders/photos',
    body: { devices: [member('LOCAL'), member('NEW')] },
  });
});

test('several folders go together, unless defaults would leak into one', () => {
  const pauseAll = (next) => {
    for (const folder of next.folders) folder.paused = true;
  };

  const together = requestsFor(pauseAll);
  assert.deepEqual(
    together.map(({ method, path }) => `${method} ${path}`),
    ['PUT config/folders'],
  );
  assert.deepEqual(
    together[0].body.map((folder) => [folder.id, folder.paused, folder.label]),
    [
      ['photos', true, 'Photos'],
      ['music', true, 'Music'],
    ],
  );

  const withDefaults = config();
  withDefaults.defaults.folder.versioning.params = { cleanoutDays: '9' };
  withDefaults.folders.push({
    ...structuredClone(withDefaults.folders[0]),
    id: 'videos',
  });
  const requests = requestsFor(pauseAll, withDefaults);
  assert.deepEqual(
    requests.map(({ method, path }) => `${method} ${path}`),
    ['PUT config/folders', 'PATCH config/folders/music'],
  );
  assert.deepEqual(
    requests[0].body.map((folder) => folder.id),
    ['photos', 'videos'],
  );
  assert.deepEqual(requests[1].body, { paused: true });
});

test('adding and removing name one entry', () => {
  assert.deepEqual(
    requestsFor((next) => {
      next.folders = next.folders.filter((folder) => folder.id !== 'music');
    }),
    [{ method: 'DELETE', path: 'config/folders/music' }],
  );
  assert.deepEqual(
    requestsFor((next) => {
      next.devices = next.devices.filter((item) => item.deviceID !== 'OLD');
      for (const folder of next.folders)
        folder.devices = folder.devices.filter(
          (item) => item.deviceID !== 'OLD',
        );
    }),
    [{ method: 'DELETE', path: 'config/devices/OLD' }],
  );
  assert.deepEqual(
    requestsFor((next) => {
      next.devices.push({ deviceID: 'ADDED' });
      next.folders[1].devices.push({ deviceID: 'ADDED' });
    }).map(({ method, path }) => `${method} ${path}`),
    ['POST config/devices', 'PATCH config/folders/music'],
  );
});

test('the web address is saved last, as it ends the connection', () => {
  assert.deepEqual(
    requestsFor((next) => {
      next.gui.address = '127.0.0.1:9999';
      next.options.maxSendKbps = 7;
      next.defaults.ignores.lines = ['*.tmp'];
    }),
    [
      {
        method: 'PATCH',
        path: 'config/options',
        body: { maxSendKbps: 7 },
      },
      {
        method: 'PUT',
        path: 'config/defaults/ignores',
        body: { lines: ['*.tmp'] },
      },
      {
        method: 'PATCH',
        path: 'config/gui',
        body: { address: '127.0.0.1:9999' },
      },
    ],
  );
});

test('what has no address of its own is saved with the whole configuration', () => {
  const ignored = requestsFor((next) => {
    next.remoteIgnoredDevices.push({ deviceID: 'STRANGER' });
  });
  assert.deepEqual(
    ignored.map(({ method, path }) => `${method} ${path}`),
    ['PUT config'],
  );
  assert.equal(ignored[0].body.folders.length, 2);

  const slash = config();
  slash.folders[0].id = 'a/b';
  assert.deepEqual(
    requestsFor((next) => {
      next.folders[0].paused = true;
    }, slash).map(({ method, path }) => `${method} ${path}`),
    ['PUT config'],
  );
});
