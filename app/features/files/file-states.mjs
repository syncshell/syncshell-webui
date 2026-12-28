// Copyright (C) 2026 The Syncshell Authors.
// SPDX-License-Identifier: MPL-2.0

// The states and words that all Syncshell programs share for files. Syncthing
// lists only what is not in sync; everything else is up to date, if the folder
// is compared at all.
import { originalPath } from '../conflicts/conflictFilename.mjs';
import { isWaitingForDevice } from '../../core/session/folderErrors.mjs';
import {
  failedItems,
  folderStatePresentation,
  folderStatus,
} from '../folders/folder-status.mjs';

export const ENTRY_LIMIT = 1000;
export const LIST_LIMIT = 2000;

const DIRECTORY = 'FILE_INFO_TYPE_DIRECTORY';

const meanings = {
  Loading: 'The state of this folder has not been read yet.',
  Unknown: 'Syncthing has said nothing about this folder yet.',
  Unshared: 'Not shared with another device yet.',
  Paused: 'On hold. Its files are not compared.',
  Stopped: 'Stopped by an error. Its files are not compared.',
  'Up to Date': 'This device has the latest version.',
  Starting: 'Syncthing is starting the folder.',
  'Waiting to Scan': 'Waiting for other folders before scanning.',
  Scanning: 'Looking for changes on this device.',
  'Waiting to Sync': 'Waiting for other folders before syncing.',
  'Preparing to Sync': 'Gathering the changes to synchronize.',
  Syncing: 'Downloading changes from other devices.',
  'Waiting to Clean': 'Waiting to remove old versions of files.',
  'Cleaning Versions': 'Removing old versions of files.',
  'Out of Sync': 'Not everything here is the latest version.',
  'Failed Items': 'Some items could not be synchronized.',
  'Waiting for a Device':
    'No connected device has the missing files. It goes on when one does.',
  'Local Additions': 'Receive only: changes made here are not sent.',
  'Unexpected Items': 'Only encrypted data belongs here.',

  Ignored: 'Left out by the ignore patterns, not synchronized.',
  'Conflict Copy':
    'Changed on two devices, and this copy lost. It is synced like any other file.',
  'Not Here Yet': 'The latest version is not here yet.',
  'Newer Elsewhere': 'Another device has the latest version.',
  'Deleted Elsewhere': 'Deleted on another device, still here.',
  'Locally Changed':
    'Changed only here. Receive only: this is not sent to others.',
  'Locally Deleted':
    'Deleted only here. Receive only: this is not sent to others.',
  'Unexpected Item': 'Only encrypted data belongs here.',
};
const notTaken = 'Send only: changes from others are not applied.';

const notCompared = {
  Loading: '',
  Unknown: '',
  Paused: 'This folder is paused, so Syncthing does not list its files.',
  Stopped: 'This folder has stopped. Its files are not compared.',
  Unshared: 'This folder is not shared with another device.',
};

// A text with a number, for t(). English has its two forms here.
const counted = (one, other, count) => [count === 1 ? one : other, { count }];
const troubles = {
  failed: (count) =>
    counted('{%count%} item failed', '{%count%} items failed', count),
  behind: (count) =>
    counted('{%count%} item out of sync', '{%count%} items out of sync', count),
  changed: (count) =>
    counted(
      '{%count%} item changed only here',
      '{%count%} items changed only here',
      count,
    ),
  unexpected: (count) =>
    counted('{%count%} unexpected item', '{%count%} unexpected items', count),
};

/** Texts are kept as keys with their values and translated where they show. */
export const sayAll = (t, texts) =>
  texts
    .map((text) => (Array.isArray(text) ? t(...text) : t(text)))
    .filter(Boolean)
    .join('\n');

export const folderState = (folder, info) =>
  folderStatePresentation(folderStatus(folder, info)).label;

export const isCompared = (state) => !(state in notCompared);

