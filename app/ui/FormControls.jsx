import { useState } from 'preact/hooks';
import { useLocale } from '../core/locale/LocaleContext.jsx';
import { typedText } from './formValues.mjs';

function useTypedText(type, value, onInput) {
  const [typed, setTyped] = useState('');
  return {
    value: typedText(type, typed, value),
    onInput(event) {
      setTyped(event.currentTarget.value);
      onInput(event);
    },
  };
}

export function CheckboxFormControl({
  id,
  label,
  checked,
  describedBy,
  disabled,
  onChange,
}) {
  const { t } = useLocale();
  return (
    <label for={id}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        aria-describedby={describedBy}
        disabled={disabled}
        onChange={onChange}
      />{' '}
      {t(label)}
    </label>
  );
}

export function SelectFormControl({
  id,
  label,
  value,
  options,
  describedBy,
  disabled,
  labelSuffix,
  onChange,
}) {
  const { t } = useLocale();
  return (
    <>
      <label for={id}>{t(label)}</label>
      {labelSuffix}
      <select
        id={id}
        class="form-control"
        value={value}
        aria-describedby={describedBy}
        disabled={disabled}
        onChange={onChange}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {t(option.label)}
          </option>
        ))}
      </select>
    </>
  );
}

export function MultilineFormControl({
  id,
  label,
  value,
  describedBy,
  labelSuffix,
  onInput,
}) {
  const { t } = useLocale();
  return (
    <>
      <label for={id}>{t(label)}</label>
      {labelSuffix}
      <textarea
        id={id}
        class="form-control"
        rows="6"
        value={value}
        aria-describedby={describedBy}
        onInput={onInput}
      />
    </>
  );
}

export function NumberFormControl({
  id,
  label,
  value,
  min,
  max,
  required,
  describedBy,
  disabled,
  labelSuffix,
  step = 'any',
  onInput,
}) {
  const { t } = useLocale();
  const typed = useTypedText('number', value, onInput);
  return (
    <>
      <label for={id}>{t(label)}</label>
      {labelSuffix}
      <input
        id={id}
        class="form-control"
        type="number"
        step={step}
        min={min}
        max={max}
        required={required}
        value={typed.value}
        aria-describedby={describedBy}
        disabled={disabled}
        onInput={typed.onInput}
      />
    </>
  );
}

export function TextFormControl({
  id,
  label,
  type = 'text',
  value,
  required,
  describedBy,
  disabled,
  labelSuffix,
  list,
  readOnly,
  onInput,
}) {
  const { t } = useLocale();
  const typed = useTypedText(type, value, onInput);
  return (
    <>
      <label for={id}>{t(label)}</label>
      {labelSuffix}
      <input
        id={id}
        class="form-control"
        type={type === 'list' ? 'text' : type}
        required={required}
        value={typed.value}
        aria-describedby={describedBy}
        disabled={disabled}
        list={list}
        readOnly={readOnly}
        onInput={typed.onInput}
      />
    </>
  );
}
