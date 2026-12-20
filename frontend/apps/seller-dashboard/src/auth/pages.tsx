import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  ErrorMessage,
  PasswordField,
  Requirements,
  TextField,
  useFocusReturn,
} from '@telecart/ui';
import { KeyRound, LockKeyhole, LogOut, MailCheck } from 'lucide-react';
import { AuthCard } from './AuthCard';
import { useTranslation } from '@telecart/i18n';
import { ApiError } from '@telecart/api-client';
import { api } from '../api';
import { useAuth } from './useAuth';
import { errorText, fieldError } from './errors';

/** Current terms version the seller accepts at registration (configured on the server). */
export const TERMS_VERSION = 'provisional-2026-12';

function readHashToken(): string | null {
  const match = /[#&]token=([A-Za-z0-9_-]{32,128})/.exec(window.location.hash);
  return match?.[1] ?? null;
}

/** Removes the token from the address bar so it is not kept in history or shared by accident. */
function clearHash() {
  window.history.replaceState(null, '', window.location.pathname);
}

export function LoginPage() {
  const { t } = useTranslation();
  const { apply } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      apply(await api.seller.login({ username, password, rememberDevice: remember }));
    } catch (e) {
      setError(e);
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title={t('auth.login.title')} subtitle={t('auth.login.subtitle')}>
      <form className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
        {error ? <ErrorMessage title={errorText(t, error)} /> : null}
        <TextField
          label={t('auth.fields.username')}
          name="username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
        <PasswordField
          label={t('auth.fields.password')}
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          showLabel={t('auth.common.showPassword')}
          hideLabel={t('auth.common.hidePassword')}
        />
        <Checkbox
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
          label={t('auth.login.remember')}
        />
        <p className="app-muted">{t('auth.login.rememberHint')}</p>
        <Button type="submit" loading={busy} block>
          {t('auth.login.submit')}
        </Button>
      </form>
      <p className="tc-auth__footer">
        <Link to="/register">{t('auth.login.toRegister')}</Link>
        <Link to="/forgot-password">{t('auth.login.toForgot')}</Link>
      </p>
    </AuthCard>
  );
}

