import { useEffect, useState } from 'preact/hooks';
import { timestamp, unitPrefixed } from '../../../client/format.mjs';
import { useLocale } from '../../core/locale/LocaleContext.jsx';
import { Icon } from '../../ui/Icon.jsx';
import { deviceName } from '../devices/device-status.mjs';
import { compareVersions, sayAll } from './file-states.mjs';
import { FileProgress } from './FileProgress.jsx';

// A version names its device by the first letters of the ID.
const nameOf = (devices, id) =>
  (id &&
    deviceName(devices.find((device) => device.deviceID.startsWith(id)))) ||
  id;

function Version({ title, where, file, devices }) {
  const { t } = useLocale();
  return (
    <div class={file ? 'file-version' : 'file-version missing'}>
      <div>
        <strong>{t(title)}</strong> <span class="text-muted">({t(where)})</span>
      </div>
      {file ? (
        <>
          <div>{unitPrefixed(file.size, true)}B</div>
          <div>{timestamp(file.modified)}</div>
          {file.modifiedBy && (
            <div>
              {t('Last changed by')}: {nameOf(devices, file.modifiedBy)}
            </div>
          )}
        </>
      ) : (
        <div>{t('Not there')}</div>
      )}
    </div>
  );
}

export function FileDetails({ source, view, path, entry, level }) {
  const { t } = useLocale();
  const [answer, setAnswer] = useState(null);
  const { folder, devices, revision, active } = view;
  useEffect(() => {
    if (!active) return;
    let current = true;
    source.info(folder, path).then(
      (value) => current && setAnswer({ value }),
      (error) => current && setAnswer({ error }),
    );
    return () => {
      current = false;
    };
  }, [source, folder, path, revision, active]);
  if (!answer)
    return (
      <div class="file-details" style={{ '--file-level': level }}>
        {t('Reading both versions')}
      </div>
    );
  if (answer.error)
    return (
      <div class="file-details" style={{ '--file-level': level }}>
        {answer.error.status === 404 ? (
          t(
            'Syncthing does not know this file yet. It appears after the next scan.',
          )
        ) : (
          <span class="text-danger">{answer.error.message}</span>
        )}
      </div>
    );
  const versions = compareVersions(answer.value);
  const progress = entry.sync === 'warning' && view.progress?.[path];
  const holders = (answer.value.availability || [])
    .map(({ id }) => nameOf(devices, id))
    .filter((name, index, all) => name && all.indexOf(name) === index);
  // Both versions are known here, which says more than the first line.
  const known = ['Out of Sync', 'Waiting for a Device'].includes(entry.state);
  const help = sayAll(t, (entry.help || []).slice(known ? 1 : 0));
  return (
    <div class="file-details" style={{ '--file-level': level }}>
      {entry.state && help && <p class="file-help">{help}</p>}
      {!['Ignored', 'Failed'].includes(entry.state) && (
        <p>{t(versions.text)}</p>
      )}
      <div class="file-comparison">
        <div class="file-versions">
          <Version
            title="Local"
            where="this device"
            file={versions.local}
            devices={devices}
          />
          <Icon
            name={versions.same ? 'equal' : 'not-equal'}
            class={versions.same ? 'text-success' : 'status-warning'}
            label={t(versions.same ? 'the same' : 'different')}
          />
          <Version
            title="Global"
            where="all devices"
            file={versions.global}
            devices={devices}
          />
        </div>
        {progress && <FileProgress progress={progress} />}
      </div>
      <p>
        <strong>{t('Can be fetched from')}</strong>:{' '}
        {holders.length
          ? holders.join(', ')
          : t('No connected device has this version.')}
      </p>
    </div>
  );
}
