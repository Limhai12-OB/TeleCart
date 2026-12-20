import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Alert,
  Button,
  Card,
  ErrorMessage,
  FormActions,
  List,
  ListRow,
  LoadingIndicator,
  PageHeader,
  PasswordField,
  StatusBadge,
  TextField,
} from '@telecart/ui';
import { KeyRound, LogOut, Mail, MonitorSmartphone, UserRound } from 'lucide-react';
import { formatDateTime, useTranslation } from '@telecart/i18n';
import { ApiError, type SellerAccount, type SessionList } from '@telecart/api-client';
import { api } from '../api';
import { useAuth } from './useAuth';
import { errorText, fieldError } from './errors';
import { LoadError } from '../stores/LoadError';

/** Asks for the password when the server requires recent re-authentication, then retries. */
function useReauthentication() {
  const [pending, setPending] = useState<null | (() => Promise<void>)>(null);
  const run = useCallback(async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'REAUTHENTICATION_REQUIRED') {
        setPending(() => action);
        return;
      }
      throw e;
    }
  }, []);
  return { pending, clear: () => setPending(null), run };
}

export function ReauthenticationPrompt({
  onDone,
  onCancel,
}: {
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const { apply } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      apply(await api.seller.reauthenticate(password));
      await onDone();
    } catch (e) {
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

export function SecurityPage() {
  const { t, i18n } = useTranslation();
  const { handleAuthError, refresh } = useAuth();
  const reauth = useReauthentication();
  const [account, setAccount] = useState<SellerAccount | null>(null);
  const [sessions, setSessions] = useState<SessionList | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [passwords, setPasswords] = useState({ current: '', next: '' });
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([api.seller.account(), api.seller.sessions()]);
      setAccount(a);
      setSessions(s);
    } catch (e) {
      if (!handleAuthError(e)) setError(e);
    }
  }, [handleAuthError]);

  useEffect(() => {
    let active = true;
    Promise.all([api.seller.account(), api.seller.sessions()])
      .then(([a, s]) => {
        if (!active) return;
        setAccount(a);
        setSessions(s);
      })
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [handleAuthError]);

  async function perform(name: string, action: () => Promise<void>, success: string) {
    setBusy(name);
    setError(null);
    setNotice(null);
    try {
      await reauth.run(async () => {
        await action();
        setNotice(success);
        reauth.clear();
        await load();
      });
    } catch (e) {
      if (!handleAuthError(e)) setError(e);
    } finally {
      setBusy(null);
    }
  }

  function changePassword(event: FormEvent) {
    event.preventDefault();
    void perform(
      'password',
      async () => {
        await api.seller.changePassword(passwords.current, passwords.next);
        setPasswords({ current: '', next: '' });
      },
      t('auth.security.passwordChanged'),
    );
  }

  function changeEmail(event: FormEvent) {
    event.preventDefault();
    void perform(
      'email',
      async () => {
        setAccount(await api.seller.changeRecoveryEmail(email));
        setEmail('');
      },
      t('auth.security.emailChanged'),
    );
  }

  if (!account || !sessions) {
    return error ? (
      <div className="tc-stack tc-stack--lg">
        <PageHeader title={t('auth.security.title')} />
        <LoadError
          message={errorText(t, error)}
          onRetry={() => {
            setError(null);
            void load();
          }}
        />
      </div>
    ) : (
      <LoadingIndicator label={t('auth.common.loading')} />
    );
  }
  const language = i18n.language === 'en' ? 'en' : 'km';
  return (
    <div className="tc-stack tc-stack--lg seller-form">
      <PageHeader title={t('auth.security.title')} description={t('auth.security.description')} />
      {notice ? <Alert tone="success" title={notice} /> : null}
      {error ? <ErrorMessage title={errorText(t, error)} /> : null}
      {reauth.pending ? <ReauthenticationPrompt onDone={reauth.pending} onCancel={reauth.clear} /> : null}
      <Card title={t('auth.security.account')} icon={UserRound}>
        <dl className="auth-facts">
          <dt>{t('auth.fields.username')}</dt>
          <dd>{account.username}</dd>
          <dt>{t('auth.fields.recoveryEmail')}</dt>
          <dd>
            {account.recoveryEmailMasked}{' '}
            {account.recoveryEmailVerified ? (
              <StatusBadge tone="success">{t('auth.security.verified')}</StatusBadge>
            ) : (
              <StatusBadge tone="warning">{t('auth.security.notVerified')}</StatusBadge>
            )}
          </dd>
        </dl>
        {!account.recoveryEmailVerified ? (
          <Button
            variant="secondary"
            loading={busy === 'resend'}
            onClick={() =>
              void perform('resend', () => api.seller.resendVerification(), t('auth.security.resent'))
            }
          >
            {t('auth.security.resend')}
          </Button>
        ) : null}
      </Card>
      <Card
        title={t('auth.security.changePassword')}
        icon={KeyRound}
        subtitle={t('auth.security.reauthNote')}
      >
        <form className="tc-stack" onSubmit={changePassword} noValidate>
          <PasswordField
            label={t('auth.fields.currentPassword')}
            autoComplete="current-password"
            value={passwords.current}
            onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
            required
            showLabel={t('auth.common.showPassword')}
            hideLabel={t('auth.common.hidePassword')}
          />
          <PasswordField
            label={t('auth.fields.newPassword')}
            hint={t('auth.register.passwordHint')}
            autoComplete="new-password"
            value={passwords.next}
            error={fieldError(t, error, 'newPassword')}
            onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
            required
            showLabel={t('auth.common.showPassword')}
            hideLabel={t('auth.common.hidePassword')}
          />
          <FormActions>
            <Button type="submit" loading={busy === 'password'}>
              {t('auth.security.changePassword')}
            </Button>
          </FormActions>
        </form>
      </Card>
      <Card title={t('auth.security.changeEmail')} icon={Mail} subtitle={t('auth.security.reauthNote')}>
        <form className="tc-stack" onSubmit={changeEmail} noValidate>
          <TextField
            label={t('auth.fields.newRecoveryEmail')}
            type="email"
            autoComplete="email"
            value={email}
            error={fieldError(t, error, 'recoveryEmail')}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <FormActions>
            <Button type="submit" loading={busy === 'email'}>
              {t('auth.security.changeEmail')}
            </Button>
          </FormActions>
        </form>
      </Card>
      <Card title={t('auth.security.sessions')} icon={MonitorSmartphone}>
        <List label={t('auth.security.sessions')}>
          {sessions.items.map((s) => (
            <ListRow
              key={s.sessionId}
              icon={MonitorSmartphone}
              title={s.deviceLabel ?? t('auth.security.unknownDevice')}
              meta={
                <span className="dash-inline">
                  {t('auth.security.lastActive', { time: formatDateTime(s.lastActivityAt, language) })}
                  {s.current ? <StatusBadge tone="info">{t('auth.security.thisDevice')}</StatusBadge> : null}
                  {s.remembered ? (
                    <StatusBadge tone="neutral">{t('auth.security.remembered')}</StatusBadge>
                  ) : null}
                </span>
              }
              trailing={
                s.current ? undefined : (
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busy === s.sessionId}
                    onClick={() =>
                      void perform(
                        s.sessionId,
                        () => api.seller.revokeSession(s.sessionId),
                        t('auth.security.revoked'),
                      )
                    }
                  >
                    {t('auth.security.revoke')}
                  </Button>
                )
              }
            />
          ))}
        </List>
        <FormActions>
          <Button
            variant="danger"
            icon={LogOut}
            loading={busy === 'all'}
            onClick={() =>
              void (async () => {
                setBusy('all');
                try {
                  await api.seller.logoutEverywhere();
                } finally {
                  setBusy(null);
                  await refresh();
                }
              })()
            }
          >
            {t('auth.security.logoutEverywhere')}
          </Button>
        </FormActions>
      </Card>
    </div>
  );
}
