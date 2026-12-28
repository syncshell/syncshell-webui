// Copyright (C) 2026 The Syncshell Authors.
// SPDX-License-Identifier: MPL-2.0

import { ignoreMatcher } from './ignorePatterns.mjs';
import { LIST_LIMIT, folderState, isCompared } from './file-states.mjs';

const EXCEPTIONS_AGE = 10000;

/** What a folder answers when nothing in it is special. */
export const nothingSpecial = {
  exceptions: { need: [], changed: [], failed: [], complete: true },
  ignored: () => false,
};

/** Changes whenever a folder may list other files or other states. */
export function folderRevision(folder, info, unscanned) {
  return JSON.stringify([
    folder.id,
    folder.path,
    folder.type,
    isCompared(folderState(folder, info)) && !unscanned,
    ...[
      'needTotalItems',
      'receiveOnlyTotalItems',
      'errors',
      'pullErrors',
      'globalFiles',
      'globalDirectories',
      'globalBytes',
      'localFiles',
      'localDirectories',
      'localBytes',
      'sequence',
    ].map((key) => info?.[key]),
  ]);
}

/**
 * Reads directories from Syncthing's index. Syncthing reads everything below a
 * directory to list it, and its list of needed files is slow even when it is
 * empty. So this asks for one directory at a time, and only for the lists whose
 * counter is above zero.
 */
export function createFileSource(api) {
  const known = new Map();

  async function readExceptions(folder, info) {
    const query = { folder: folder.id, page: 1, perpage: LIST_LIMIT };
    const [need, changed, failed, patterns] = await Promise.all([
      info.needTotalItems > 0 ? api.get('db/need', { query }) : null,
      info.receiveOnlyTotalItems > 0
        ? api.get('db/localchanged', { query })
        : null,
      info.errors > 0 || info.pullErrors > 0
        ? api.get('folder/errors', { query })
        : null,
      api.get('db/ignores', { query: { folder: folder.id } }),
    ]);
    const lists = {
      need: ['progress', 'queued', 'rest'].flatMap((queue) =>
        (need?.[queue] || []).map((file) => ({ ...file, queue })),
      ),
      changed: changed?.files || [],
      failed: failed?.errors || [],
    };
    return {
      ignored: ignoreMatcher(patterns?.expanded),
      exceptions: {
        ...lists,
        complete: Object.values(lists).every(
          (list) => list.length < LIST_LIMIT,
        ),
      },
    };
  }

  // Opening several directories of a folder asks once.
  function exceptions(folder, info, revision) {
    const last = known.get(folder.id);
    if (last?.revision === revision && Date.now() - last.at < EXCEPTIONS_AGE)
      return last.answer;
    const answer = readExceptions(folder, info);
    known.set(folder.id, { revision, at: Date.now(), answer });
    answer.catch(() => {
      if (known.get(folder.id)?.answer === answer) known.delete(folder.id);
    });
    return answer;
  }

  /** Which files of a folder are not as usual. */
  async function marks({ folder, info, unscanned, revision }) {
    const compared = isCompared(folderState(folder, info)) && !unscanned;
    return compared ? exceptions(folder, info, revision) : nothingSpecial;
  }

  return {
    marks,
    async list(view, directory) {
      const { folder } = view;
      if (folder.paused) return { files: [], ...nothingSpecial };
      const [files, special] = await Promise.all([
        api.get('db/browse', {
          query: { folder: folder.id, prefix: directory, levels: 0 },
        }),
        marks(view),
      ]);
      return { files: files || [], ...special };
    },
    info: (folder, path) =>
      api.get('db/file', { query: { folder: folder.id, file: path } }),
  };
}

/**
 * Reads again when something changed, one read at a time. The pause after each
 * grows with the time it took, so that a large folder that is syncing does not
 * keep Syncthing busy with questions.
 */
export function createReader(
  read,
  publish,
  { pause = 2000, share = 5, now = () => performance.now() } = {},
) {
  let wanted;
  let shown;
  let running = false;
  let stopped = false;
  let timer;
  let earliest = 0;

  function follow() {
    if (stopped || running || timer || wanted === undefined || wanted === shown)
      return;
    const wait = earliest - now();
    if (wait <= 0) run();
    else
      timer = setTimeout(() => {
        timer = undefined;
        follow();
      }, wait);
  }

  async function run() {
    const revision = wanted;
    const began = now();
    running = true;
    let answer;
    try {
      answer = { value: await read() };
    } catch (error) {
      answer = { error };
    }
    running = false;
    if (stopped) return;
    shown = revision;
    earliest = now() + Math.max(pause, share * (now() - began));
    publish(answer);
    follow();
  }

  return {
    want(revision) {
      wanted = revision;
      follow();
    },
    /** Finishes a read that has begun, but starts no other. */
    rest() {
      clearTimeout(timer);
      timer = undefined;
      wanted = undefined;
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
