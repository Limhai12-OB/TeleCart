import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, WifiOff, X } from 'lucide-react';
import { useOnline } from './useOnline';

const MIN_DURATION = 2000;

/**
 * Short confirmation after an action (RD-L05: instead of a confirmation dialog for low-risk
 * actions). Keep it mounted and set `message`; the live region must exist before its text does.
 * It closes itself after `duration` (never under 2 s), waits while hovered or focused, and can be
 * dismissed. Errors that need a decision belong in an Alert beside the problem, not in a toast.
 */
export function Toast({
  message,
  messageKey,
  tone = 'success',
  duration = 4000,
  action,
  dismissLabel,
  onDismiss,
}: {
  message: string | null;
  /** Change it to show the same text again (restarts the time). */
  messageKey?: string | number;
  tone?: 'success' | 'danger';
  duration?: number;
  action?: { label: string; onClick: () => void };
  dismissLabel: string;
  onDismiss: () => void;
}) {
  const [held, setHeld] = useState(false);
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);
  useEffect(() => {
    if (!message || held) return;
    const timer = setTimeout(() => dismiss.current(), Math.max(MIN_DURATION, duration));
    return () => clearTimeout(timer);
  }, [message, messageKey, duration, held]);
  // The toast can disappear under the pointer without a leave event.
  if (!message && held) setHeld(false);

  const Icon = tone === 'danger' ? AlertCircle : CheckCircle2;
  return (
    <div className="tc-toast-region" role="status">
      {message ? (
        <div
          key={messageKey}
          className={`tc-toast tc-toast--${tone}`}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          <Icon size={20} aria-hidden="true" />
          <span className="tc-toast__text">{message}</span>
          {action ? (
            <button type="button" className="tc-toast__action" onClick={action.onClick}>
              {action.label}
            </button>
          ) : null}
          <button type="button" className="tc-toast__close" aria-label={dismissLabel} onClick={onDismiss}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Stays visible while the browser is offline, gone when it is back. Render it once at the top of
 * the page content; it renders an empty live region while online.
 */
export function OfflineBanner({ title, children }: { title: string; children?: ReactNode }) {
  const online = useOnline();
  return (
    <div className="tc-offline" role="status">
      {online ? null : (
        <div className="tc-alert tc-alert--warning">
          <WifiOff className="tc-alert__icon" size={20} aria-hidden="true" />
          <div className="tc-alert__body">
            <p className="tc-alert__title">{title}</p>
            {children}
          </div>
        </div>
      )}
    </div>
  );
}
