import {
  useId,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Info,
  type LucideIcon,
} from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  variant = 'primary',
  size = 'md',
  block = false,
  loading = false,
  icon: Icon,
  children,
  disabled,
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  block?: boolean;
  loading?: boolean;
  icon?: LucideIcon;
}) {
  const classes = [
    'tc-button',
    `tc-button--${variant}`,
    size === 'sm' ? 'tc-button--sm' : '',
    block ? 'tc-button--block' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <button
      {...rest}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? (
        <span className="tc-spinner" aria-hidden="true" />
      ) : Icon ? (
        <Icon size={18} aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}

/** Icon-only button; the label is required and becomes the accessible name. */
export function IconButton({
  label,
  icon: Icon,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: LucideIcon }) {
  return (
    <button type="button" {...rest} className="tc-icon-button" aria-label={label} title={label}>
      <Icon size={20} aria-hidden="true" />
    </button>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: ReactNode;
  error?: string;
  /** Rendered inside the input on the right (e.g. a show-password button). */
  action?: ReactNode;
  variant?: 'default' | 'code';
};

export function TextField({
  label,
  hint,
  error,
  action,
  variant = 'default',
  className,
  ...rest
}: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const inputClass = [
    'tc-input',
    action ? 'tc-input--with-action' : '',
    variant === 'code' ? 'tc-input--code' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="tc-field">
      <label className="tc-field__label" htmlFor={id}>
        {label}
      </label>
      <div className="tc-input-wrap">
        <input
          {...rest}
          id={id}
          className={inputClass}
          aria-invalid={error ? true : undefined}
          aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        />
        {action ? <span className="tc-input-action">{action}</span> : null}
      </div>
      {hint ? (
        <span id={hintId} className="tc-field__hint">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span id={errorId} className="tc-field__error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          {error}
        </span>
      ) : null}
    </div>
  );
}

/** Password input with an explicit show/hide control. Paste is always allowed. */
export function PasswordField({
  showLabel,
  hideLabel,
  ...rest
}: Omit<FieldProps, 'type' | 'action'> & { showLabel: string; hideLabel: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...rest}
      type={visible ? 'text' : 'password'}
      spellCheck={false}
      autoCapitalize="none"
      action={
        <IconButton
          label={visible ? hideLabel : showLabel}
          icon={visible ? EyeOff : Eye}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        />
      }
    />
  );
}

/** Live checklist of password requirements (indicative only; the server decides). */
export function Requirements({ items }: { items: { label: string; met: boolean }[] }) {
  return (
    <ul className="tc-requirements">
      {items.map((item) => (
        <li key={item.label} data-met={item.met}>
          {item.met ? <CheckCircle2 size={16} aria-hidden="true" /> : <Circle size={16} aria-hidden="true" />}
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  );
}

export function Checkbox({
  label,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: ReactNode }) {
  return (
    <label className="tc-checkbox">
      <input type="checkbox" {...rest} />
      <span>{label}</span>
    </label>
  );
}

export function Card({
  title,
  subtitle,
  icon: Icon,
  actions,
  children,
  className,
  headingLevel = 2,
}: {
  title?: string;
  subtitle?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section className={['tc-card', className ?? ''].filter(Boolean).join(' ')}>
      {title && (Icon || subtitle || actions) ? (
        <div className="tc-card__header">
          {Icon ? (
            <span className="tc-card__icon" aria-hidden="true">
              <Icon size={20} />
            </span>
          ) : null}
          <div className="tc-card__heading">
            <Heading className="tc-card__title tc-card__title--inline">{title}</Heading>
            {subtitle ? <p className="tc-card__subtitle">{subtitle}</p> : null}
          </div>
          {actions}
        </div>
      ) : title ? (
        <Heading className="tc-card__title">{title}</Heading>
      ) : null}
      {children}
    </section>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
}) {
  return (
    <header className="tc-page-header">
      {eyebrow ? <span className="tc-page-header__eyebrow">{eyebrow}</span> : null}
      <h1>{title}</h1>
      {description ? <p className="tc-page-header__description">{description}</p> : null}
    </header>
  );
}

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';
const TONE_ICON: Record<StatusTone, LucideIcon> = {
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
  info: Info,
  neutral: Circle,
};

/** Status is conveyed by text and an icon, never by color alone (RD-D09). */
export function StatusBadge({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  const Icon = TONE_ICON[tone];
  return (
    <span className={`tc-status tc-status--${tone}`}>
      <Icon size={14} aria-hidden="true" />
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

/** Decorative placeholder while content loads; pair with a live status message. */
export function Skeleton({
  width = '100%',
  height = 16,
  round = false,
}: {
  width?: number | string;
  height?: number;
  round?: boolean;
}) {
  return (
    <span
      className="tc-skeleton"
      aria-hidden="true"
      style={{ width, height, borderRadius: round ? '50%' : undefined }}
    />
  );
}

type AlertTone = 'danger' | 'warning' | 'info' | 'success';
const ALERT_ICON: Record<AlertTone, LucideIcon> = {
  danger: AlertCircle,
  warning: AlertTriangle,
  info: Info,
  success: CheckCircle2,
};

/** Inline alert. Errors and warnings are announced (role=alert); info and success politely. */
export function Alert({
  tone = 'danger',
  title,
  children,
  reference,
  action,
}: {
  tone?: AlertTone;
  title: string;
  children?: ReactNode;
  reference?: string;
  action?: ReactNode;
}) {
  const Icon = ALERT_ICON[tone];
  const urgent = tone === 'danger' || tone === 'warning';
  return (
    <div
      className={`tc-alert tc-alert--${tone}`}
      role={urgent ? 'alert' : 'status'}
      aria-live={urgent ? undefined : 'polite'}
    >
      <Icon className="tc-alert__icon" size={20} aria-hidden="true" />
      <div className="tc-alert__body">
        <p className="tc-alert__title">{title}</p>
        {children}
        {reference ? <p className="tc-alert__reference">{reference}</p> : null}
        {action ? <div>{action}</div> : null}
      </div>
    </div>
  );
}

/** Error alert (kept for existing callers). */
export function ErrorMessage(props: {
  title: string;
  children?: ReactNode;
  reference?: string;
  action?: ReactNode;
}) {
  return <Alert tone="danger" {...props} />;
}

export function EmptyState({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  children?: ReactNode;
}) {
  return (
    <div className="tc-empty">
      {Icon ? (
        <span className="tc-empty__icon" aria-hidden="true">
          <Icon size={26} />
        </span>
      ) : null}
      <h2 className="tc-empty__title">{title}</h2>
      {children}
    </div>
  );
}

/** Initials avatar (no remote images; profile photos are not loaded). */
export function Avatar({ name, size = 40 }: { name: string | null | undefined; size?: number }) {
  const initials =
    (name ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0]?.toUpperCase() ?? '')
      .join('') || '?';
  return (
    <span
      className="tc-avatar"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initials}
    </span>
  );
}

/**
 * Provisional TeleCart brand mark: a shopping bag with a forward arrow (local SVG). It is
 * deliberately not derived from Telegram's logo and implies no affiliation.
 */
export function BrandMark({ size = 32, title }: { size?: number; title?: string }) {
  const gradientId = useId();
  return (
    <svg
      className="tc-brand__mark"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1E5AA8" />
          <stop offset="1" stopColor="#229ED9" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${gradientId})`} />
      <path
        d="M10.5 12.5h11l-1 10a1.5 1.5 0 0 1-1.5 1.35h-6a1.5 1.5 0 0 1-1.5-1.35l-1-10Z"
        fill="#fff"
        opacity="0.95"
      />
      <path
        d="M13 12.5v-1.25a3 3 0 0 1 6 0v1.25"
        fill="none"
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="m14.6 16.6 2.6 1.6-2.6 1.6"
        fill="none"
        stroke="#1E5AA8"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Brand({ suffix, size = 32 }: { suffix?: string; size?: number }) {
  return (
    <span className="tc-brand">
      <BrandMark size={size} />
      <span className="tc-brand__name">
        TeleCart{suffix ? <span className="tc-brand__suffix"> {suffix}</span> : null}
      </span>
    </span>
  );
}

/**
 * Authentication layout: branded panel on large screens, single column on mobile.
 * `panel` is the large-screen brand content; `top` holds the language selector.
 */
export function AuthLayout({
  brand,
  panel,
  top,
  children,
  tone = 'brand',
}: {
  brand: ReactNode;
  panel: ReactNode;
  top?: ReactNode;
  children: ReactNode;
  tone?: 'brand' | 'secure';
}) {
  return (
    <div
      className="tc-auth"
      style={
        tone === 'secure'
          ? ({
              '--tc-auth-panel-bg': 'linear-gradient(160deg, #0f172a 0%, #13233f 60%, #1e3a66 100%)',
            } as CSSProperties)
          : undefined
      }
    >
      <aside className="tc-auth__panel">
        {brand}
        <div>{panel}</div>
        <svg className="tc-auth__panel-art" width="360" height="360" viewBox="0 0 32 32" aria-hidden="true">
          <path d="M10.5 12.5h11l-1 10a1.5 1.5 0 0 1-1.5 1.35h-6a1.5 1.5 0 0 1-1.5-1.35l-1-10Z" fill="#fff" />
          <path d="M13 12.5v-1.25a3 3 0 0 1 6 0v1.25" fill="none" stroke="#fff" strokeWidth="1.2" />
        </svg>
      </aside>
      <div className="tc-auth__main">
        <div className="tc-auth__top">
          <span className="tc-auth__mobile-brand">{brand}</span>
          {top}
        </div>
        <main className="tc-auth__content" id="main">
          {children}
        </main>
      </div>
    </div>
  );
}
