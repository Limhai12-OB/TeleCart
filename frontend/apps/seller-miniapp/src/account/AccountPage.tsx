import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { KeyRound, LogOut, Mail, ShieldCheck } from 'lucide-react';
import { Alert, Button, LoadingIndicator, PasswordField, StatusBadge, TextField } from '@telecart/ui';
import { LanguageSwitcher, useTranslation } from '@telecart/i18n';
import type { SellerIdentity } from '@telecart/api-client';
import { api } from '../api';
import { usePasswordConfirmation } from '../reauthContext';
import { useSellerSession } from '../sessionContext';
import { ActionResult, LoadFailed } from '../shared';
import { useAction, useLoad, useUnsavedChanges } from '../lib';

function Facts({ identity, relation }: { identity: SellerIdentity; relation: string | null | undefined }) {
  const { t } = useTranslation();
  return (
    <section className="mini-card mini-form" aria-labelledby="facts-title">
      <h2 id="facts-title" className="mini-section-title">
        <ShieldCheck size={20} aria-hidden="true" /> {t('account.factsTitle')}
      </h2>
      <dl className="mini-facts">
        {identity.username ? (
          <div>
            <dt>{t('welcome.username')}</dt>
            <dd>{identity.username}</dd>
          </div>
        ) : null}
        <div>
          <dt>{t('account.telegram')}</dt>
          <dd>{t('account.telegramConnected')}</dd>
        </div>
        <div>
          <dt>{t('account.telegramVerified')}</dt>
          <dd>{identity.telegramVerified ? t('account.yes') : t('account.no')}</dd>
        </div>
        <div>
          <dt>{t('home.password')}</dt>
          <dd>{identity.passwordSet ? t('home.passwordSet') : t('home.passwordMissing')}</dd>
        </div>
        <div>
          <dt>{t('home.email')}</dt>
          <dd>
            {identity.recoveryEmailMasked ?? t('account.none')}
            {identity.recoveryEmailMasked
              ? ` · ${identity.recoveryEmailVerified ? t('home.emailVerified') : t('home.emailMissing')}`
              : ''}
          </dd>
        </div>
        <div>
          <dt>{t('account.phone')}</dt>
          <dd>{identity.phoneVerified ? t('account.phoneVerified') : t('account.phoneMissing')}</dd>
        </div>
        <div>
          <dt>{t('account.verification')}</dt>
          <dd>
            <StatusBadge
              tone={
                identity.verificationStatus === 'APPROVED'
                  ? 'success'
                  : identity.verificationStatus === 'PENDING_REVIEW'
                    ? 'warning'
                    : identity.verificationStatus === 'NOT_SUBMITTED'
                      ? 'neutral'
                      : 'danger'
              }
            >
              {t(`verification.status.${identity.verificationStatus}`)}
            </StatusBadge>
          </dd>
        </div>
      </dl>
      {relation === 'DIFFERENT_FROM_SIGN_IN' ? (
        <Alert tone="info" title={t('account.differentTitle')}>
          <p>{t('account.differentText')}</p>
        </Alert>
      ) : null}
      <Link className="tc-button tc-button--secondary" to="/account/verification">
        {t('nav.verification')}
      </Link>
    </section>
  );
}

/** First password (FR-AUTH-023): needs a fresh Telegram sign-in; other sessions end afterwards. */
function PasswordSetup({ onDone }: { onDone: (i: SellerIdentity) => void }) {
  const { t } = useTranslation();
  const action = useAction();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  useUnsavedChanges(password !== '' || username !== '');
  const mismatch = repeat !== '' && repeat !== password;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (mismatch || password === '' || username.trim() === '') return;
    const done = await action.run(
      'password',
      () => api.sellerApp.enrolPassword(username.trim(), password),
      t('account.passwordDone'),
    );
    setPassword('');
    setRepeat('');
    if (done) onDone(done);
  };
  return (
    <form
      id="password"
      className="mini-card mini-form"
      onSubmit={(e) => void submit(e)}
      aria-labelledby="password-title"
      noValidate
    >
      <h2 id="password-title" className="mini-section-title">
        <KeyRound size={20} aria-hidden="true" /> {t('account.passwordTitle')}
      </h2>
      <p>{t('account.passwordText')}</p>
      <ActionResult action={action} />
      <TextField
        label={t('welcome.username')}
        hint={t('account.usernameHint')}
        autoComplete="username"
        autoCapitalize="none"
        maxLength={32}
        required
        value={username}
        error={action.fields.username}
        onChange={(e) => setUsername(e.currentTarget.value)}
      />
      <PasswordField
        label={t('account.newPassword')}
        autoComplete="new-password"
        required
        value={password}
        error={action.fields.password}
        onChange={(e) => setPassword(e.currentTarget.value)}
        showLabel={t('welcome.showPassword')}
        hideLabel={t('welcome.hidePassword')}
      />
      <PasswordField
        label={t('account.repeatPassword')}
        autoComplete="new-password"
        required
        value={repeat}
        error={mismatch ? t('account.passwordMismatch') : undefined}
        onChange={(e) => setRepeat(e.currentTarget.value)}
        showLabel={t('welcome.showPassword')}
        hideLabel={t('welcome.hidePassword')}
      />
      <p className="mini-muted">{t('account.passwordRules')}</p>
      <Button
        type="submit"
        block
        loading={action.busy === 'password'}
        disabled={mismatch || password === '' || repeat === '' || username.trim() === ''}
      >
        {t('account.setPassword')}
      </Button>
    </form>
  );
}

