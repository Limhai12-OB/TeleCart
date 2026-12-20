import {
  useId,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Copy,
  Eye,
  EyeOff,
  Info,
  Upload,
  type LucideIcon,
} from 'lucide-react';

/**
 * A disabled field ignores every change, also one that a script writes into it: the value on screen
 * stays the value that is being sent or confirmed.
 */
const whileEnabled = <T,>(disabled: boolean | undefined, onChange: T) => (disabled ? undefined : onChange);

/** `danger` opens a risky step (outline); `destructive` is the final confirmation (filled, RD-L05). */
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'destructive';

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
  /** Decorative icon inside the input on the left (e.g. search). */
  leadingIcon?: LucideIcon;
  /** Shows "(optional)" after the label; required fields show a marker when `required` is set. */
  optionalLabel?: string;
};

/** Label with the required marker or optional note (PROMPT-008.1 E2). */
function FieldLabel({
  htmlFor,
  label,
  required,
  optionalLabel,
}: {
  htmlFor: string;
  label: string;
  required?: boolean;
  optionalLabel?: string;
}) {
  // The required marker is drawn by CSS (excluded from the accessible name); `required` on the
  // control is what assistive technology announces.
  return (
    <label className="tc-field__label" htmlFor={htmlFor} data-required={required || undefined}>
      {label}
      {!required && optionalLabel ? <span className="tc-field__optional">({optionalLabel})</span> : null}
    </label>
  );
}

function FieldMessages({
  hint,
  hintId,
  error,
  errorId,
}: {
  hint?: ReactNode;
  hintId?: string;
  error?: string;
  errorId?: string;
}) {
  return (
    <>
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
    </>
  );
}

export function TextField({
  label,
  hint,
  error,
  action,
  variant = 'default',
  leadingIcon: LeadingIcon,
  optionalLabel,
  className,
  ...rest
}: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const inputClass = [
    'tc-input',
    action ? 'tc-input--with-action' : '',
    LeadingIcon ? 'tc-input--with-icon' : '',
    variant === 'code' ? 'tc-input--code' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="tc-field">
      <FieldLabel htmlFor={id} label={label} required={rest.required} optionalLabel={optionalLabel} />
      <div className="tc-input-wrap">
        {LeadingIcon ? (
          <span className="tc-input-icon tc-input-icon--leading" aria-hidden="true">
            <LeadingIcon size={18} />
          </span>
        ) : null}
        <input
          {...rest}
          onChange={whileEnabled(rest.disabled, rest.onChange)}
          id={id}
          className={inputClass}
          aria-invalid={error ? true : undefined}
          aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        />
        {action ? <span className="tc-input-action">{action}</span> : null}
      </div>
      <FieldMessages hint={hint} hintId={hintId} error={error} errorId={errorId} />
    </div>
  );
}

/** Native select (keyboard, screen readers and mobile pickers work as expected) with one chevron. */
export function Select({
  label,
  hint,
  error,
  optionalLabel,
  options,
  className,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: ReactNode;
  error?: string;
  optionalLabel?: string;
  options: ReadonlyArray<{ value: string; label: string }>;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="tc-field">
      <FieldLabel htmlFor={id} label={label} required={rest.required} optionalLabel={optionalLabel} />
      <div className="tc-input-wrap">
        <select
          {...rest}
          onChange={whileEnabled(rest.disabled, rest.onChange)}
          id={id}
          className={['tc-input', 'tc-input--select', className ?? ''].filter(Boolean).join(' ')}
          aria-invalid={error ? true : undefined}
          aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <span className="tc-input-icon tc-input-icon--trailing" aria-hidden="true">
          <ChevronDown size={18} />
        </span>
      </div>
      <FieldMessages hint={hint} hintId={hintId} error={error} errorId={errorId} />
    </div>
  );
}

/** Multi-line text with the same label, hint and error structure as TextField. */
export function TextArea({
  label,
  hint,
  error,
  optionalLabel,
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  hint?: ReactNode;
  error?: string;
  optionalLabel?: string;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="tc-field">
      <FieldLabel htmlFor={id} label={label} required={rest.required} optionalLabel={optionalLabel} />
      <textarea
        {...rest}
        onChange={whileEnabled(rest.disabled, rest.onChange)}
        id={id}
        className={['tc-input', 'tc-input--textarea', className ?? ''].filter(Boolean).join(' ')}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
      />
      <FieldMessages hint={hint} hintId={hintId} error={error} errorId={errorId} />
    </div>
  );
}

