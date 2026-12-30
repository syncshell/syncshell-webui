// Copyright (C) 2026 The Syncshell Authors.
// SPDX-License-Identifier: MPL-2.0

import { countFolderConflicts } from './loadConflictGroups.mjs';

const FIRST_WAIT = 1500;
const SHORTEST_WAIT = 5000;
const LONGEST_READ = 20000;

/**
 * Counts the conflicts of each folder in the background. To find them Syncthing
 * lists all files of a folder, which takes long in a big one. So this reads one
 * folder at a time, only after its files have changed and while it rests, and
 * the longer a folder took, the longer it waits before the next time.
 */
export function createConflictCounts(api, onChange, clock = globalThis) {
  const known = new Map();
  let folders = [];
  let timer;
  let request;
  let stopped = false;

  const revision = (info) => `${info.sequence}:${info.globalFiles}`;

  function due(now) {
    let next = null;
    for (const { folder, info } of folders) {
      if (folder.paused || info?.state !== 'idle') continue;
      const last = known.get(folder.id);
      if (last?.revision === revision(info)) continue;
      const at = last?.again ?? now;
      if (!next || at < next.at) next = { folder, info, at };
    }
    return next;
  }

  function plan(wait = 0) {
    clock.clearTimeout(timer);
    if (stopped || request) return;
    const next = due(Date.now());
    if (next)
      timer = clock.setTimeout(
        () => read(next),
        Math.max(wait, next.at - Date.now()),
      );
  }

  async function read({ folder, info }) {
    const started = Date.now();
    const last = known.get(folder.id);
    request = new AbortController();
    const limit = clock.setTimeout(() => request.abort(), LONGEST_READ);
    let count = last?.count;
    try {
      count = await countFolderConflicts(api, folder, request.signal);
    } catch {
      // Too big or not readable now: the tab itself still shows the list.
    }
    clock.clearTimeout(limit);
    request = null;
    if (stopped) return;
    known.set(folder.id, {
      count,
      revision: revision(info),
      again: Date.now() + Math.max(SHORTEST_WAIT, 20 * (Date.now() - started)),
    });
    publish();
    plan();
  }

  function publish() {
    onChange(
      Object.fromEntries(
        folders
          .filter(({ folder }) => !folder.paused)
          .map(({ folder }) => [folder.id, known.get(folder.id)?.count || 0]),
      ),
    );
  }

  return {
    update(next) {
      folders = next;
      plan(known.size ? 0 : FIRST_WAIT);
    },
    stop() {
      stopped = true;
      clock.clearTimeout(timer);
      request?.abort();
    },
  };
}
