import { useLocale } from '../../core/locale/LocaleContext.jsx';
import { deviceName } from '../devices/device-status.mjs';
import { ShareGroups } from '../sharing/ShareGroups.jsx';
import { EncryptedShareField } from '../sharing/EncryptedShareField.jsx';

export function FolderSharingFields({
  folder,
  sharedAtFirst,
  devices,
  localDeviceID,
  pendingFolders,
  completion,
  passwords,
  onSelectAll,
  onSelected,
  onPassword,
}) {
  const { t } = useLocale();
  const others = devices.filter((device) => device.deviceID !== localDeviceID);

  return (
    <>
      <p class="help-block">
        {t('Select additional devices to share this folder with.')}
      </p>
      <ShareGroups
        groups={[
          {
            label: 'Currently Shared With Devices',
            items: others.filter(({ deviceID }) => sharedAtFirst.has(deviceID)),
          },
          {
            label: 'Unshared Devices',
            items: others.filter(
              ({ deviceID }) => !sharedAtFirst.has(deviceID),
            ),
          },
        ]}
        onSelectAll={(selected, items) =>
          onSelectAll(
            selected,
            items.map(({ deviceID }) => deviceID),
          )
        }
      >
        {(device) => {
          const member = folder.devices.find(
            (item) => item.deviceID === device.deviceID,
          );
          return (
            <EncryptedShareField
              key={device.deviceID}
              label={deviceName(device)}
              id={device.deviceID}
              isSelected={!!member}
              password={passwords[device.deviceID] || ''}
              isEncrypted={folder.type === 'receiveencrypted'}
              isPasswordRequired={
                device.untrusted ||
                pendingFolders[folder.id]?.offeredBy?.[device.deviceID]
                  ?.remoteEncrypted
              }
              remoteState={
                completion[device.deviceID]?.folders?.[folder.id]?.remoteState
              }
              onSelected={(value) => onSelected(device.deviceID, value)}
              onPassword={(value) => onPassword(device.deviceID, value)}
            />
          );
        }}
      </ShareGroups>
    </>
  );
}
