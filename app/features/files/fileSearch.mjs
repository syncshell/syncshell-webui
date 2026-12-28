// Copyright (C) 2026 The Syncshell Authors.
// SPDX-License-Identifier: MPL-2.0

const DIRECTORY = 'FILE_INFO_TYPE_DIRECTORY';
export const HIT_LIMIT = 100;
/** Syncthing sends all names at once, which gets heavy for a browser. */
export const LARGE_FOLDER = 200000;

function* paths(nodes, parent = '') {
  for (const node of nodes) {
    const path = parent + node.name;
    if (node.type === DIRECTORY) yield* paths(node.children || [], path + '/');
    else yield path;
  }
}

const baseName = (path) => path.slice(path.lastIndexOf('/') + 1);

/** Hits in the name come before those in the path, short ones first. */
export function matchPaths(lists, text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = [];
  for (const { folder, files } of lists)
    for (const path of files) {
      const lower = path.toLowerCase();
      if (!words.every((word) => lower.includes(word))) continue;
      const name = baseName(lower);
      hits.push({
        folder,
        path,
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

/**
 * Searches the names that Syncthing knows. The names of a folder are read once
 * and again when it changed, one folder after the other.
 */
export function createFileSearch(api) {
  const known = new Map();

  async function names({ folder, revision }) {
    const last = known.get(folder.id);
    if (last?.revision === revision) return last.files;
    const tree = await api.get('db/browse', { query: { folder: folder.id } });
    const files = [...paths(tree || [])];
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
    return { ...matchPaths(lists, text), failed };
  };
}
