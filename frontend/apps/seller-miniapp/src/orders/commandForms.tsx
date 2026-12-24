import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Alert, Button, TextArea, TextField } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { Currency } from './money';
import { NOTE_MAX } from './commandLogic';

/** One live region per form; focus moves to a new error so keyboard and screen reader users hear it. */
export function FormError({ error, children }: { error: string | null; children?: ReactNode }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) ref.current?.focus();
  }, [error]);
  return (
    <div ref={ref} tabIndex={-1} className="mini-focus-target" aria-live="polite">
      {error ? (
        <Alert tone="danger" title={t('orders016b.problemTitle')}>
          <p>{error}</p>
          {children}
        </Alert>
      ) : null}
    </div>
  );
}

/** A task form inside an order card: heading, intro, fields and submit/cancel. */
export function ActionForm({
  title,
  intro,
  busy,
  error,
  errorExtra,
  submitLabel,
  submitVariant = 'primary',
  onSubmit,
  onCancel,
  testId,
  children,
}: {
  title: string;
  intro?: ReactNode;
  busy: boolean;
  error: string | null;
  errorExtra?: ReactNode;
  submitLabel: string;
  submitVariant?: 'primary' | 'danger';
  onSubmit: () => void;
  onCancel: () => void;
  testId?: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <form
      className="mini-form mini-command"
      aria-labelledby={`${id}-title`}
      data-testid={testId}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) onSubmit();
      }}
    >
      <h3 id={`${id}-title`} ref={heading} tabIndex={-1} className="mini-subtitle mini-focus-target">
        {title}
      </h3>
      {intro ? <div className="mini-muted mini-command__intro">{intro}</div> : null}
      <FormError error={error}>{errorExtra}</FormError>
      {children}
      <div className="mini-actions mini-actions--stack">
        <Button type="submit" block loading={busy} variant={submitVariant}>
          {submitLabel}
        </Button>
        <Button variant="ghost" block disabled={busy} onClick={onCancel}>
          {t('orders016c.actions.cancel')}
        </Button>
      </div>
    </form>
  );
}

export function NoteField({
  label,
  value,
  onChange,
  required,
  error,
  hint,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string;
  hint?: string;
}) {
  const { t } = useTranslation();
  return (
    <TextArea
      label={label ?? t('orders016c.note.label')}
      hint={hint ?? t('orders016c.note.hint')}
      optionalLabel={required ? undefined : t('orders016c.actions.optional')}
      error={error}
      required={required}
      maxLength={NOTE_MAX}
      rows={3}
      value={value}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  );
}

export function AmountField({
  label,
  currency,
  value,
  onChange,
  error,
}: {
  label: string;
  currency: Currency;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const { t } = useTranslation();
  return (
    <TextField
      label={label}
      hint={t(`orders016c.amountHint_${currency}`)}
      error={error}
      inputMode={currency === 'KHR' ? 'numeric' : 'decimal'}
      autoComplete="off"
      required
      value={value}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  );
}

/** Radio choices with a legend and one error, like the PROMPT-016B rejection reasons. */
export function Choice<V extends string>({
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
    <fieldset className="mini-choice" aria-describedby={error ? `${group}-error` : undefined}>
      <legend className="tc-field__label">{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className="tc-checkbox mini-option">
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