/** The row of a whole folder in the tree. */
export function folderEntry(folder, info, unscanned) {
  const state = folderState(folder, info);
  // While data moves, the word says so, but the mark keeps what is wrong.
  const failed = state === 'Stopped' || failedItems(info) > 0;
  const behind = info?.needTotalItems > 0 || info?.receiveOnlyTotalItems > 0;
  let sync = 'success';
  if (state === 'Stopped') sync = 'danger';
  else if (!isCompared(state) || unscanned) sync = 'muted';
  else if (failed) sync = 'danger';
  else if (behind) sync = 'warning';
  const { role } = folderStatePresentation(folderStatus(folder, info));
  const help = [];
  if (info && !folder.paused) {
    if (failedItems(info) > 0) help.push(troubles.failed(failedItems(info)));
    if (info.needTotalItems > 0)
      help.push(troubles.behind(info.needTotalItems));
    if (info.receiveOnlyTotalItems > 0)
      help.push(
        folder.type === 'receiveencrypted'
          ? troubles.unexpected(info.receiveOnlyTotalItems)
          : troubles.changed(info.receiveOnlyTotalItems),
      );
  }
  help.push(meanings[state]);
  if (info?.needTotalItems > 0 && folder.type === 'sendonly')
    help.push(notTaken);
  return {
    name: folder.label || folder.id,
    directory: true,
    size: info?.localBytes,
    files: info?.localFiles,
    here: behind ? 'another' : 'latest',
    sync,
    state: state === 'Up to Date' ? '' : state,
    role,
    help,
  };
}

// Syncthing keeps these names for itself.
const isInternal = (name) =>
  ['.stfolder', '.stignore', '.stversions'].includes(name) ||
  name.startsWith('.syncthing.') ||
  name.startsWith('~syncthing~');

function say(entry, state, role = 'warning') {
  Object.assign(entry, { state, role, help: [meanings[state]] });
}

function troubleBelow(counts) {
  const lines = ['failed', 'behind', 'changed']
    .filter((kind) => counts[kind])
    .map((kind) => troubles[kind](counts[kind]));
  const role = counts.failed ? 'danger' : 'warning';
  return {
    // The first is the worst.
    state: lines[0],
    role,
    sync: role,
    help: [...lines, 'Open this directory to see where.'],
  };
}

// Puts what is not in sync into the rows of one directory. What is further down
// counts for its directory. Failed wins, then out of sync, then local changes.
function markExceptions(rows, directory, folder, exceptions) {
  const prefix = directory ? directory + '/' : '';
  const broken = exceptions.failed.filter(
    (file) => !isWaitingForDevice(file.error),
  );
  const waiting = new Set(
    exceptions.failed
      .filter((file) => isWaitingForDevice(file.error))
      .map((file) => file.path),
  );
  const failed = new Set(broken.map((file) => file.path));
  const needed = new Set(exceptions.need.map((file) => file.name));
  const below = new Map();

  function find(path, kind) {
    if (!path.startsWith(prefix)) return null;
    const [name, ...deeper] = path.slice(prefix.length).split('/');
    if (!rows.has(name))
      rows.set(name, {
        name,
        directory: deeper.length > 0,
        here: 'nothing',
        sync: 'warning',
        state: '',
        help: [],
      });
    if (!deeper.length) return rows.get(name);
    if (!below.has(name)) below.set(name, { failed: 0, behind: 0, changed: 0 });
    if (kind === 'failed' || !failed.has(path)) below.get(name)[kind]++;
    return null;
  }

  for (const file of exceptions.need) {
    const entry = find(file.name, 'behind');
    if (!entry) continue;
    entry.sync = 'warning';
    // The disk cannot be seen from here, so neither can an older version.
    entry.here = 'another';
    entry.directory = file.type === DIRECTORY;
    if (file.deleted) say(entry, 'Deleted Elsewhere');
    else {
      if (!entry.directory) entry.size = file.size;
      say(entry, 'Out of Sync');
      entry.help = ['The latest version is not on this device yet.'];
    }
    if (file.queue === 'progress') {
      entry.state = 'Syncing';
      entry.help.push('It is being downloaded now.');
    } else if (file.queue === 'queued') {
      entry.state = 'Queued';
      entry.help.push('It is queued to be downloaded next.');
    } else if (waiting.has(file.name)) {
      entry.state = 'Waiting for a Device';
      entry.help.push('No connected device has it.');
    } else if (folder.type === 'sendonly') entry.help.push(notTaken);
  }
  for (const file of exceptions.changed) {
    // Changed here and then elsewhere: the cluster wins.
    if (needed.has(file.name)) continue;
    const entry = find(file.name, 'changed');
    if (!entry) continue;
    entry.sync = 'warning';
    entry.here = file.deleted ? 'nothing' : 'another';
    entry.directory = file.type === DIRECTORY;
    if (!file.deleted && !entry.directory) entry.size = file.size;
    if (folder.type === 'receiveencrypted') say(entry, 'Unexpected Item');
    else say(entry, file.deleted ? 'Locally Deleted' : 'Locally Changed');
  }
  for (const file of broken) {
    const entry = find(file.path, 'failed');
    if (!entry) continue;
    Object.assign(entry, {
      sync: 'danger',
      role: 'danger',
      state: 'Failed',
      help: ['It could not be synchronized:', file.error],
    });
  }
  for (const [name, trouble] of below) {
    const entry = rows.get(name);
    if (entry.state && !['Ignored', 'Conflict Copy'].includes(entry.state))
      continue;
    Object.assign(entry, troubleBelow(trouble));
    if (entry.here === 'latest') entry.here = 'another';
  }
}

