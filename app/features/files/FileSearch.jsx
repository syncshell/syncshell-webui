import { useEffect, useState } from 'preact/hooks';
import { useLocale } from '../../core/locale/LocaleContext.jsx';
import { createFileSearch, LARGE_FOLDER } from './fileSearch.mjs';

const nameOf = (folder) => folder.label || folder.id;

/** Reads names only once somebody searches, and a moment after the last key. */
export function useFileSearch(api, views, text) {
  const [search] = useState(() => createFileSearch(api));
  const [result, setResult] = useState(null);
  const [withLarge, setWithLarge] = useState(false);
  const query = text.trim();
  const running = views.filter(({ folder }) => !folder.paused);
  const large = withLarge
    ? []
    : running.filter(({ info }) => info?.globalFiles > LARGE_FOLDER);
  const searched = running.filter((view) => !large.includes(view));
  const key = JSON.stringify(searched.map(({ revision }) => revision));
  useEffect(() => {
    if (query.length < 2) {
      setResult(null);
      return;
    }
    let current = true;
    const timer = setTimeout(
      () =>
        search(searched, query).then(
          (found) => current && setResult({ ...found, query }),
        ),
      300,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // The views change with every event; the key only with their files.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, query, key]);
  return {
    active: query.length >= 2,
    waiting: result?.query !== query,
    result,
    large: large.map(({ folder }) => nameOf(folder)),
    includeLarge: () => setWithLarge(true),
  };
}

export function SearchNotes({ search }) {
  const { t } = useLocale();
  const { waiting, result, large, includeLarge } = search;
  return (
    <div class="file-note" role="status">
      {waiting &&
        t(
          'Searching. The first time, all names are read, which can take a while.',
        )}
      {!waiting && !result.hits.length && t('No file has a name like this.')}
      {!waiting &&
        result.more > 0 &&
        t('{%count%} more are not shown.', {
          count: result.more.toLocaleString(),
        })}
      {!waiting &&
        result.failed.map((text) => (
          <p key={text} class="text-danger">
            {text}
          </p>
        ))}
      {large.length > 0 && (
        <p>
          {t('Not searched, because they are very large: {%folders%}.', {
            folders: large.join(', '),
          })}{' '}
          <button class="btn btn-link btn-sm" onClick={includeLarge}>
            {t('Search them, too')}
          </button>
        </p>
      )}
    </div>
  );
}
