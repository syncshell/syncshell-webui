import { useState } from 'preact/hooks';
import { useLocale } from '../../core/locale/LocaleContext.jsx';

const MIB = 1024 * 1024;
const maxSize = {
  key: 'maxSize',
  label: 'Maximum total size',
  unit: 'MiB',
  minimum: 0,
  factor: MIB,
  step: 'any',
  help: 'Maximum total size of versioned files. Zero means unlimited. The oldest files are removed during cleanup to stay within this limit.',
};

// Older ones take the limit and do nothing with it.
const knowsMaxSize = (version) => {
  const [, major, minor] = /^v(\d+)\.(\d+)/.exec(version || '') || [];
  return Number(major) > 2 || (Number(major) === 2 && Number(minor) >= 2);
};

const versioningFields = {
  simple: [
    { key: 'keep', label: 'Keep Versions', minimum: 1 },
    { key: 'cleanoutDays', label: 'Clean out after', unit: 'days', minimum: 0 },
    maxSize,
  ],
  trashcan: [
    { key: 'cleanoutDays', label: 'Clean out after', unit: 'days', minimum: 0 },
    maxSize,
  ],
  staggered: [
    {
      key: 'maxAge',
      label: 'Maximum Age',
      unit: 'days',
      minimum: 0,
      factor: 86400,
    },
  ],
  external: [
    { key: 'command', label: 'External Versioning Command', type: 'text' },
  ],
};

function VersioningField({ field, value, onInput }) {
  const { t } = useLocale();
  const { factor } = field;
  // What is typed stays as it is, also while it is no number yet.
  const [typed, setTyped] = useState(() =>
    factor ? String(Number(value || 0) / factor) : (value ?? ''),
  );
  return (
    <div class="form-group">
      <label for={'version-' + field.key}>
        {t(field.label)}
        {field.unit ? ` (${t(field.unit)})` : ''}
      </label>
      <input
        id={'version-' + field.key}
        class="form-control"
        type={field.type || 'number'}
        min={field.minimum}
        step={field.step}
        required
        value={typed}
        onInput={(event) => {
          const text = event.currentTarget.value;
          setTyped(text);
          onInput(
            factor && text !== ''
              ? String(Math.round(Number(text) * factor))
              : text,
          );
        }}
      />
      {field.help && <p class="help-block">{t(field.help)}</p>}
    </div>
  );
}

export function FolderVersioningFields({ draft, dispatch, version }) {
  if (!draft.versioning.type) return null;

  const fields = (
    versioningFields[draft.versioning.type] || versioningFields.external
  ).filter((field) => field !== maxSize || knowsMaxSize(version));

  return fields.map((field) => (
    <VersioningField
      key={field.key}
      field={field}
      value={draft.versioning.params?.[field.key]}
      onInput={(value) =>
        dispatch({
          type: 'set-folder-versioning-parameter',
          key: field.key,
          value,
        })
      }
    />
  ));
}
