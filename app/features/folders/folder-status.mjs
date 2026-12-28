// Copyright (C) 2014 The Syncthing Authors.
// SPDX-License-Identifier: MPL-2.0

// The words, their order and colors are those that all Syncshell programs share.
export const folderStates = {
  loading: { label: 'Loading', icon: 'hourglass', role: 'muted' },
  paused: { label: 'Paused', icon: 'pause', role: 'warning' },
  stopped: { label: 'Stopped', icon: 'stop', role: 'danger' },
  unknown: { label: 'Unknown', icon: 'help', role: 'muted' },
  syncing: { label: 'Syncing', icon: 'refresh', role: 'warning' },
  faileditems: { label: 'Failed Items', icon: 'circle-alert', role: 'danger' },
  'device-waiting': {
    label: 'Waiting for a Device',
    icon: 'hourglass',
    role: 'warning',
  },
  'sync-waiting': {
    label: 'Waiting to Sync',
    icon: 'hourglass',
    role: 'warning',
  },
  'sync-preparing': {
    label: 'Preparing to Sync',
    icon: 'hourglass',
    role: 'warning',
  },
  'scan-waiting': {
    label: 'Waiting to Scan',
    icon: 'hourglass',
    role: 'warning',
  },
  scanning: { label: 'Scanning', icon: 'search', role: 'warning' },
  'clean-waiting': {
    label: 'Waiting to Clean',
    icon: 'hourglass',
    role: 'warning',
  },
  cleaning: { label: 'Cleaning Versions', icon: 'recycle', role: 'warning' },
  starting: { label: 'Starting', icon: 'hourglass', role: 'warning' },
  outofsync: { label: 'Out of Sync', icon: 'circle-alert', role: 'warning' },
  localadditions: {
    label: 'Local Additions',
    icon: 'circle-alert',
    role: 'warning',
  },
  localunencrypted: {
    label: 'Unexpected Items',
    icon: 'circle-alert',
    role: 'warning',
  },
  unshared: { label: 'Unshared', icon: 'unlink', role: 'muted' },
  idle: { label: 'Up to Date', icon: 'check', role: 'success' },
};

/** Files that someone has to look at, without those that wait for a device. */
export const failedItems = (info) =>
  Math.max(info?.errors || 0, info?.pullErrors || 0) -
  (info?.waitingItems || 0);

const hasLocalChanges = (folder, info) =>
  ['receiveonly', 'receiveencrypted'].includes(folder.type) &&
  info?.receiveOnlyTotalItems > 0;

export function folderStatus(folder, info) {
  if (folder.paused) return 'paused';
  if (!info) return 'loading';
  if (info.state === 'error' || info.error) return 'stopped';
  if (!info.state) return 'unknown';
  // One unreadable file must not hide a whole download.
  if (info.state === 'syncing') return 'syncing';
  if (failedItems(info) > 0) return 'faileditems';
  if (info.waitingItems > 0) return 'device-waiting';
  if (info.state !== 'idle') return String(info.state);
  if (info.needTotalItems > 0) return 'outofsync';
  if (hasLocalChanges(folder, info))
    return folder.type === 'receiveonly'
      ? 'localadditions'
      : 'localunencrypted';
  if (folder.devices.length <= 1) return 'unshared';
  return 'idle';
}

export const folderStatePresentation = (status) =>
  folderStates[status] || folderStates.unknown;

/** The theme's yellow, as in every Syncshell program; .text-warning is another. */
export const roleClass = (role) =>
  role === 'warning' ? 'status-warning' : 'text-' + role;

export function folderStateDetails(folder, info) {
  return !!(
    info?.state &&
    !folder.paused &&
    (folderStatus(folder, info) !== 'idle' ||
      info.globalFiles !== info.localFiles ||
      info.globalDirectories !== info.localDirectories ||
      info.globalBytes !== info.localBytes)
  );
}

export function recoveryActions(folder, info) {
  if (folder.paused || info?.state !== 'idle') return [];
  if (folder.type === 'sendonly' && info.needTotalItems > 0)
    return ['override'];
  const alone = !info.needTotalItems && !info.errors;
  if (
    hasLocalChanges(folder, info) &&
    !(alone && folder.type === 'receiveencrypted')
  )
    return ['revert'];
  return [];
}

export function progressPercentage(current, total) {
  return current === total ? 99 : Math.floor((100 * current) / total);
}

export function syncPercentage(info) {
  if (!info || info.needTotalItems === 0) return 100;
  if (info.needBytes === 0 && info.needTotalItems > 0) return 95;
  return progressPercentage(info.inSyncBytes, info.globalBytes);
}

export function localStateTotal(models) {
  const total = { bytes: 0, directories: 0, files: 0 };
  for (const model of Object.values(models)) {
    total.bytes += model.localBytes;
    total.directories += model.localDirectories;
    total.files += model.localFiles;
  }
  return total;
}

/** Zero until each folder that is not paused is known: a part looks like all. */
export function localTotal(folders, models) {
  const running = folders.filter((folder) => !folder.paused);
  if (!running.every((folder) => models[folder.id])) return 0;
  return localStateTotal(running.map((folder) => models[folder.id])).bytes;
}

export const folderTypes = {
  sendreceive: 'Send & Receive',
  sendonly: 'Send Only',
  receiveonly: 'Receive Only',
  receiveencrypted: 'Receive Encrypted',
};

export const pullOrders = {
  random: 'Random',
  alphabetic: 'Alphabetic',
  smallestFirst: 'Smallest First',
  largestFirst: 'Largest First',
  oldestFirst: 'Oldest First',
  newestFirst: 'Newest First',
};

export const versioningTypes = {
  trashcan: 'Trash Can',
  simple: 'Simple',
  staggered: 'Staggered',
  external: 'External',
};

export function scanRemaining(progress) {
  if (!progress) return '';
  let seconds =
    Math.ceil((progress.total - progress.current) / progress.rate / 10) * 10;
  let days = 0;
  let hours = 0;
  const result = [];
  if (seconds >= 86400) {
    days = Math.floor(seconds / 86400);
    if (days > 31) return '> 1 month';
    result.push(days + 'd');
    seconds %= 86400;
  }
  if (seconds > 3600) {
    hours = Math.floor(seconds / 3600);
    result.push(hours + 'h');
    seconds %= 3600;
  }
  const date = new Date(new Date(1970, 0, 1).setSeconds(seconds));
  if (days === 0) result.push(date.getMinutes() + 'm');
  if (days === 0 && hours === 0) {
    result.push(String(date.getSeconds()).padStart(2, '0') + 's');
  }
  return result.join(' ');
}