const names = new Intl.Collator(undefined, { sensitivity: 'base' });

/** Gives everything in one directory its state. */
export function listDirectory({ folder, info, unscanned, directory, found }) {
  const state = folderState(folder, info);
  const compared = isCompared(state) && !unscanned;
  const usual = {
    here: 'latest',
    sync: 'success',
    state: '',
    help: ['This device has the latest version, as of the last scan.'],
  };
  let note = notCompared[state] || '';
  if (['Scanning', 'Waiting to Scan'].includes(state))
    usual.help.push('Looking for newer changes now.');
  if (!compared) {
    usual.sync = 'muted';
    usual.help = [
      unscanned
        ? 'Not scanned yet: nothing is known about its files.'
        : meanings[state],
    ];
  } else if (!found.exceptions.complete) {
    note = 'Very much is out of sync. Not every file below is marked yet.';
    usual.sync = 'muted';
    usual.help = [note];
  }
  const rows = new Map();
  for (const file of found.files) {
    if (isInternal(file.name)) continue;
    const path = directory ? directory + '/' + file.name : file.name;
    const isDirectory = file.type === DIRECTORY;
    const entry = {
      ...usual,
      name: file.name,
      directory: isDirectory,
      size: isDirectory ? undefined : file.size,
    };
    if (found.ignored(path)) {
      say(entry, 'Ignored', 'muted');
      entry.sync = 'muted';
    } else if (originalPath(file.name)) say(entry, 'Conflict Copy');
    rows.set(file.name, entry);
  }
  if (compared) markExceptions(rows, directory, folder, found.exceptions);
  const entries = [...rows.values()].sort(
    (a, b) =>
      Number(b.directory) - Number(a.directory) ||
      names.compare(a.name, b.name) ||
      (a.name < b.name ? -1 : 1),
  );
  return {
    entries: entries.slice(0, ENTRY_LIMIT),
    more: Math.max(0, entries.length - ENTRY_LIMIT),
    note,
  };
}

const exists = (file) =>
  !!file?.name && !file.deleted && !file.invalid && !file.ignored;

/** Compares the version of a file on this device with the latest one. */
export function compareVersions({ local, global } = {}) {
  const same =
    !!local?.name &&
    !!global?.name &&
    String(local.version) === String(global.version);
  let text = meanings['Newer Elsewhere'];
  if (same)
    text = exists(global)
      ? meanings['Up to Date']
      : 'It was deleted on all devices.';
  else if (!exists(global))
    text = exists(local)
      ? 'It was deleted on another device and will be deleted here.'
      : 'It was deleted on all devices.';
  else if (!exists(local)) text = meanings['Not Here Yet'];
  return {
    same,
    text,
    local: exists(local) ? local : null,
    global: exists(global) ? global : null,
  };
}
