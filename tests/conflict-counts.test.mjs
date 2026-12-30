import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createConflictCounts } from '../app/features/conflicts/conflictCounts.mjs';

const file = (name) => ({ name, type: 'FILE_INFO_TYPE_FILE' });
const copy = (name) =>
  file(`${name}.sync-conflict-20260908-120000-ABCDEFG.txt`);
const idle = (sequence) => ({ state: 'idle', sequence, globalFiles: 3 });
const folder = (id, info, paused = false) => ({ folder: { id, paused }, info });

/** Timers that run when the test says so. */
function handClock() {
  const timers = new Map();
  let last = 0;
  return {
    waits: () => [...timers.values()].map(({ wait }) => wait),
    setTimeout(run, wait) {
      timers.set(++last, { run, wait });
      return last;
    },
    clearTimeout: (id) => timers.delete(id),
    async run() {
      const [id, { run }] = [...timers][0];
      timers.delete(id);
      await run();
    },
  };
}

function setup(trees) {
  const clock = handClock();
  const reads = [];
  let counts;
  const api = {
    async get(path, { query }) {
      assert.equal(path, 'db/browse');
      reads.push(query.folder);
      if (trees[query.folder] instanceof Error) throw trees[query.folder];
      return trees[query.folder];
    },
  };
  const counter = createConflictCounts(api, (next) => (counts = next), clock);
  return { clock, reads, counter, trees, counts: () => counts };
}

test('conflicts are counted by file, one folder after the other', async () => {
  const { clock, reads, counter, counts } = setup({
    none: [file('a.txt')],
    one: [file('a.txt'), copy('a')],
    many: [
      copy('a'),
      file('a.sync-conflict-20260909-120000-ABCDEFG.txt'),
      { name: 'sub', type: 'FILE_INFO_TYPE_DIRECTORY', children: [copy('b')] },
    ],
  });
  counter.update([
    folder('none', idle(1)),
    folder('one', idle(1)),
    folder('many', idle(1)),
  ]);
  for (let index = 0; index < 3; index++) await clock.run();
  assert.deepEqual(reads, ['none', 'one', 'many']);
  assert.deepEqual(counts(), { none: 0, one: 1, many: 2 });
  assert.deepEqual(clock.waits(), []);
});

test('a folder is read again only after a change, at rest and with a pause', async () => {
  const { clock, reads, counter, counts, trees } = setup({ a: [copy('a')] });
  counter.update([folder('a', { ...idle(1), state: 'syncing' })]);
  assert.deepEqual(clock.waits(), []);
  counter.update([folder('a', idle(1))]);
  await clock.run();
  counter.update([folder('a', idle(1))]);
  assert.deepEqual(clock.waits(), []);

  trees.a = [];
  counter.update([folder('a', idle(2))]);
  assert.ok(clock.waits()[0] > 4000);
  await clock.run();
  assert.deepEqual(reads, ['a', 'a']);
  assert.deepEqual(counts(), { a: 0 });
});

test('a paused folder counts nothing and an error keeps the last number', async () => {
  const { clock, counter, counts, trees } = setup({ a: [copy('a')], b: [] });
  counter.update([folder('a', idle(1)), folder('b', idle(1), true)]);
  await clock.run();
  assert.deepEqual(counts(), { a: 1 });
  trees.a = new Error('too slow');
  counter.update([folder('a', idle(2))]);
  await clock.run();
  assert.deepEqual(counts(), { a: 1 });
  assert.deepEqual(clock.waits(), []);
});
