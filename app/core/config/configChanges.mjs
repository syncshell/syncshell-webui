// Copyright (C) 2026 The Syncshell Authors.
// SPDX-License-Identifier: MPL-2.0

import { cloneConfig } from './configValues.mjs';

const isObject = (value) =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const changedKeys = (before, after) =>
  [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (key) => !same(before[key], after[key]),
  );
const pick = (object, keys) =>
  Object.fromEntries(keys.map((key) => [key, object[key]]));

function identityKey(...lists) {
  const items = lists.flat();
  return ['deviceID', 'id'].find((key) =>
    items.every((item) => isObject(item) && item[key] !== undefined),
  );
}

function applyListEdits(current, before, after, key) {
  const find = (list, item) => list.find((other) => other[key] === item[key]);
  const result = current.filter(
    (item) => !find(before, item) || find(after, item),
  );
  for (const item of after) {
    const original = find(before, item);
    const index = result.findIndex((other) => other[key] === item[key]);
    if (index >= 0)
      result[index] = applyEdits(result[index], original || {}, item);
    else if (!original) result.push(cloneConfig(item));
    else if (!same(original, item))
      throw new Error('This was removed elsewhere in the meantime.');
  }
  return result;
}

/**
 * Repeats on `current` what was edited between `before` and `after`. All other
 * values stay as they are, so changes made elsewhere survive.
 */
export function applyEdits(current, before, after) {
  if (same(before, after)) return current;
  if (isObject(before) && isObject(after)) {
    const result = { ...current };
    for (const key of changedKeys(before, after)) {
      if (key in after)
        result[key] = applyEdits(result[key], before[key], after[key]);
      else delete result[key];
    }
    return result;
  }
  if ([current, before, after].every(Array.isArray)) {
    const key = identityKey(current, before, after);
    if (key) return applyListEdits(current, before, after, key);
  }
  return cloneConfig(after);
}

// Syncthing decodes a list over the old one, place by place. A field that is
// not named keeps the value of whoever was there, passwords included.
const completeMembers = (folder) =>
  folder.devices
    ? {
        ...folder,
        devices: folder.devices.map((member) => ({
          introducedBy: '',
          encryptionPassword: '',
          ...member,
        })),
      }
    : folder;

function listChanges(before, after, key) {
  const find = (list, item) => list.find((other) => other[key] === item[key]);
  return {
    added: after.filter((item) => !find(before, item)),
    removed: before.filter((item) => !find(after, item)),
    edited: after
      .filter((item) => find(before, item))
      .map((item) => ({ item, keys: changedKeys(find(before, item), item) }))
      .filter(({ keys }) => keys.length),
  };
}

const entryPath = (list, id) => `config/${list}/${encodeURIComponent(id)}`;

// One entry gets only its changed fields. Several go in one request, because
// Syncthing would save and announce each of them.
function editRequests(list, edited, id, canReplace) {
  const together = edited.filter(({ item }) => canReplace(item));
  const single =
    together.length > 1
      ? edited.filter((edit) => !together.includes(edit))
      : edited;
  return [
    ...(together.length > 1
      ? [
          {
            method: 'PUT',
            path: `config/${list}`,
            body: together.map(({ item }) => item),
          },
        ]
      : []),
    ...single.map(({ item, keys }) => ({
      method: 'PATCH',
      path: entryPath(list, id(item)),
      body: pick(item, keys),
    })),
  ];
}

function folderRequests(before, after) {
  const { added, removed, edited } = listChanges(
    before.folders,
    after.folders,
    'id',
  );
  // A PUT fills versioning parameters that a folder lacks from the defaults
  // for new folders.
  const parameters = Object.keys(
    before.defaults?.folder?.versioning?.params || {},
  );
  const hasAllParameters = (folder) =>
    parameters.every((name) => name in (folder.versioning?.params || {}));
  return [
    ...added.map((folder) => ({
      method: 'POST',
      path: 'config/folders',
      body: completeMembers(folder),
    })),
    ...editRequests(
      'folders',
      edited.map(({ item, keys }) => ({ item: completeMembers(item), keys })),
      (folder) => folder.id,
      hasAllParameters,
    ),
    ...removed.map((folder) => ({
      method: 'DELETE',
      path: entryPath('folders', folder.id),
    })),
  ];
}

function deviceRequests(before, after) {
  const { added, removed, edited } = listChanges(
    before.devices,
    after.devices,
    'deviceID',
  );
  return {
    added: added.map((device) => ({
      method: 'POST',
      path: 'config/devices',
      body: device,
    })),
    edited: editRequests(
      'devices',
      edited,
      (device) => device.deviceID,
      () => true,
    ),
    removed: removed.map((device) => ({
      method: 'DELETE',
      path: entryPath('devices', device.deviceID),
    })),
  };
}

function sectionRequests(before, after, path) {
  const keys = changedKeys(before || {}, after || {});
  return keys.length
    ? [{ method: 'PATCH', path, body: pick(completeMembers(after), keys) }]
    : [];
}

// Syncthing itself takes a removed device out of all folders.
function withoutRemovedDevices(before, after) {
  const removed = before.devices.filter(
    (device) =>
      !after.devices.some((other) => other.deviceID === device.deviceID),
  );
  if (!removed.length) return before;
  return {
    ...before,
    folders: before.folders.map((folder) => ({
      ...folder,
      devices: folder.devices.filter(
        (member) =>
          !removed.some((device) => device.deviceID === member.deviceID),
      ),
    })),
  };
}

const narrowSections = [
  'folders',
  'devices',
  'options',
  'ldap',
  'defaults',
  'gui',
];

function needsWholeConfig(before, after) {
  // The router splits at slashes, and browsers resolve dots.
  const unaddressable = ({ id }) => id.includes('/') || /^\.{1,2}$/.test(id);
  const { removed, edited } = listChanges(before.folders, after.folders, 'id');
  return (
    changedKeys(before, after).some((key) => !narrowSections.includes(key)) ||
    [...removed, ...edited.map(({ item }) => item)].some(unaddressable)
  );
}

/** Saves one entry of a list. Without an `original` it has to be new. */
export function applyEntryEdits(entries, original, value) {
  return applyEdits(entries, original ? [original] : [], [value]);
}

/**
 * The requests that turn `before`, just read from Syncthing, into `after`. Each
 * one names only what changed, so it cannot undo anything else.
 */
export function configRequests(before, after) {
  if (same(before, after)) return [];
  if (needsWholeConfig(before, after))
    return [{ method: 'PUT', path: 'config', body: after }];
  const devices = deviceRequests(before, after);
  const ignores = after.defaults?.ignores;
  return [
    ...devices.added,
    ...folderRequests(withoutRemovedDevices(before, after), after),
    ...devices.edited,
    ...devices.removed,
    ...sectionRequests(before.options, after.options, 'config/options'),
    ...sectionRequests(before.ldap, after.ldap, 'config/ldap'),
    ...sectionRequests(
      before.defaults?.folder,
      after.defaults?.folder,
      'config/defaults/folder',
    ),
    ...sectionRequests(
      before.defaults?.device,
      after.defaults?.device,
      'config/defaults/device',
    ),
    ...(same(before.defaults?.ignores, ignores)
      ? []
      : [{ method: 'PUT', path: 'config/defaults/ignores', body: ignores }]),
    // Last, because a new address or key ends this connection.
    ...sectionRequests(before.gui, after.gui, 'config/gui'),
  ];
}
