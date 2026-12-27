import { getValue } from '../core/config/configValues.mjs';

export function inputValue(draft, field) {
  const value = getValue(draft, field.path);
  return field.type === 'list' ? (value || []).join(', ') : (value ?? '');
}
const listItems = (text) => text.split(/[,\s]+/).filter(Boolean);

export function changedValue(field, input) {
  if (field.type === 'checkbox') return input.checked;
  if (field.type === 'number')
    return input.value === '' ? '' : Number(input.value);
  if (field.type === 'list') return listItems(input.value);
  return input.value;
}

/**
 * What a field shows while someone types. "1.0" on the way to "1.05" and the
 * comma after a first address mean the current value and must stay.
 */
export function typedText(type, typed, value) {
  if (!typed) return value;
  const meaning =
    type === 'list'
      ? listItems(typed).join(', ')
      : type === 'number'
        ? Number(typed)
        : typed;
  return meaning === value ? typed : value;
}
