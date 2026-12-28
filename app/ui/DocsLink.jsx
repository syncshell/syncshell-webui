import { useLocale } from '../core/locale/LocaleContext.jsx';
import { Icon } from './Icon.jsx';

/** Leads to a page of Syncthing's documentation. */
export function DocsLink({ page, about }) {
  const { t } = useLocale();
  return (
    <a
      class="docs-link"
      href={'https://docs.syncthing.net/' + page}
      target="_blank"
      rel="noreferrer"
      aria-label={about ? `${t('Help')}: ${t(about)}` : undefined}
    >
      <Icon name="book" /> {t('Help')}
    </a>
  );
}