/** Groups form fields under an optional heading. */
export function FormSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="tc-form-section">
      {title ? <h3 className="tc-card__title">{title}</h3> : null}
      {children}
    </div>
  );
}

/** Responsive field grid: one column on phones, more where space allows; fields never stretch. */
export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="tc-form-grid">{children}</div>;
}

/**
 * Save/cancel row at the end of a form. `sticky` keeps it in view on long forms (above the tab bar
 * on compact layouts); `note` says why it is there, e.g. "Unsaved changes", and is announced.
 */
export function FormActions({
  children,
  sticky = false,
  note,
}: {
  children: ReactNode;
  sticky?: boolean;
  note?: string;
}) {
  return (
    <div className={`tc-form-actions${sticky ? ' tc-form-actions--sticky' : ''}`}>
      {sticky || note !== undefined ? (
        <p className="tc-form-actions__note" role="status">
          {note}
        </p>
      ) : null}
      {children}
    </div>
  );
}

/** A field and its buttons aligned on the controls (e.g. search). */
export function Toolbar({ children, ...rest }: HTMLAttributes<HTMLElement> & { children: ReactNode }) {
  return (
    <div {...rest} className="tc-toolbar">
      {children}
    </div>
  );
}

/**
 * Accessible file picker: the native input stays focusable (visually hidden), the drop zone accepts
 * drag and drop, and the chosen file, progress and errors are shown in a consistent way. The server
 * still validates type, size and content.
 */
export function FileUpload({
  label,
  hint,
  accept,
  buttonLabel,
  dropLabel,
  busy = false,
  busyLabel,
  fileName,
  error,
  disabled,
  preview,
  onFile,
}: {
  label: string;
  hint?: ReactNode;
  /** Optional preview shown between the label and the drop zone (e.g. the current image). */
  preview?: ReactNode;
  accept: string;
  buttonLabel: string;
  dropLabel: string;
  busy?: boolean;
  busyLabel?: string;
  fileName?: string;
  error?: string;
  disabled?: boolean;
  onFile: (file: File) => void;
}) {
  const id = useId();
  const [dragging, setDragging] = useState(false);
  const hintId = `${id}-hint`;
  return (
    <div className="tc-upload">
      <span className="tc-field__label" id={`${id}-label`}>
        {label}
      </span>
      {preview}
      <div
        className="tc-upload__drop"
        data-dragging={dragging || undefined}
        onDragOver={(e) => {
          if (disabled) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file && !disabled) onFile(file);
        }}
      >
        <input
          id={id}
          type="file"
          className="tc-visually-hidden"
          accept={accept}
          disabled={disabled || busy}
          aria-labelledby={`${id}-label ${id}-button`}
          aria-describedby={hintId}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFile(file);
            e.target.value = '';
          }}
        />
        <label
          htmlFor={id}
          id={`${id}-button`}
          className={`tc-button tc-button--secondary${disabled || busy ? ' tc-button--disabled' : ''}`}
          aria-disabled={disabled || busy || undefined}
        >
          {busy ? (
            <span className="tc-spinner" aria-hidden="true" />
          ) : (
            <Upload size={18} aria-hidden="true" />
          )}
          {busy && busyLabel ? busyLabel : buttonLabel}
        </label>
        <span className="tc-upload__text" id={hintId}>
          {fileName ? <span className="tc-upload__file">{fileName}</span> : <span>{dropLabel}</span>}
          {hint ? <span>{hint}</span> : null}
        </span>
      </div>
      {error ? (
        <span className="tc-field__error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          {error}
        </span>
      ) : null}
    </div>
  );
}

/** Image in a fixed, documented shape: square (logo, QR) or wide 3:1 (banner). Never distorted. */
export function ImagePreview({
  src,
  alt,
  shape,
  emptyLabel,
}: {
  src?: string | null;
  alt: string;
  shape: 'square' | 'wide';
  emptyLabel: string;
}) {
  return (
    <span className={`tc-preview tc-preview--${shape}`}>
      {src ? (
        <img src={src} alt={alt} loading="lazy" />
      ) : (
        <span className="tc-preview__empty">{emptyLabel}</span>
      )}
    </span>
  );
}

