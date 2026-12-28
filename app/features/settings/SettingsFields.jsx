import { getValue } from '../../core/config/configValues.mjs';
import { inputValue, changedValue } from '../../ui/formValues.mjs';
import { DocsLink } from '../../ui/DocsLink.jsx';
import {
  CheckboxFormControl,
  MultilineFormControl,
  NumberFormControl,
  SelectFormControl,
  TextFormControl,
} from '../../ui/FormControls.jsx';

function FormControl({ describedBy, draft, field, onChange }) {
  const id = 'config-' + field.path;
  const labelSuffix = field.docs && (
    <DocsLink page={field.docs} about={field.label} />
  );
  switch (field.type) {
    case 'checkbox':
      return (
        <>
          <CheckboxFormControl
            id={id}
            label={field.label}
            checked={!!getValue(draft, field.path)}
            describedBy={describedBy}
            onChange={(event) =>
              onChange(field.path, event.currentTarget.checked)
            }
          />
          {labelSuffix}
        </>
      );
    case 'select':
      return (
        <SelectFormControl
          id={id}
          label={field.label}
          value={inputValue(draft, field)}
          options={field.options}
          labelSuffix={labelSuffix}
          describedBy={describedBy}
          onChange={(event) => onChange(field.path, event.currentTarget.value)}
        />
      );
    case 'lines':
      return (
        <MultilineFormControl
          id={id}
          label={field.label}
          value={(getValue(draft, field.path) || []).join('\n')}
          labelSuffix={labelSuffix}
          describedBy={describedBy}
          onInput={(event) =>
            onChange(field.path, event.currentTarget.value.split('\n'))
          }
        />
      );
    case 'number':
      return (
        <NumberFormControl
          id={id}
          label={field.label}
          min={field.min}
          labelSuffix={labelSuffix}
          required={field.required}
          describedBy={describedBy}
          value={inputValue(draft, field)}
          onInput={(event) =>
            onChange(field.path, changedValue(field, event.currentTarget))
          }
        />
      );
    default:
      return (
        <TextFormControl
          id={id}
          label={field.label}
          type={field.type}
          disabled={field.disabled}
          labelSuffix={labelSuffix}
          required={field.required}
          describedBy={describedBy}
          value={inputValue(draft, field)}
          onInput={(event) =>
            onChange(field.path, changedValue(field, event.currentTarget))
          }
        />
      );
  }
}

export function SettingsFields({ describedBy, draft, fields, onChange }) {
  return fields.map((field) => (
    <div class="form-group" key={field.path}>
      <FormControl
        describedBy={describedBy}
        draft={draft}
        field={field}
        onChange={onChange}
      />
    </div>
  ));
}
