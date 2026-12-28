import { useLocale } from '../../core/locale/LocaleContext.jsx';

/** Lists what was shared at first apart from the rest, each with its own buttons. */
export function ShareGroups({ groups, onSelectAll, children }) {
  const { t } = useLocale();
  return groups
    .filter(({ items }) => items.length)
    .map(({ label, items }) => (
      <fieldset key={label}>
        <legend class="share-group">
          {t(label)}
          {[true, false].map((select) => (
            <button
              key={String(select)}
              type="button"
              class="btn btn-link btn-sm"
              onClick={() => onSelectAll(select, items)}
            >
              {t(select ? 'Select All' : 'Deselect All')}
            </button>
          ))}
        </legend>
        {items.map(children)}
      </fieldset>
    ));
}