/** Read-only value with a copy button (links, identifiers). */
export function CopyField({
  label,
  value,
  copyLabel,
  copiedLabel,
}: {
  label: string;
  value: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const id = useId();
  const [copied, setCopied] = useState(false);
  return (
    <div className="tc-field">
      <label className="tc-field__label" htmlFor={id}>
        {label}
      </label>
      <div className="tc-copy-field">
        <input id={id} className="tc-input" value={value} readOnly onFocus={(e) => e.target.select()} />
        <Button
          variant="secondary"
          icon={copied ? Check : Copy}
          onClick={() =>
            void navigator.clipboard?.writeText(value).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            })
          }
        >
          <span aria-live="polite">{copied ? copiedLabel : copyLabel}</span>
        </Button>
      </div>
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
      <input type="checkbox" {...rest} onChange={whileEnabled(rest.disabled, rest.onChange)} />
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
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  /** The page's main action (one primary button per screen); wraps below the title when narrow. */
  actions?: ReactNode;
}) {
  return (
    <header className="tc-page-header">
      {eyebrow ? <span className="tc-page-header__eyebrow">{eyebrow}</span> : null}
      {actions ? (
        <div className="tc-page-header__row">
          <h1>{title}</h1>
          <div className="tc-page-header__actions">{actions}</div>
        </div>
      ) : (
        <h1>{title}</h1>
      )}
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

/**
 * Empty state: icon, title, one line and at most one action. A page that consists only of an empty
 * state (not found, nothing set up yet) passes headingLevel 1 so the page has its h1 (AUD-21).
 */
export function EmptyState({
  title,
  icon: Icon,
  children,
  action,
  headingLevel = 2,
}: {
  title: string;
  icon?: LucideIcon;
  children?: ReactNode;
  action?: ReactNode;
  headingLevel?: 1 | 2 | 3;
}) {
  const Heading = headingLevel === 1 ? 'h1' : headingLevel === 3 ? 'h3' : 'h2';
  return (
    <div className="tc-empty">
      {Icon ? (
        <span className="tc-empty__icon" aria-hidden="true">
          <Icon size={26} strokeWidth={1.75} />
        </span>
      ) : null}
      <Heading className="tc-empty__title">{title}</Heading>
      {children}
      {action ? <div className="tc-empty__action">{action}</div> : null}
    </div>
  );
}

/**
 * Segmented control (DS2-05): 2–4 mutually exclusive options as a radio group. It replaces selects
 * whose options are long questions (UX-11). Arrow keys move the selection (native radio behaviour).
 */
export function SegmentedControl<V extends string>({
  label,
  value,
  options,
  onChange,
  name,
  hideLabel = false,
  disabled,
}: {
  label: string;
  value: V;
  options: ReadonlyArray<{ value: V; label: string }>;
  onChange: (value: V) => void;
  name?: string;
  hideLabel?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  const group = name ?? id;
  return (
    <fieldset className="tc-segmented" disabled={disabled}>
      <legend className={hideLabel ? 'tc-visually-hidden' : 'tc-field__label'}>{label}</legend>
      <div className="tc-segmented__options">
        {options.map((o) => (
          <label key={o.value} className="tc-segmented__option">
            <input
              type="radio"
              name={group}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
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
        d="M7.5 12.5h17l-1.3 10.2a2 2 0 0 1-2 1.8h-10.4a2 2 0 0 1-2-1.8L7.5 12.5Z"
        fill="#fff"
        opacity="0.95"
      />
      <path
        d="M12.5 13.5V11a3.5 3.5 0 0 1 7 0v2.5"
        fill="none"
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="m14.6 16.4 2.8 1.8-2.8 1.8"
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
          <path d="M7.5 12.5h17l-1.3 10.2a2 2 0 0 1-2 1.8h-10.4a2 2 0 0 1-2-1.8L7.5 12.5Z" fill="#fff" />
          <path d="M12.5 13.5V11a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="#fff" strokeWidth="1.2" />
        </svg>
      </aside>
      <div className="tc-auth__main">
        {/* Every piece of content sits in a landmark (AUD-20): header, main, complementary panel. */}
        <header className="tc-auth__top">
          <span className="tc-auth__mobile-brand">{brand}</span>
          {top}
        </header>
        <main className="tc-auth__content" id="main">
          {children}
        </main>
      </div>
    </div>
  );
}
