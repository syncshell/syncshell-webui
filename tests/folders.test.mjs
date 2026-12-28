import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  folderStatus,
  folderStatePresentation,
  recoveryActions,
  folderStateDetails,
  syncPercentage,
  localTotal,
} from '../app/features/folders/folder-status.mjs';
import { compactNumber, unitPrefixed } from '../client/format.mjs';

const folder = { id: 'folder', devices: [{}, {}], type: 'sendreceive' };
const idle = {
  state: 'idle',
  errors: 0,
  needTotalItems: 0,
  needBytes: 0,
  globalFiles: 2,
  localFiles: 2,
  globalDirectories: 1,
  localDirectories: 1,
  globalBytes: 100,
  localBytes: 100,
  inSyncBytes: 100,
};

test('folder state prioritizes pause, failure, pending work and local changes', () => {
  for (const [info, overrides, status] of [
    [undefined, {}, 'loading'],
    [{}, {}, 'unknown'],
    [idle, {}, 'idle'],
    [{ ...idle, state: 'error' }, {}, 'stopped'],
    [{ ...idle, errors: 1 }, {}, 'faileditems'],
    [{ ...idle, needTotalItems: 1 }, {}, 'outofsync'],
    [{ ...idle, needTotalItems: 1, errors: 1 }, {}, 'faileditems'],
    [{ ...idle, state: 'scanning', errors: 1 }, {}, 'faileditems'],
    [{ ...idle, state: 'syncing', errors: 1 }, {}, 'syncing'],
    [
      { ...idle, needTotalItems: 2, errors: 2, waitingItems: 2 },
      {},
      'device-waiting',
    ],
    [
      { ...idle, needTotalItems: 2, errors: 2, waitingItems: 1 },
      {},
      'faileditems',
    ],
    [idle, { devices: [] }, 'unshared'],
    [
      { ...idle, receiveOnlyTotalItems: 1 },
      { type: 'receiveonly' },
      'localadditions',
    ],
    [
      { ...idle, receiveOnlyTotalItems: 1 },
      { type: 'receiveencrypted' },
      'localunencrypted',
    ],
    [{ ...idle, receiveOnlyTotalItems: 1 }, {}, 'idle'],
    [{ ...idle, state: 'error' }, { paused: true }, 'paused'],
    [undefined, { paused: true }, 'paused'],
  ])
    assert.equal(folderStatus({ ...folder, ...overrides }, info), status);
  for (const state of [
    'scanning',
    'syncing',
    'starting',
    'cleaning',
    'sync-preparing',
    'scan-waiting',
    'sync-waiting',
    'clean-waiting',
    'unknown',
  ]) {
    assert.equal(folderStatus(folder, { ...idle, state }), state);
  }
});

test('states have the colors that all Syncshell programs share', () => {
  const roles = {
    success: ['idle'],
    danger: ['faileditems', 'stopped'],
    muted: ['loading', 'unknown', 'unshared'],
    warning: [
      'paused',
      'syncing',
      'scanning',
      'device-waiting',
      'outofsync',
      'localadditions',
      'localunencrypted',
    ],
  };
  for (const [role, states] of Object.entries(roles))
    for (const state of states)
      assert.equal(folderStatePresentation(state).role, role, state);
  assert.equal(folderStatePresentation('new in Syncthing').label, 'Unknown');
});

test('a failed item takes no way out away', () => {
  const need = { ...idle, needTotalItems: 1, errors: 1 };
  const local = { ...idle, receiveOnlyTotalItems: 1 };
  const actions = (type, info, more) =>
    recoveryActions({ ...folder, type, ...more }, info);
  assert.deepEqual(actions('sendonly', need), ['override']);
  assert.deepEqual(actions('sendonly', idle), []);
  assert.deepEqual(actions('sendreceive', need), []);
  assert.deepEqual(actions('receiveonly', local), ['revert']);
  assert.deepEqual(actions('receiveonly', { ...local, errors: 1 }), ['revert']);
  assert.deepEqual(actions('receiveonly', { ...local, state: 'syncing' }), []);
  assert.deepEqual(actions('receiveonly', local, { paused: true }), []);
});

test('details and progress expose incomplete and zero-byte states', () => {
  assert.equal(folderStateDetails(folder, idle), false);
  assert.equal(folderStateDetails(folder, undefined), false);
  for (const field of ['localFiles', 'localDirectories', 'localBytes']) {
    assert.equal(folderStateDetails(folder, { ...idle, [field]: 0 }), true);
  }
  assert.equal(
    folderStateDetails({ ...folder, paused: true }, { ...idle, errors: 1 }),
    false,
  );
  assert.equal(
    folderStateDetails(folder, { ...idle, state: 'scanning' }),
    true,
  );
  assert.equal(syncPercentage(undefined), 100);
  assert.equal(syncPercentage(idle), 100);
  assert.equal(syncPercentage({ ...idle, needTotalItems: 1 }), 95);
  assert.equal(
    syncPercentage({ ...idle, needTotalItems: 1, needBytes: 1 }),
    99,
  );
  assert.equal(
    syncPercentage({
      ...idle,
      needTotalItems: 1,
      needBytes: 50,
      inSyncBytes: 50,
    }),
    50,
  );
});

test('compact counts truncate at k, M and B boundaries', () => {
  for (const [input, output] of [
    [0, '0'],
    [999, '999'],
    [1000, '1.0k'],
    [1099, '1.0k'],
    [1100, '1.1k'],
    [12921, '12.9k'],
    [109274, '109.2k'],
    [999999, '999.9k'],
    [1000000, '1.0M'],
    [12999999, '12.9M'],
    [999999999, '999.9M'],
    [1000000000, '1.0B'],
    [109699999999, '109.6B'],
    [undefined, '-'],
    [NaN, '-'],
    [Infinity, '-'],
    [-1, '-'],
  ]) {
    assert.equal(compactNumber(input), output);
  }
  for (const [input, output] of [
    [undefined, '0 '],
    [NaN, '0 '],
    ['not-a-number', '0 '],
    [Infinity, '∞ Ti'],
    [-Infinity, '-∞ '],
    [0, '0 '],
    [1023, '1,023 '],
    [1024, '1,024 '],
    [1025, '1 Ki'],
    [1048576, '1,024 Ki'],
    [1073741824, '1,024 Mi'],
    [1073741825, '1 Gi'],
    [7351042089, '6.85 Gi'],
    [1099511627776, '1,024 Gi'],
    [1099511627777, '1 Ti'],
  ]) {
    assert.equal(unitPrefixed(input, true), output);
  }
});

test('the total of all folders waits until each running one is known', () => {
  const folders = [{ id: 'a' }, { id: 'b' }, { id: 'c', paused: true }];
  const model = (localBytes) => ({ localBytes });
  assert.equal(localTotal(folders, { a: model(1) }), 0);
  assert.equal(
    localTotal(folders, { a: model(1), b: model(2), c: model(4) }),
    3,
  );
  assert.equal(localTotal([], {}), 0);
});
