import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button, Card, ErrorMessage, TextField } from '@telecart/ui';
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
    <div className="auth-page">
      <Card title={t('auth.login.title')}>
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
          <TextField
            label={t('auth.fields.password')}
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <label className="auth-check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            {t('auth.login.remember')}
          </label>
          <p className="app-muted">{t('auth.login.rememberHint')}</p>
          <Button type="submit" loading={busy}>
            {t('auth.login.submit')}
          </Button>
        </form>
        <p className="auth-links">
          <Link to="/register">{t('auth.login.toRegister')}</Link>
          <Link to="/forgot-password">{t('auth.login.toForgot')}</Link>
        </p>
      </Card>
    </div>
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
    <div className="auth-page">
      <Card title={t('auth.register.title')}>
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
          <TextField
            label={t('auth.fields.password')}
            hint={t('auth.register.passwordHint')}
            name="new-password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            error={fieldError(t, error, 'password')}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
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
          <label className="auth-check">
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            {t('auth.register.terms')}
          </label>
          <Button type="submit" loading={busy} disabled={!accepted}>
            {t('auth.register.submit')}
          </Button>
        </form>
        <p className="auth-links">
          <Link to="/">{t('auth.register.toLogin')}</Link>
        </p>
      </Card>
    </div>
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
    <div className="auth-page">
      <Card title={t('auth.forgot.title')}>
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
            <Button type="submit" loading={busy}>
              {t('auth.forgot.submit')}
            </Button>
          </form>
        )}
        <p className="auth-links">
          <Link to="/">{t('auth.register.toLogin')}</Link>
        </p>
      </Card>
    </div>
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
    <div className="auth-page">
      <Card title={t('auth.reset.title')}>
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
            <TextField
              label={t('auth.fields.newPassword')}
              hint={t('auth.register.passwordHint')}
              name="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              error={fieldError(t, error, 'newPassword')}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Button type="submit" loading={busy}>
              {t('auth.reset.submit')}
            </Button>
          </form>
        )}
      </Card>
    </div>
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
    <div className="auth-page">
      <Card title={t('auth.lock.title')}>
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
          <TextField
            label={t('auth.fields.password')}
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button type="submit" loading={busy}>
            {t('auth.lock.submit')}
          </Button>
          <Button variant="secondary" onClick={() => void signOut()}>
            {t('auth.lock.switch')}
          </Button>
        </form>
      </Card>
    </div>
  );
}
