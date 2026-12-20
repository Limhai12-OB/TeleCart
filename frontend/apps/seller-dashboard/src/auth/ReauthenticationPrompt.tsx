import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button, ErrorMessage, PasswordField, useFocusReturn, useMounted } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import { api } from '../api';
import { errorText } from './errors';
import { useAuth } from './useAuth';

/**
 * Asks for the password when the server requires recent re-authentication, and says what the
 * password confirms. `onDone` runs once the password is accepted.
 */
export function ReauthenticationPrompt({
  label,
  onDone,
  onCancel,
}: {
  label?: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const { apply, handleAuthError } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const keepFocus = useFocusReturn(busy);
  const mounted = useMounted();

  async function submit(event: FormEvent) {
    event.preventDefault();
    keepFocus();
    setBusy(true);
    setError(null);
    try {
      const session = await api.seller.reauthenticate(password);
      // Cancelled or signed out meanwhile: a late answer never brings the session back on screen.
      if (!mounted.current) return;
      apply(session);
      onDone();
    } catch (e) {
      // A locked or ended session replaces the page; only other errors belong in the prompt.
      if (!mounted.current || handleAuthError(e)) return;
      setError(e);
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  // Dialog focus management (UI-030): focus moves into the dialog when it opens; Escape cancels.
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => {
    dialog.current?.querySelector<HTMLInputElement>('input')?.focus();
  }, []);
  useEffect(() => {
    const element = dialog.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    element?.addEventListener('keydown', onKey);
    return () => element?.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <section
      ref={dialog}
      className="tc-dialog auth-reauth"
      role="dialog"
      aria-modal="false"
      aria-labelledby="reauth-title"
      tabIndex={-1}
    >
      <h2 id="reauth-title" className="tc-card__title">
        {t('auth.reauth.title')}
      </h2>
      <form className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
        {label ? (
          <p>
            <strong>{label}</strong>
          </p>
        ) : null}
        <p>{t('auth.reauth.intro')}</p>
        {error ? <ErrorMessage title={errorText(t, error)} /> : null}
        <PasswordField
          label={t('auth.fields.password')}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          showLabel={t('auth.common.showPassword')}
          hideLabel={t('auth.common.hidePassword')}
        />
        <div className="auth-actions">
          <Button type="submit" loading={busy}>
            {t('auth.reauth.submit')}
          </Button>
          <Button variant="secondary" onClick={onCancel}>
            {t('auth.common.cancel')}
          </Button>
        </div>
      </form>
    </section>
  );
}
