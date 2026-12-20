import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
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
import type { SellerAccount, SessionList } from '@telecart/api-client';
import { api } from '../api';
import { useAuth } from './useAuth';
import { errorText, fieldError } from './errors';
import { useAction } from '../stores/actions';
import { forgetActiveStore } from '../stores/activeStore';
import { ActionFeedback } from '../stores/hooks';
import { LoadError } from '../stores/LoadError';

export function SecurityPage() {
  const { t, i18n } = useTranslation();
  const { handleAuthError, refresh } = useAuth();
  const action = useAction();
  const [account, setAccount] = useState<SellerAccount | null>(null);
  const [sessions, setSessions] = useState<SessionList | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [passwords, setPasswords] = useState({ current: '', next: '' });
  const [email, setEmail] = useState('');

  const load = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([api.seller.account(), api.seller.sessions()]);
      setAccount(a);
      setSessions(s);
      setError(null);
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

  const perform = (name: string, command: () => Promise<void>, success: string, label: string) =>
    action.run(
      name,
      async () => {
        await command();
        await load();
      },
      { success, label },
    );

  function changePassword(event: FormEvent) {
    event.preventDefault();
    void perform(
      'password',
      async () => {
        await api.seller.changePassword(passwords.current, passwords.next);
        setPasswords({ current: '', next: '' });
      },
      t('auth.security.passwordChanged'),
      t('auth.security.changePassword'),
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
      t('auth.security.changeEmail'),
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
      <ActionFeedback action={action} />
      {error ? <ErrorMessage title={errorText(t, error)} /> : null}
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
            disabled={action.running}
            loading={action.busy === 'resend'}
            onClick={() =>
              void perform(
                'resend',
                () => api.seller.resendVerification(),
                t('auth.security.resent'),
                t('auth.security.resend'),
              )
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
            disabled={action.locked}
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
            disabled={action.locked}
            error={fieldError(t, action.error, 'newPassword')}
            onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
            required
            showLabel={t('auth.common.showPassword')}
            hideLabel={t('auth.common.hidePassword')}
          />
          <FormActions>
            <Button type="submit" disabled={action.running} loading={action.busy === 'password'}>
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
            disabled={action.locked}
            error={fieldError(t, action.error, 'recoveryEmail')}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <FormActions>
            <Button type="submit" disabled={action.running} loading={action.busy === 'email'}>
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
                    disabled={action.running}
                    loading={action.busy === s.sessionId}
                    onClick={() =>
                      void perform(
                        s.sessionId,
                        () => api.seller.revokeSession(s.sessionId),
                        t('auth.security.revoked'),
                        `${t('auth.security.revoke')}: ${s.deviceLabel ?? t('auth.security.unknownDevice')}`,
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
            disabled={action.running}
            loading={action.busy === 'all'}
            onClick={() =>
              void action.run(
                'all',
                async () => {
                  await api.seller.logoutEverywhere();
                  // As with a normal sign-out, the next seller starts without a remembered store (A6).
                  forgetActiveStore();
                  await refresh();
                },
                { label: t('auth.security.logoutEverywhere') },
              )
            }
          >
            {t('auth.security.logoutEverywhere')}
          </Button>
        </FormActions>
      </Card>
    </div>
  );
}
