import { useEffect, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { Button, Card, ErrorMessage, LoadingIndicator, TextField } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import { ApiError, type MfaEnrolment } from '@telecart/api-client';
import { api } from '../api';
import { useAdminAuth } from './useAdminAuth';
import { errorText } from './errors';

export function AdminLoginPage() {
  const { t } = useTranslation();
  const { apply } = useAdminAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      apply(await api.admin.login(username, password));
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
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <TextField
            label={t('auth.fields.password')}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button type="submit" loading={busy}>
            {t('auth.login.submit')}
          </Button>
        </form>
        <p className="app-muted">{t('auth.login.noRegistration')}</p>
      </Card>
    </div>
  );
}

/** TOTP code or a recovery code; used for sign-in and for step-up. */
export function MfaForm({ onVerified, compact = false }: { onVerified?: () => void; compact?: boolean }) {
  const { t } = useTranslation();
  const { apply, handleAuthError } = useAdminAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      apply(await api.admin.verifyMfa(code));
      setCode('');
      onVerified?.();
    } catch (e) {
      setCode('');
      if (e instanceof ApiError && e.code !== 'AUTHENTICATION_FAILED' && handleAuthError(e)) return;
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
      {!compact ? <p>{t('auth.mfa.intro')}</p> : null}
      {error ? <ErrorMessage title={errorText(t, error)} /> : null}
      <TextField
        label={t('auth.fields.code')}
        hint={t('auth.mfa.hint')}
        autoComplete="one-time-code"
        inputMode="text"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        required
      />
      <Button type="submit" loading={busy}>
        {t('auth.mfa.submit')}
      </Button>
    </form>
  );
}

export function MfaChallengePage() {
  const { t } = useTranslation();
  const { signOut } = useAdminAuth();
  return (
    <div className="auth-page">
      <Card title={t('auth.mfa.title')}>
        <MfaForm />
        <Button variant="secondary" onClick={() => void signOut()}>
          {t('auth.common.cancel')}
        </Button>
      </Card>
    </div>
  );
}

function secretOf(uri: string): string {
  return new URL(uri).searchParams.get('secret') ?? '';
}

export function EnrolmentPage() {
  const { t } = useTranslation();
  const { apply, handleAuthError, signOut } = useAdminAuth();
  const [enrolment, setEnrolment] = useState<MfaEnrolment | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;
    api.admin
      .startEnrolment()
      .then(async (e) => {
        const image = await QRCode.toDataURL(e.otpauthUri, {
          errorCorrectionLevel: 'M',
          margin: 1,
          width: 220,
        });
        if (!active) return;
        setEnrolment(e);
        setQr(image);
      })
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [handleAuthError]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      apply(await api.admin.confirmEnrolment(code));
    } catch (e) {
      setCode('');
      if (e instanceof ApiError && e.code !== 'AUTHENTICATION_FAILED' && handleAuthError(e)) return;
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <Card title={t('auth.enrol.title')}>
        <div className="tc-stack">
          <p>{t('auth.enrol.intro')}</p>
          {error ? <ErrorMessage title={errorText(t, error)} /> : null}
          {!enrolment || !qr ? (
            error ? null : (
              <LoadingIndicator label={t('auth.common.loading')} />
            )
          ) : (
            <>
              <img src={qr} alt={t('auth.enrol.qrAlt')} width={220} height={220} className="auth-qr" />
              <p className="app-muted">{t('auth.enrol.manual')}</p>
              <code className="auth-secret" aria-label={t('auth.enrol.secretLabel')}>
                {secretOf(enrolment.otpauthUri)
                  .replace(/(.{4})/g, '$1 ')
                  .trim()}
              </code>
              <form className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
                <TextField
                  label={t('auth.fields.totp')}
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                />
                <Button type="submit" loading={busy}>
                  {t('auth.enrol.submit')}
                </Button>
              </form>
            </>
          )}
          <Button variant="secondary" onClick={() => void signOut()}>
            {t('auth.common.cancel')}
          </Button>
        </div>
      </Card>
    </div>
  );
}

export function RecoveryCodesNotice({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState(false);
  return (
    <div className="auth-page">
      <Card title={t('auth.codes.title')}>
        <div className="tc-stack">
          <p>{t('auth.codes.intro')}</p>
          <ol className="auth-codes">
            {codes.map((c) => (
              <li key={c}>
                <code>{c}</code>
              </li>
            ))}
          </ol>
          <label className="auth-check">
            <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
            {t('auth.codes.saved')}
          </label>
          <Button disabled={!saved} onClick={onDone}>
            {t('auth.codes.continue')}
          </Button>
        </div>
      </Card>
    </div>
  );
}

export function AdminSecurityPage() {
  const { t } = useTranslation();
  const { state, handleAuthError } = useAdminAuth();
  const [codes, setCodes] = useState<string[] | null>(null);
  const [stepUp, setStepUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function regenerate() {
    setBusy(true);
    setError(null);
    try {
      setCodes((await api.admin.regenerateRecoveryCodes()).recoveryCodes);
      setStepUp(false);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'MFA_STEP_UP_REQUIRED') setStepUp(true);
      else if (!handleAuthError(e)) setError(e);
    } finally {
      setBusy(false);
    }
  }

  if (codes) return <RecoveryCodesNotice codes={codes} onDone={() => setCodes(null)} />;
  return (
    <div className="tc-stack">
      <h1>{t('auth.security.title')}</h1>
      {error ? <ErrorMessage title={errorText(t, error)} /> : null}
      <Card title={t('auth.security.recoveryCodes')}>
        <p>{t('auth.security.remaining', { count: state?.recoveryCodesRemaining ?? 0 })}</p>
        {stepUp ? (
          <section className="tc-stack" aria-labelledby="stepup-title">
            <h3 id="stepup-title">{t('auth.security.stepUp')}</h3>
            <MfaForm compact onVerified={() => void regenerate()} />
          </section>
        ) : (
          <Button variant="secondary" loading={busy} onClick={() => void regenerate()}>
            {t('auth.security.regenerate')}
          </Button>
        )}
      </Card>
    </div>
  );
}
