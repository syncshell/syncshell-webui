import { useLocale } from '../core/locale/LocaleContext.jsx';
import { Dialog } from './Dialog.jsx';

export function DiscardQuestion({ onDiscard, onClose }) {
  const { t } = useLocale();
  return (
    <Dialog
      title="Discard Changes"
      onClose={onClose}
      footer={
        <>
          <button class="btn btn-warning" onClick={onDiscard}>
            {t('Discard Changes')}
          </button>
          <button class="btn btn-default" data-initial-focus onClick={onClose}>
            {t('Cancel')}
          </button>
        </>
      }
    >
      <p>{t('Discard unsaved changes?')}</p>
    </Dialog>
  );
}