export function RegisterPage() {
  const { t } = useTranslation();
  const { apply } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '', recoveryEmail: '' });
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      apply(await api.seller.register({ ...form, acceptedTermsVersion: TERMS_VERSION }));
      void navigate('/settings/security');
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const general = error instanceof ApiError && error.fieldErrors.length === 0 ? errorText(t, error) : null;
  return (
    <AuthCard title={t('auth.register.title')} subtitle={t('auth.register.subtitle')}>
      <form className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
        {general ? <ErrorMessage title={general} /> : null}
        <TextField
          label={t('auth.fields.username')}
          hint={t('auth.register.usernameHint')}
          name="username"
          autoComplete="username"
          value={form.username}
          error={fieldError(t, error, 'username')}
          onChange={(e) => setForm({ ...form, username: e.target.value })}
          required
        />
        <PasswordField
          label={t('auth.fields.password')}
          name="new-password"
          autoComplete="new-password"
          value={form.password}
          error={fieldError(t, error, 'password')}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
          showLabel={t('auth.common.showPassword')}
          hideLabel={t('auth.common.hidePassword')}
        />
        <Requirements
          items={[
            { label: t('auth.register.reqLength'), met: Array.from(form.password).length >= 15 },
            {
              label: t('auth.register.reqUsername'),
              met:
                form.password.length > 0 &&
                (form.username.trim().length < 3 ||
                  !form.password.toLowerCase().includes(form.username.trim().toLowerCase())),
            },
          ]}
        />
        <TextField
          label={t('auth.fields.recoveryEmail')}
          hint={t('auth.register.emailHint')}
          name="email"
          type="email"
          autoComplete="email"
          value={form.recoveryEmail}
          error={fieldError(t, error, 'recoveryEmail')}
          onChange={(e) => setForm({ ...form, recoveryEmail: e.target.value })}
          required
        />
        <Checkbox
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          label={t('auth.register.terms')}
        />
        <Button type="submit" loading={busy} disabled={!accepted} block>
          {t('auth.register.submit')}
        </Button>
      </form>
      <p className="tc-auth__footer">
        <Link to="/">{t('auth.register.toLogin')}</Link>
      </p>
    </AuthCard>
  );
}

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [identifier, setIdentifier] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.seller.requestPasswordReset(identifier);
      setSent(true);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title={t('auth.forgot.title')} subtitle={t('auth.forgot.subtitle')} icon={MailCheck}>
      {sent ? (
        <p role="status">{t('auth.forgot.sent')}</p>
      ) : (
        <form className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
          {error ? <ErrorMessage title={errorText(t, error)} /> : null}
          <p>{t('auth.forgot.intro')}</p>
          <TextField
            label={t('auth.fields.usernameOrEmail')}
            name="username"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
          />
          <Button type="submit" loading={busy} block>
            {t('auth.forgot.submit')}
          </Button>
        </form>
      )}
      <p className="tc-auth__footer">
        <Link to="/">{t('auth.register.toLogin')}</Link>
      </p>
    </AuthCard>
  );
}

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const [token] = useState(() => {
    const value = readHashToken();
    if (value) clearHash();
    return value;
  });
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      await api.seller.completePasswordReset(token, password);
      setDone(true);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title={t('auth.reset.title')} subtitle={t('auth.reset.subtitle')} icon={KeyRound}>
      {done ? (
        <div className="tc-stack" role="status">
          <p>{t('auth.reset.done')}</p>
          <Link to="/">{t('auth.register.toLogin')}</Link>
        </div>
      ) : !token ? (
        <ErrorMessage title={t('auth.errors.TOKEN_INVALID')} />
      ) : (
        <form className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
          {error && fieldError(t, error, 'newPassword') === undefined ? (
            <ErrorMessage title={errorText(t, error)} />
          ) : null}
          <PasswordField
            label={t('auth.fields.newPassword')}
            hint={t('auth.register.passwordHint')}
            name="new-password"
            autoComplete="new-password"
            value={password}
            error={fieldError(t, error, 'newPassword')}
            onChange={(e) => setPassword(e.target.value)}
            required
            showLabel={t('auth.common.showPassword')}
            hideLabel={t('auth.common.hidePassword')}
          />
          <Button type="submit" loading={busy} block>
            {t('auth.reset.submit')}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}

/** Confirmation needs an explicit POST from a signed-in seller; opening the link alone changes nothing. */
export function VerifyEmailPage() {
  const { t } = useTranslation();
  const { handleAuthError } = useAuth();
  const [token] = useState(() => {
    const value = readHashToken();
    if (value) clearHash();
    return value;
  });
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function confirm() {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      await api.seller.confirmRecoveryEmail(token);
      setDone(true);
    } catch (e) {
      if (!handleAuthError(e)) setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="tc-stack">
      <h1>{t('auth.verify.title')}</h1>
      <Card>
        {done ? (
          <p role="status">{t('auth.verify.done')}</p>
        ) : !token ? (
          <ErrorMessage title={t('auth.errors.TOKEN_INVALID')} />
        ) : (
          <div className="tc-stack">
            {error ? <ErrorMessage title={errorText(t, error)} /> : null}
            <p>{t('auth.verify.intro')}</p>
            <Button loading={busy} onClick={() => void confirm()}>
              {t('auth.verify.submit')}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}

export function LockScreen() {
  const { t } = useTranslation();
  const { session, apply, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      apply(await api.seller.unlock(password));
    } catch (e) {
      setError(e);
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title={t('auth.lock.title')} icon={LockKeyhole}>
      <form className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
        <p>{t('auth.lock.intro', { username: session?.username ?? '' })}</p>
        {error ? <ErrorMessage title={errorText(t, error)} /> : null}
        <input
          type="text"
          name="username"
          autoComplete="username"
          value={session?.username ?? ''}
          readOnly
          hidden
        />
        <PasswordField
          label={t('auth.fields.password')}
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          showLabel={t('auth.common.showPassword')}
          hideLabel={t('auth.common.hidePassword')}
        />
        <Button type="submit" loading={busy} block>
          {t('auth.lock.submit')}
        </Button>
        <Button variant="secondary" onClick={() => void signOut()}>
          {t('auth.lock.switch')}
        </Button>
      </form>
    </AuthCard>
  );
}

/**
 * The server did not confirm the sign-out (network or server error). The page says so instead of
 * showing the sign-in page, and shows nothing private until the sign-out works.
 */
export function SignOutUnconfirmed() {
  const { t } = useTranslation();
  const { signOut, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const keepFocus = useFocusReturn(busy);
  return (
    <AuthCard title={t('auth.signOut.title')} icon={LogOut}>
      <Alert tone="warning" title={t('auth.signOut.warning')}>
        <p>{t('auth.signOut.text')}</p>
      </Alert>
      <Button
        block
        loading={busy}
        onClick={() => {
          keepFocus();
          setBusy(true);
          void signOut().then(() => setBusy(false));
        }}
      >
        {t('auth.signOut.retry')}
      </Button>
      <Button variant="secondary" block disabled={busy} onClick={() => void refresh()}>
        {t('auth.signOut.stay')}
      </Button>
    </AuthCard>
  );
}
