import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ignoreMatcher } from '../app/features/files/ignorePatterns.mjs';
import { translator } from '../app/core/locale/translate.mjs';
import {
  createFileSearch,
  matchPaths,
} from '../app/features/files/fileSearch.mjs';
import {
  compareVersions,
  folderEntry,
  folderState,
  listDirectory,
  sayAll,
} from '../app/features/files/file-states.mjs';
import {
  createFileSource,
  createReader,
  folderRevision,
} from '../app/features/files/fileSource.mjs';

const FILE = 'FILE_INFO_TYPE_FILE';
const DIRECTORY = 'FILE_INFO_TYPE_DIRECTORY';
const folder = {
  id: 'docs',
  label: 'Docs',
  type: 'sendreceive',
  devices: [{}, {}],
};
const idle = {
  state: 'idle',
  errors: 0,
  pullErrors: 0,
  needTotalItems: 0,
  receiveOnlyTotalItems: 0,
};
const nothing = { need: [], changed: [], failed: [], complete: true };

function list(files, exceptions = {}, options = {}) {
  const { directory = '', ignored = () => false, info = idle } = options;
  return listDirectory({
    folder: { ...folder, ...options.folder },
    info,
    unscanned: options.unscanned,
    directory,
    found: { files, ignored, exceptions: { ...nothing, ...exceptions } },
  });
}

const file = (name, more) => ({ name, type: FILE, size: 10, ...more });
const said = (text) => sayAll(translator({}), [text]);
const brief = ({ entries }) =>
  Object.fromEntries(
    entries.map((entry) => [
      entry.name,
      [entry.here, entry.sync, said(entry.state)].join(' ').trim(),
    ]),
  );

test('a folder state says what needs the user first', () => {
  const states = [
    [{ paused: true }, undefined, 'Paused'],
    [{}, undefined, 'Loading'],
    [{}, {}, 'Unknown'],
    [{}, { ...idle, state: 'error' }, 'Stopped'],
    [{}, { ...idle, state: 'scanning', pullErrors: 1 }, 'Failed Items'],
    [{}, { ...idle, errors: 1, waitingItems: 1 }, 'Waiting for a Device'],
    [{}, { ...idle, state: 'syncing' }, 'Syncing'],
    [{}, { ...idle, needTotalItems: 2 }, 'Out of Sync'],
    [
      { type: 'receiveonly' },
      { ...idle, receiveOnlyTotalItems: 1 },
      'Local Additions',
    ],
    [{ devices: [{}] }, idle, 'Unshared'],
    [{}, idle, 'Up to Date'],
  ];
  for (const [settings, info, expected] of states)
    assert.equal(folderState({ ...folder, ...settings }, info), expected);
});

test('a folder row never looks better than what is known', () => {
  const row = (settings, info, unscanned) => {
    const { here, sync, state } = folderEntry(
      { ...folder, ...settings },
      info,
      unscanned,
    );
    return [here, sync, state].join(' ').trim();
  };
  assert.equal(row({}, idle), 'latest success');
  assert.equal(row({}, idle, true), 'latest muted');
  assert.equal(row({ paused: true }), 'latest muted Paused');
  assert.equal(row({}, undefined), 'latest muted Loading');
  assert.equal(
    row({}, { ...idle, state: 'scanning' }),
    'latest success Scanning',
  );
  assert.equal(
    row({}, { ...idle, needTotalItems: 1, errors: 1 }),
    'another danger Failed Items',
  );
  assert.equal(
    row({}, { ...idle, state: 'syncing', needTotalItems: 1, errors: 1 }),
    'another danger Syncing',
  );
  assert.equal(
    row({}, { ...idle, needTotalItems: 1, errors: 1, waitingItems: 1 }),
    'another warning Waiting for a Device',
  );
});

