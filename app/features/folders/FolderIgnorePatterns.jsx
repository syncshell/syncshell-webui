import { useLocale } from '../../core/locale/LocaleContext.jsx';

const guide = [
  [
    '(?d)',
    'Prefix indicating that the file can be deleted if preventing directory removal',
  ],
  [
    '(?i)',
    'Prefix indicating that the pattern should be matched without case sensitivity',
  ],
  ['!', 'Inversion of the given condition (i.e. do not exclude)'],
  ['*', 'Single level wildcard (matches within a directory only)'],
  ['**', 'Multi level wildcard (matches multiple directory levels)'],
  ['//', 'Comment, when used at the start of a line'],
];

export function FolderIgnorePatterns({
  folder,
  file,
  isNew,
  savingAddedIgnores,
  addedIgnoresReady,
  busy,
  addIgnores,
  ignores,
  loadedIgnores,
  onRetry,
  onToggleAdd,
  onInput,
}) {
  const { t } = useLocale();

  return (
    <>
      <p class="help-block">
        {t('Enter ignore patterns, one per line.')}{' '}
        <a
          href="https://docs.syncthing.net/users/ignoring.html"
          target="_blank"
          rel="noreferrer"
        >
          {t('full documentation')}
        </a>
      </p>
      {savingAddedIgnores && (
        <>
          <p>
            {t('Set Ignores on Added Folder')} · {folder.label || folder.id}
          </p>
          {!addedIgnoresReady && (
            <button
              type="button"
              class="btn btn-default"
              disabled={busy}
              onClick={onRetry}
            >
              {t('Retry')}
            </button>
          )}
        </>
      )}
      {isNew && !savingAddedIgnores ? (
        <>
          <label>
            <input
              type="checkbox"
              checked={addIgnores}
              onChange={(event) => onToggleAdd(event.currentTarget.checked)}
            />{' '}
            {t('Add Ignore Patterns')}
          </label>
          <p>
            {t('Patterns are applied before the folder starts synchronizing.')}
          </p>
        </>
      ) : (
        <>
          <textarea
            class="form-control"
            rows="12"
            aria-label={t('Ignore Patterns')}
            value={ignores}
            disabled={folder.type === 'receiveencrypted' || !loadedIgnores}
            onInput={(event) => onInput(event.currentTarget.value)}
          />
          {file && (
            <p class="help-block">{t('Editing {%path%}.', { path: file })}</p>
          )}
          <p class="pattern-guide-title">
            <strong>{t('Quick guide to supported patterns')}</strong>
          </p>
          <dl class="pattern-guide">
            {guide.map(([sign, meaning]) => (
              <div key={sign}>
                <dt>
                  <code>{sign}</code>
                </dt>
                <dd>{t(meaning)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </>
  );
}