/** Recovery email with a code (D-04, Q7): the same verification as the website, in the app. */
function RecoveryEmail({
  identity,
  onChange,
}: {
  identity: SellerIdentity;
  onChange: (i: SellerIdentity) => void;
}) {
  const { t } = useTranslation();
  const confirm = usePasswordConfirmation();
  const action = useAction();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [changing, setChanging] = useState(!identity.recoveryEmailMasked);
  useUnsavedChanges(email !== '' || code !== '');
  const pending = !!identity.recoveryEmailMasked && !identity.recoveryEmailVerified;
  return (
    <section id="email" className="mini-card mini-form" aria-labelledby="email-title">
      <h2 id="email-title" className="mini-section-title">
        <Mail size={20} aria-hidden="true" /> {t('account.emailTitle')}
      </h2>
      <ActionResult action={action} />
      {identity.recoveryEmailMasked ? (
        <p>
          {identity.recoveryEmailMasked} ·{' '}
          {identity.recoveryEmailVerified ? t('home.emailVerified') : t('account.emailPending')}
        </p>
      ) : (
        <p>{t('account.emailWhy')}</p>
      )}
      {pending ? (
        <form
          className="mini-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void action
              .run('code', () => api.sellerApp.confirmEmailCode(code.trim()), t('account.emailConfirmed'))
              .then((i) => {
                setCode('');
                if (i) onChange(i);
              });
          }}
        >
          <TextField
            label={t('account.code')}
            hint={t('account.codeHint')}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={16}
            value={code}
            error={action.fields.code}
            onChange={(e) => setCode(e.currentTarget.value.trim())}
          />
          <Button type="submit" block disabled={code === ''} loading={action.busy === 'code'}>
            {t('account.confirmCode')}
          </Button>
          <Button
            variant="ghost"
            loading={action.busy === 'resend'}
            onClick={() =>
              void action.run('resend', () => api.sellerApp.sendEmailCode(), t('account.codeSent'))
            }
          >
            {t('account.resendCode')}
          </Button>
        </form>
      ) : null}
      {changing ? (
        <form
          className="mini-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void action
              .run(
                'email',
                () => confirm(() => api.sellerApp.setRecoveryEmail(email.trim())),
                t('account.codeSent'),
              )
              .then((i) => {
                if (i) {
                  setEmail('');
                  setChanging(false);
                  onChange(i);
                }
              });
          }}
        >
          <TextField
            label={t('home.email')}
            type="email"
            inputMode="email"
            autoComplete="email"
            maxLength={254}
            required
            value={email}
            error={action.fields.recoveryEmail}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
          <Button
            type="submit"
            block
            disabled={!/^[^\s@]+@[^\s@]+$/.test(email.trim())}
            loading={action.busy === 'email'}
          >
            {t('account.sendCode')}
          </Button>
        </form>
      ) : (
        <Button variant="secondary" onClick={() => setChanging(true)}>
          {t('account.changeEmail')}
        </Button>
      )}
      <p className="mini-muted">{t('account.emailNote')}</p>
    </section>
  );
}

export function AccountPage() {
  const { t } = useTranslation();
  const { signOut } = useSellerSession();
  const location = useLocation();
  const identity = useLoad(() => api.sellerApp.identity(), 'identity');
  const signIn = useLoad(() => api.sellerApp.telegramSignIn(), 'telegram-sign-in');
  const [busy, setBusy] = useState(false);

  // Links such as /account#email open the right section.
  useEffect(() => {
    if (!identity.data || !location.hash) return;
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [identity.data, location.hash]);

  return (
    <div className="mini-stack">
      <section className="mini-card mini-language" aria-labelledby="account-title">
        <h1 id="account-title">{t('account.title')}</h1>
        <LanguageSwitcher />
      </section>
      {identity.failed ? (
        <LoadFailed onRetry={identity.reload} />
      ) : !identity.data ? (
        <LoadingIndicator label={t('dashboard.loading')} />
      ) : (
        <>
          <Facts identity={identity.data} relation={signIn.data?.verifiedTelegram} />
          {identity.data.passwordSet ? null : <PasswordSetup onDone={identity.replace} />}
          <RecoveryEmail identity={identity.data} onChange={identity.replace} />
        </>
      )}
      <Button
        variant="secondary"
        icon={LogOut}
        loading={busy}
        onClick={() => {
          setBusy(true);
          void signOut();
        }}
      >
        {t('account.signOut')}
      </Button>
      <p className="mini-muted">{t('account.signOutNote')}</p>
    </div>
  );
}
