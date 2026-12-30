import { useRef } from 'preact/hooks';
import { unitPrefixed } from '../../../client/format.mjs';
import { useLocale } from '../../core/locale/LocaleContext.jsx';
import { useTooltip } from '../../ui/useTooltip.mjs';
import { transferSegments } from '../transfers/transferPresentation.mjs';

/** How much of the latest version is here, from the local to the global box. */
export function FileProgress({ progress }) {
  const { t } = useLocale();
  const bar = useRef();
  const tip = useRef();
  useTooltip(bar, tip);
  const parts = transferSegments.filter(({ key }) => progress[key] > 0);
  const done = Math.floor((100 * progress.bytesDone) / progress.bytesTotal);
  return (
    <>
      <div
        ref={bar}
        class="file-progress"
        role="progressbar"
        tabIndex="0"
        aria-label={t('Syncing')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={done}
      >
        {parts.map(({ key }) => (
          <div
            key={key}
            class={`file-progress-part ${key}`}
            style={{ width: progress[key] + '%' }}
          />
        ))}
      </div>
      <div
        ref={tip}
        popover="manual"
        role="tooltip"
        class="tooltip in tooltip-popover folder-count-tooltip file-progress-tooltip prefer-below"
      >
        <div class="tooltip-arrow" />
        <div class="tooltip-inner">
          {parts.map(({ key, label }) => (
            <div key={key}>
              <span>
                <i class={`file-progress-key ${key}`} /> {t(label)}
              </span>
              <span>{Math.round(progress[key])}%</span>
            </div>
          ))}
          <div>
            <span>{t('Syncing')}</span>
            <span>
              {unitPrefixed(progress.bytesDone, true)}B /{' '}
              {unitPrefixed(progress.bytesTotal, true)}B
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
