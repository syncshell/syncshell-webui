// Copyright (C) 2026 The Syncshell Authors.
// SPDX-License-Identifier: MPL-2.0

import { listDirectory } from './file-states.mjs';
import { nothingSpecial } from './fileSource.mjs';

const DIRECTORY = 'FILE_INFO_TYPE_DIRECTORY';
export const HIT_LIMIT = 100;
/** Syncthing sends all names at once, which gets heavy for a browser. */
export const LARGE_FOLDER = 200000;

function* allFiles(nodes, parent = '') {
  for (const node of nodes) {
    const path = parent + node.name;
    if (node.type === DIRECTORY)
      yield* allFiles(node.children || [], path + '/');
    else yield { path, size: node.size };
  }
}

const baseName = (path) => path.slice(path.lastIndexOf('/') + 1);

/** Hits in the name come before those in the path, short ones first. */
export function matchPaths(lists, text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = [];
  for (const { folder, files } of lists)
    for (const { path, size } of files) {
      const lower = path.toLowerCase();
      if (!words.every((word) => lower.includes(word))) continue;
      const name = baseName(lower);
      hits.push({
        folder,
        path,
        size,
        rank: words.every((word) => name.includes(word)) ? 0 : 1,
      });
    }
  hits.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.path.length - b.path.length ||
      (a.path < b.path ? -1 : 1),
  );
  return { hits: hits.slice(0, HIT_LIMIT), more: hits.length - HIT_LIMIT };
}

/** A hit looks as it does in the tree, and says where it is. */
export function hitEntry(view, marks, { path, size }) {
  const at = path.lastIndexOf('/');
  const directory = path.slice(0, Math.max(0, at));
  const name = path.slice(at + 1);
  const { entries } = listDirectory({
    ...view,
    directory,
    found: { files: [{ name, size }], ...marks },
  });
  const { folder } = view;
  return {
    ...(entries.find((entry) => entry.name === name) || { name, state: '' }),
    where: [folder.label || folder.id, directory].filter(Boolean).join('/'),
  };
}

/**
 * Searches the names that Syncthing knows. The names of a folder are read once
 * and again when it changed, one folder after the other.
 */
export function createFileSearch(api, source) {
  const known = new Map();

  async function names({ folder, revision }) {
    const last = known.get(folder.id);
    if (last?.revision === revision) return last.files;
    const tree = await api.get('db/browse', { query: { folder: folder.id } });
    const files = [...allFiles(tree || [])];
    known.set(folder.id, { revision, files });
    return files;
  }

  return async (views, text) => {
    const lists = [];
    const failed = [];
    for (const view of views)
      try {
        lists.push({ folder: view.folder.id, files: await names(view) });
      } catch (error) {
        failed.push(`${view.folder.label || view.folder.id}: ${error.message}`);
      }
    const { hits, more } = matchPaths(lists, text);
    const marks = new Map();
    for (const view of views)
      if (hits.some(({ folder }) => folder === view.folder.id))
        marks.set(view.folder.id, {
          view,
          found: await source.marks(view).catch(() => null),
        });
    return {
      hits: hits.map((hit) => {
        const { view, found } = marks.get(hit.folder);
        return {
          ...hit,
          entry: found
            ? hitEntry(view, found, hit)
            : { ...hitEntry(view, nothingSpecial, hit), sync: '' },
        };
      }),
      more,
      failed,
    };
  };
}