test('a file that no device can send now has not failed', () => {
  const exceptions = {
    need: [
      file('a.txt', { queue: 'rest' }),
      file('sub/b.txt', { queue: 'rest' }),
      file('c.txt', { queue: 'rest' }),
    ],
    failed: [
      {
        path: 'a.txt',
        error:
          'syncing: no connected device has the required version of this file',
      },
      {
        path: 'sub/b.txt',
        error: 'syncing: finishing: pull: connection closed',
      },
      { path: 'c.txt', error: 'syncing: connection closed the door' },
    ],
  };
  assert.deepEqual(brief(list([], exceptions)), {
    sub: 'nothing warning 1 item out of sync',
    'a.txt': 'another warning Waiting for a Device',
    'c.txt': 'another danger Failed',
  });
});

test('files in no list are up to date, and exceptions add what is missing', () => {
  const listing = list(
    [
      file('b.txt'),
      file('a.sync-conflict-20260908-120000-ABCDEFG.txt'),
      file('debug.log'),
      file('new.txt'),
      { name: 'sub', type: DIRECTORY },
      file('.stignore'),
      file('.syncthing.b.txt.tmp'),
    ],
    {
      need: [
        file('new.txt', { queue: 'rest' }),
        file('moving.txt', { queue: 'progress' }),
        file('gone.txt', { queue: 'rest', deleted: true }),
        file('sub/deep/x.txt', { queue: 'queued' }),
        file('sub/y.txt', { queue: 'queued' }),
      ],
      failed: [{ path: 'b.txt', error: 'no space' }],
    },
    { ignored: (path) => path === 'debug.log' },
  );
  assert.deepEqual(brief(listing), {
    sub: 'another warning 2 items out of sync',
    'a.sync-conflict-20260908-120000-ABCDEFG.txt':
      'latest success Conflict Copy',
    'b.txt': 'latest danger Failed',
    'debug.log': 'latest muted Ignored',
    'gone.txt': 'another warning Deleted Elsewhere',
    'moving.txt': 'another warning Syncing',
    'new.txt': 'another warning Out of Sync',
  });
  assert.equal(listing.entries[0].name, 'sub');
  assert.match(
    listing.entries.find(({ name }) => name === 'b.txt').help.join(' '),
    /no space/,
  );
});

test('a directory shows only what is below it, and failed items win', () => {
  const exceptions = {
    need: [
      file('sub/a.txt', { queue: 'rest' }),
      file('subway/b.txt', { queue: 'rest' }),
      file('sub/inner/c.txt', { queue: 'rest' }),
    ],
    failed: [{ path: 'sub/inner/c.txt', error: 'denied' }],
  };
  const root = [
    { name: 'sub', type: DIRECTORY },
    { name: 'subway', type: DIRECTORY },
  ];
  assert.deepEqual(brief(list(root, exceptions)), {
    sub: 'another danger 1 item failed',
    subway: 'another warning 1 item out of sync',
  });
  assert.deepEqual(brief(list([], exceptions, { directory: 'sub' })), {
    inner: 'nothing danger 1 item failed',
    'a.txt': 'another warning Out of Sync',
  });
});

test('local changes keep their place beside files that are needed', () => {
  const exceptions = {
    need: [file('both.txt', { queue: 'rest' })],
    changed: [
      file('both.txt'),
      file('only here.txt'),
      file('old.txt', { deleted: true }),
    ],
  };
  const files = [file('both.txt'), file('old.txt')];
  assert.deepEqual(
    brief(list(files, exceptions, { folder: { type: 'receiveonly' } })),
    {
      'both.txt': 'another warning Out of Sync',
      'old.txt': 'nothing warning Locally Deleted',
      'only here.txt': 'another warning Locally Changed',
    },
  );
  assert.match(
    list(files, exceptions, { folder: { type: 'receiveencrypted' } }).entries[2]
      .state,
    /Unexpected Item/,
  );
});

