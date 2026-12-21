import { useCallback, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Alert, Button, Dialog, PasswordField } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import { ApiError } from '@telecart/api-client';
import { api } from './api';
import { errorMessage } from './lib';
import { ReauthContext, type Confirm } from './reauthContext';

/**
 * Password confirmation for sensitive changes (FR-AUTH-025, PAC-AUTH-017; PROMPT-014B batch B). The
 * server decides when it is needed (REAUTHENTICATION_REQUIRED); the app then asks for the password,
 * confirms it on the server and repeats the change once. A seller without a password is sent to set
 * one first. Nothing is remembered on the device.
 */
export function ReauthProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noPassword, setNoPassword] = useState(false);
  const pending = useRef<{ resolve: () => void; reject: (e: unknown) => void } | null>(null);

  const ask = () =>
    new Promise<void>((resolve, reject) => {
      pending.current = { resolve, reject };
      setPassword('');
      setError(null);
      setNoPassword(false);
      setOpen(true);
    });

  const confirm = useCallback<Confirm>(async (work) => {
    try {
      return await work();
    } catch (e) {
      if (!(e instanceof ApiError) || e.code !== 'REAUTHENTICATION_REQUIRED') throw e;
      await ask();
      return work();
    }
  }, []);

  const cancel = () => {
    setOpen(false);
    pending.current?.reject(new ApiError('problem', 403, 'REAUTHENTICATION_CANCELLED', null, 'cancelled'));
    pending.current = null;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || password === '') return;
    setBusy(true);
    setError(null);
    try {
      await api.seller.reauthenticate(password);
      setOpen(false);
      pending.current?.resolve();
      pending.current = null;
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PASSWORD_NOT_SET') setNoPassword(true);
      else setError(errorMessage(t, e));
    } finally {
      setBusy(false);
      setPassword('');
    }
  };

  return (
    <ReauthContext.Provider value={confirm}>
      {children}
      {open ? (
        <Dialog
          title={t('reauth.title')}
          description={t('reauth.text')}
          closeLabel={t('reauth.cancel')}
          onClose={cancel}
        >
          {noPassword ? (
            <Alert
              tone="info"
              title={t('reauth.noPasswordTitle')}
              action={
                <Link className="tc-button tc-button--primary" to="/account#password" onClick={cancel}>
                  {t('reauth.setPassword')}
                </Link>
              }
            >
              <p>{t('reauth.noPasswordText')}</p>
            </Alert>
          ) : (
            <form className="mini-form" onSubmit={(e) => void submit(e)}>
              {error ? (
                <p className="tc-field__error" role="alert">
                  {error}
                </p>
              ) : null}
              <PasswordField
                label={t('welcome.password')}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.currentTarget.value)}
                showLabel={t('welcome.showPassword')}
                hideLabel={t('welcome.hidePassword')}
              />
              <Button type="submit" block loading={busy} disabled={password === ''}>
                {t('reauth.confirm')}
              </Button>
              <Button variant="ghost" onClick={cancel}>
                {t('reauth.cancel')}
              </Button>
            </form>
          )}
        </Dialog>
      ) : null}
    </ReauthContext.Provider>
  );
}
