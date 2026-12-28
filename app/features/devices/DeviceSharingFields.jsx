import { useLocale } from '../../core/locale/LocaleContext.jsx';
import { ShareGroups } from '../sharing/ShareGroups.jsx';
import { EncryptedShareField } from '../sharing/EncryptedShareField.jsx';

export function DeviceSharingFields({
  device,
  sharedAtFirst,
  folders,
  pendingFolders,
  completion,
  shares,
  onSelectAll,
  onChange,
}) {
  const { t } = useLocale();

  return (
    <>
      <p class="help-block">
        {t('Select the folders to share with this device.')}
      </p>
      <ShareGroups
        groups={[
          {
            label: 'Shared Folders',
            items: folders.filter(({ id }) => sharedAtFirst.has(id)),
          },
          {
            label: 'Unshared Folders',
            items: folders.filter(({ id }) => !sharedAtFirst.has(id)),
          },
        ]}
        onSelectAll={(selected, items) =>
          onSelectAll(
            selected,
            items.map(({ id }) => id),
          )
        }
      >
        {(folder) => (
          <EncryptedShareField
            key={folder.id}
            label={folder.label || folder.id}
            id={folder.id}
            isSelected={shares[folder.id].selected}
            password={shares[folder.id].password}
            isEncrypted={folder.type === 'receiveencrypted'}
            isPasswordRequired={
              device.untrusted ||
              pendingFolders[folder.id]?.offeredBy?.[device.deviceID]
                ?.remoteEncrypted
            }
            remoteState={
              completion[device.deviceID]?.folders?.[folder.id]?.remoteState
            }
            onSelected={(value) => onChange(folder.id, 'selected', value)}
            onPassword={(value) => onChange(folder.id, 'password', value)}
          />
        )}
      </ShareGroups>
    </>
  );
}