test('nothing is called up to date when it was not compared', () => {
  const files = [file('a.txt')];
  const unshared = list(files, {}, { folder: { devices: [{}] } });
  assert.equal(brief(unshared)['a.txt'], 'latest muted');
  assert.match(unshared.note, /not shared/);
  assert.equal(
    brief(list(files, {}, { unscanned: true }))['a.txt'],
    'latest muted',
  );
  const tooMany = list(files, { complete: false });
  assert.equal(brief(tooMany)['a.txt'], 'latest muted');
  assert.match(tooMany.note, /Not every file/);
});

test('a large directory shows its first entries and counts the others', () => {
  const files = Array.from({ length: 1003 }, (_, index) =>
    file(String(index).padStart(5, '0')),
  );
  const listing = list(files.reverse());
  assert.equal(listing.entries.length, 1000);
  assert.equal(listing.entries[0].name, '00000');
  assert.equal(listing.more, 3);
});

test('both versions of a file tell what happened', () => {
  const version = (more) => ({ name: 'a', version: ['A:1'], ...more });
  const newer = version({ version: ['A:1', 'B:1'] });
  const text = (local, global) => compareVersions({ local, global }).text;
  assert.match(text(version(), version()), /has the latest version/);
  assert.equal(
    compareVersions({ local: version(), global: version() }).same,
    true,
  );
  assert.match(text(version(), newer), /Another device has the latest/);
  assert.match(text(undefined, newer), /not here yet/);
  assert.match(text(version(), { ...newer, deleted: true }), /will be deleted/);
  assert.match(
    text(version({ deleted: true }), version({ deleted: true })),
    /deleted on all/,
  );
});

test('expanded ignore patterns match whole paths, and the first one decides', () => {
  const ignored = ignoreMatcher([
    '!keep.log',
    '!**/keep.log',
    '*.log',
    '**/*.log',
    '*.log/**',
    '/build',
    '/build/**',
    '(?i)photos/*.jpg',
    '(?d)(?i)**/thumbs.db',
    'a[!b-c]d{x,y}',
    'odd \\*name',
    '[unclosed',
  ]);
  for (const path of [
    'debug.log',
    'deep/er/debug.log',
    'build',
    'build/x/y',
    'Photos/A.JPG',
    'x/Thumbs.db',
    'aZdy',
    'odd *name',
    '[unclosed',
  ])
    assert.equal(ignored(path), true, path);
  for (const path of [
    'keep.log',
    'deep/keep.log',
    'src/build',
    'photos/2026/a.jpg',
    'abdx',
    'odd xname',
    'debug.logs',
  ])
    assert.equal(ignored(path), false, path);
  assert.equal(ignoreMatcher(null)('a'), false);
});

function fakeApi(answers = {}) {
  const calls = [];
  return {
    calls,
    async get(path) {
      calls.push(path);
      if (answers[path] instanceof Error) throw answers[path];
      return answers[path] ?? (path === 'db/browse' ? [] : null);
    },
  };
}

test('only the lists whose counter is above zero are read, once per folder', async () => {
  const view = (info) => ({
    folder,
    info,
    revision: folderRevision(folder, info),
  });
  const quiet = fakeApi();
  await createFileSource(quiet).list(view(idle), '');
  assert.deepEqual(quiet.calls.sort(), ['db/browse', 'db/ignores']);

  const busy = fakeApi({ 'db/need': { rest: [file('a')] } });
  const source = createFileSource(busy);
  const info = { ...idle, needTotalItems: 1, errors: 1 };
  const [answer] = await Promise.all([
    source.list(view(info), ''),
    source.list(view(info), 'sub'),
  ]);
  assert.equal(busy.calls.filter((path) => path === 'db/need').length, 1);
  assert.equal(busy.calls.filter((path) => path === 'folder/errors').length, 1);
  assert.equal(busy.calls.includes('db/localchanged'), false);
  assert.equal(answer.exceptions.need[0].queue, 'rest');

  const paused = fakeApi();
  await createFileSource(paused).list(
    { folder: { ...folder, paused: true } },
    '',
  );
  assert.deepEqual(paused.calls, []);
});

