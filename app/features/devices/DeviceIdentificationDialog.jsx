import { Dialog } from '../../ui/Dialog.jsx';
import { useLocale } from '../../core/locale/LocaleContext.jsx';
import { deviceName } from './device-status.mjs';
import { DeviceCode, ShareDeviceIdentity } from './ShareDeviceIdentity.jsx';

export function DeviceIdentificationDialog({ api, device, onClose }) {
  const { t } = useLocale();
  return (
    <Dialog
      title={t('Device Identification') + ' - ' + deviceName(device)}
      large
      status="info"
      icon="qrcode"
      onClose={onClose}
    >
      <div class="text-center">
        <div class="well well-sm text-monospace">
          <strong class="select-all">{device.deviceID}</strong>
        </div>
        <DeviceCode id={device.deviceID} />
        <ShareDeviceIdentity device={device} api={api} />
      </div>
    </Dialog>
  );
}
