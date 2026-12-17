import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary';

export function Button({
  variant = 'primary',
  loading = false,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; loading?: boolean }) {
  return (
    <button
      {...rest}
      type={type}
      className={`tc-button tc-button--${variant}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? <span className="tc-spinner" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

export function TextField({
  label,
  hint,
  error,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="tc-field">
      <label className="tc-field__label" htmlFor={id}>
        {label}
      </label>
      <input
        {...rest}
        id={id}
        className="tc-input"
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
      />
      {hint ? (
        <span id={hintId} className="tc-field__hint">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span id={errorId} className="tc-field__error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="tc-card">
      {title ? <h2 className="tc-card__title">{title}</h2> : null}
      {children}
    </section>
  );
}

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';
const TONE_ICON: Record<StatusTone, string> = {
  success: '✓',
  warning: '!',
  danger: '✕',
  info: 'i',
  neutral: '•',
};

/** Status is conveyed by text and an icon, never by color alone (RD-D09). */
export function StatusBadge({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  return (
    <span className={`tc-status tc-status--${tone}`}>
      <span aria-hidden="true">{TONE_ICON[tone]}</span>
      {children}
    </span>
  );
}

export function LoadingIndicator({ label }: { label: string }) {
  return (
    <div className="tc-loading" role="status" aria-live="polite">
      <span className="tc-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorMessage({
  title,
  children,
  reference,
  action,
}: {
  title: string;
  children?: ReactNode;
  reference?: string;
  action?: ReactNode;
}) {
  return (
    <div className="tc-alert" role="alert">
      <p className="tc-alert__title">{title}</p>
      {children}
      {reference ? <p className="tc-alert__reference">{reference}</p> : null}
      {action}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="tc-empty">
      <h2 className="tc-empty__title">{title}</h2>
      {children}
    </div>
  );
}
