import { useId } from 'react';
import { useTranslation } from '@telecart/i18n';
import { Alert, TextArea } from '@telecart/ui';

/** PROMPT-017 customer after-sales form parts, shared by returns, claims and exchange proposals. */
export const NOTE_MAX = 500;

export function Problem({ text }: { text: string | null }) {
  return <div aria-live="polite">{text ? <Alert tone="danger" title={text} /> : null}</div>;
}

export function Radios<V extends string>({
  legend,
  options,
  value,
  onChange,
  error,
}: {
  legend: string;
  options: ReadonlyArray<{ value: V; label: string }>;
  value: V | null;
  onChange: (value: V) => void;
  error?: string;
}) {
  const group = useId();
  return (
    <fieldset className="mini-choices" aria-describedby={error ? `${group}-error` : undefined}>
      <legend className="tc-field__label">{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className="mini-choice">
          <input
            type="radio"
            name={group}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          <strong>{o.label}</strong>
        </label>
      ))}
      {error ? (
        <p id={`${group}-error`} className="tc-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

export function Note({
  label,
  value,
  onChange,
  required,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string;
}) {
  const { t } = useTranslation();
  return (
    <TextArea
      label={label}
      hint={t('order017.noteHint')}
      optionalLabel={required ? undefined : t('order016.field.optional')}
      required={required}
      error={error}
      maxLength={NOTE_MAX}
      rows={3}
      value={value}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  );
}