test('a failed read is asked again', async () => {
  const answers = { 'db/ignores': new Error('busy') };
  const source = createFileSource(fakeApi(answers));
  const view = { folder, info: idle, revision: '1' };
  await assert.rejects(source.list(view, ''), /busy/);
  delete answers['db/ignores'];
  assert.equal((await source.list(view, '')).exceptions.complete, true);
});

test('changes during a slow read lead to one more, after a pause', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let clock = 0;
  const reads = [];
  const shown = [];
  const reader = createReader(
    () => new Promise((resolve) => reads.push(resolve)),
    ({ value }) => shown.push(value),
    { now: () => clock },
  );
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  reader.want('1');
  reader.want('2');
  reader.want('3');
  assert.equal(reads.length, 1);
  clock = 7000;
  reads[0]('first');
  await settle();
  assert.deepEqual(shown, ['first']);
  assert.equal(reads.length, 1);
  clock += 34000;
  t.mock.timers.tick(34000);
  assert.equal(reads.length, 1);
  clock += 1000;
  t.mock.timers.tick(1000);
  assert.equal(reads.length, 2);
  reads[1]('second');
  await settle();
  assert.deepEqual(shown, ['first', 'second']);
  reader.want('3');
  assert.equal(reads.length, 2);
  reader.stop();
});

test('a search finds all words, names before paths and short before long', () => {
  const files = (...paths) => paths.map((path) => ({ path, size: 1 }));
  const lists = [
    { folder: 'a', files: files('Trip/Report 2026.pdf', 'report/x.txt', 'b') },
    { folder: 'b', files: files('report.md') },
  ];
  const found = (text) => matchPaths(lists, text).hits.map(({ path }) => path);
  assert.deepEqual(found('REPORT'), [
    'report.md',
    'Trip/Report 2026.pdf',
    'report/x.txt',
  ]);
  assert.deepEqual(found('pdf trip'), ['Trip/Report 2026.pdf']);
  assert.deepEqual(found('nothing'), []);
  const many = [{ folder: 'a', files: files(...Array(130).fill('x')) }];
  assert.equal(matchPaths(many, 'x').more, 30);
});

test('a hit has the size and the state that the tree shows', async () => {
  const answers = {
    'db/browse': [
      {
        name: 'Letters',
        type: 'FILE_INFO_TYPE_DIRECTORY',
        children: [
          { name: 'bank.odt', type: 'FILE_INFO_TYPE_FILE', size: 10 },
          { name: 'bank old.odt', type: 'FILE_INFO_TYPE_FILE', size: 20 },
          { name: 'bank.log', type: 'FILE_INFO_TYPE_FILE', size: 30 },
        ],
      },
    ],
    'db/need': {
      rest: [
        {
          name: 'Letters/bank.odt',
          type: 'FILE_INFO_TYPE_FILE',
          size: 11,
        },
      ],
    },
    'db/ignores': { expanded: ['*.log', '**/*.log'] },
  };
  const api = { get: async (path) => answers[path] };
  const view = {
    folder: {
      id: 'a',
      label: 'Docs',
      type: 'sendreceive',
      devices: [{ deviceID: 'A' }, { deviceID: 'B' }],
    },
    info: { state: 'idle', needTotalItems: 1, globalFiles: 3 },
    revision: '1',
  };
  const search = createFileSearch(api, createFileSource(api));
  const { hits } = await search([view], 'bank');
  assert.deepEqual(
    hits.map(({ entry }) => [entry.name, entry.where, entry.size, entry.state]),
    [
      ['bank.log', 'Docs/Letters', 30, 'Ignored'],
      ['bank.odt', 'Docs/Letters', 11, 'Out of Sync'],
      ['bank old.odt', 'Docs/Letters', 20, ''],
    ],
  );
});
