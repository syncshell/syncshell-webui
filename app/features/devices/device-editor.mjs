import {
  applyEdits,
  applyEntryEdits,
} from '../../core/config/configChanges.mjs';
import {
  cloneConfig,
  requireNumbers,
  setValue,
} from '../../core/config/configValues.mjs';

const field = (action, path, label, type = 'text', options, docs) => ({
  action,
  path,
  label,
  type,
  options,
  docs,
});

export function deviceEditorFields(tab) {
  if (tab === 'General') {
    return [
      field('set-device-id', 'deviceID', 'Device ID'),
      field('set-device-name', 'name', 'Device Name'),
      field('set-device-group', 'group', 'Device Group'),
    ];
  }
  return [
    field('set-device-addresses', 'addresses', 'Addresses', 'list'),
    field('set-device-compression', 'compression', 'Compression', 'select', [
      { value: 'metadata', label: 'Metadata Only' },
      { value: 'always', label: 'All Data' },
      { value: 'never', label: 'Off' },
    ]),
    field('set-device-introducer', 'introducer', 'Introducer', 'checkbox'),
    field(
      'set-device-auto-accept',
      'autoAcceptFolders',
      'Auto Accept',
      'checkbox',
    ),
    field('set-device-untrusted', 'untrusted', 'Untrusted', 'checkbox'),
    field(
      'set-device-receive-limit',
      'maxRecvKbps',
      'Incoming Rate Limit (KiB/s)',
      'number',
    ),
    field(
      'set-device-send-limit',
      'maxSendKbps',
      'Outgoing Rate Limit (KiB/s)',
      'number',
    ),
    field(
      'set-device-connection-count',
      'numConnections',
      'Number of Connections',
      'number',
      undefined,
      'advanced/device-numconnections',
    ),
  ];
}

export async function prepareDeviceEditorAction(api, request) {
  const defaults = await api.get('config/defaults/device');
  return {
    ...request,
    device: {
      ...defaults,
      deviceID: typeof request.device === 'string' ? request.device : '',
      name: request.pending?.name || '',
    },
  };
}

const deviceFieldPaths = {
  'set-device-id': 'deviceID',
  'set-device-name': 'name',
  'set-device-group': 'group',
  'set-device-addresses': 'addresses',
  'set-device-compression': 'compression',
  'set-device-introducer': 'introducer',
  'set-device-auto-accept': 'autoAcceptFolders',
  'set-device-untrusted': 'untrusted',
  'set-device-receive-limit': 'maxRecvKbps',
  'set-device-send-limit': 'maxSendKbps',
  'set-device-connection-count': 'numConnections',
};

export function reduceDeviceDraft(draft, action) {
  const path = deviceFieldPaths[action.type];
  if (!path) return draft;
  const next = setValue(draft, path, action.value);
  if (action.type === 'set-device-untrusted' && action.value) {
    next.introducer = false;
    next.autoAcceptFolders = false;
  }
  return next;
}

export function deviceEditorFieldState(field, draft, myID) {
  return {
    ...field,
    disabled:
      (['introducer', 'autoAcceptFolders'].includes(field.path) &&
        draft.untrusted) ||
      (field.path === 'addresses' && draft.deviceID === myID),
  };
}

/** Devices in this network that are not added yet. */
export function nearbyDevices(discovered, devices) {
  return Object.entries(discovered || {})
    .filter(([id]) => !devices.some((device) => device.deviceID === id))
    .map(([id, { addresses = [] }]) => ({ id, addresses }));
}

export function deviceShares(folders, deviceID) {
  return Object.fromEntries(
    folders.map((folder) => {
      const member = folder.devices.find(
        (device) => device.deviceID === deviceID,
      );
      return [
        folder.id,
        { selected: !!member, password: member?.encryptionPassword || '' },
      ];
    }),
  );
}

function applyShare(folder, deviceID, { selected, password }) {
  const member = folder.devices.find((item) => item.deviceID === deviceID);
  if (!selected)
    folder.devices = folder.devices.filter((item) => item !== member);
  else if (member) member.encryptionPassword = (password || '').trim();
  else
    folder.devices.push({
      deviceID,
      encryptionPassword: (password || '').trim(),
    });
}

export async function saveDeviceEditor({
  session,
  api,
  state,
  original,
  draft,
  isNew,
  shares,
  defaults = false,
}) {
  requireNumbers(
    draft,
    deviceEditorFields('Advanced').map((item) => ({ ...item, min: 0 })),
  );
  const value = cloneConfig(draft);
  if (defaults) {
    return session.changeConfig((config) => {
      config.defaults.device = applyEdits(
        config.defaults.device,
        original,
        value,
      );
    });
  }

  const checked = await api.get('svc/deviceid', {
    query: { id: value.deviceID },
  });
  if (checked.error) throw new Error(checked.error);
  value.deviceID = checked.id || value.deviceID;
  if (
    state.config.folders.some(
      (folder) =>
        folder.type !== 'receiveencrypted' &&
        (value.untrusted ||
          state.pendingFolders?.[folder.id]?.offeredBy?.[value.deviceID]
            ?.remoteEncrypted) &&
        shares[folder.id]?.selected &&
        !shares[folder.id]?.password,
    )
  ) {
    throw new Error('Encryption Password is required for an untrusted device.');
  }
  if (
    isNew &&
    state.config.devices.some((item) => item.deviceID === value.deviceID)
  ) {
    throw new Error('A device with that ID is already added.');
  }

  const before = deviceShares(state.config.folders, value.deviceID);
  return session.changeConfig((config) => {
    if (
      isNew &&
      config.devices.some((item) => item.deviceID === value.deviceID)
    )
      throw new Error('A device with that ID is already added.');
    config.devices = applyEntryEdits(
      config.devices,
      isNew ? undefined : original,
      value,
    );
    for (const folder of config.folders) {
      const share = shares[folder.id];
      if (
        share &&
        (share.selected !== before[folder.id]?.selected ||
          (share.selected && share.password !== before[folder.id].password))
      )
        applyShare(folder, value.deviceID, share);
    }
  });
}
