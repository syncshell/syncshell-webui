import { unitPrefixed } from '../../../client/format.mjs';
import { useLocale } from '../../core/locale/LocaleContext.jsx';
import { transferSegments } from './transferPresentation.mjs';
import './TransferProgress.css';

export const shownSegments = (progress) =>
  transferSegments.filter(({ key }) => progress[key] > 0);

export function TransferParts({ progress }) {
  return shownSegments(progress).map(({ key }) => (
    <div
      key={key}
      class={`transfer-part ${key}`}
      style={{ width: progress[key] + '%' }}
    />
  ));
}

export function TransferLegend() {
  const { t } = useLocale();
  return (
    <div class="transfer-legend">
      {transferSegments.map(({ key, label }) => (
        <span key={key}>
          <i class={`transfer-key ${key}`} /> {t(label)}
        </span>
      ))}
    </div>
  );
}

export function TransferProgress({ progress }) {
  const { t } = useLocale();
  return (
    <div
      role="progressbar"
      aria-label={t('Downloading')}
      aria-valuemin={0}
      aria-valuemax={progress.bytesTotal}
      aria-valuenow={progress.bytesDone}
    >
      <div class="transfer-amount">
        {unitPrefixed(progress.bytesDone, true)}B /{' '}
        {unitPrefixed(progress.bytesTotal, true)}B
      </div>
      <div class="transfer-bar">
        <TransferParts progress={progress} />
      </div>
    </div>
  );
}
