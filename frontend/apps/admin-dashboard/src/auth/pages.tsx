import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Smartphone } from 'lucide-react';
import {
  Alert,
  Button,
  Checkbox,
  ErrorMessage,
  LoadingIndicator,
  PasswordField,
  TextField,
  useFocusReturn,
  useMounted,
} from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import { ApiError, type MfaEnrolment } from '@telecart/api-client';
import { api } from '../api';
import { useAdminAuth } from './useAdminAuth';
import { errorText } from './errors';

/** Sign-in progress: password first, then the authenticator. Never shows "signed in" early. */
function Steps({ current }: { current: 1 | 2 }) {
  const { t } = useTranslation();
  return (
    <ol className="admin-steps" aria-label={t('auth.steps.label')}>
      <li data-state={current > 1 ? 'done' : 'current'} aria-current={current === 1 ? 'step' : undefined}>
        <span className="admin-steps__dot" aria-hidden="true">
          {current > 1 ? <Check size={14} /> : '1'}
        </span>
        {t('auth.steps.password')}
      </li>
      <li data-state={current === 2 ? 'current' : 'todo'} aria-current={current === 2 ? 'step' : undefined}>
        <span className="admin-steps__dot" aria-hidden="true">
          2
        </span>
        {t('auth.steps.authenticator')}
      </li>
    </ol>
  );
}

function AuthForm({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="tc-auth__form">
      <div className="tc-auth__heading">
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {children}
    </div>
  );
}

/** Copies only on an explicit click; nothing is stored. */
function CopyButton({ value, label, copiedLabel }: { value: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      size="sm"
      icon={copied ? Check : Copy}
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => setCopied(true));
      }}
    >
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </Button>
  );
}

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
    <AuthForm title={t('auth.login.title')} subtitle={t('auth.login.subtitle')}>
      <Steps current={1} />
      <form className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
        {error ? <ErrorMessage title={errorText(t, error)} /> : null}
        <TextField
          label={t('auth.fields.username')}
          autoComplete="username"
          autoCapitalize="none"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
        <PasswordField
          label={t('auth.fields.password')}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          showLabel={t('auth.common.showPassword')}
          hideLabel={t('auth.common.hidePassword')}
          required
        />
        <Button type="submit" loading={busy} block>
          {t('auth.login.submit')}
        </Button>
      </form>
      <p className="app-muted">{t('auth.login.noRegistration')}</p>
    </AuthForm>
  );
}

/** TOTP code or a recovery code; used for sign-in and for step-up. */
export function MfaForm({ onVerified, compact = false }: { onVerified?: () => void; compact?: boolean }) {
  const { t } = useTranslation();
  const { apply, handleAuthError } = useAdminAuth();
  const [code, setCode] = useState('');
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
      const next = await api.admin.verifyMfa(code);
      // Cancelled or signed out meanwhile: a late answer never brings the session back on screen.
      if (!mounted.current) return;
      apply(next);
      setCode('');
      onVerified?.();
    } catch (e) {
      if (!mounted.current) return;
      setCode('');
      if (e instanceof ApiError && e.code !== 'AUTHENTICATION_FAILED' && handleAuthError(e)) return;
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  // In the step-up dialog the code field receives focus when the dialog opens (UI-030).
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (compact) form.current?.querySelector<HTMLInputElement>('input')?.focus();
  }, [compact]);

  return (
    <form ref={form} className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
      {!compact ? <p className="app-muted">{t('auth.mfa.intro')}</p> : null}
      {error ? <ErrorMessage title={errorText(t, error)} /> : null}
      <TextField
        label={t('auth.fields.code')}
        hint={t('auth.mfa.hint')}
        autoComplete="one-time-code"
        autoCapitalize="characters"
        spellCheck={false}
        variant="code"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        required
      />
      <Button type="submit" loading={busy} block={!compact}>
        {t('auth.mfa.submit')}
      </Button>
    </form>
  );
}

export function MfaChallengePage() {
  const { t } = useTranslation();
  const { signOut } = useAdminAuth();
  return (
    <AuthForm title={t('auth.mfa.title')}>
      <Steps current={2} />
      <MfaForm />
      <Button variant="ghost" onClick={() => void signOut()}>
        {t('auth.common.cancel')}
      </Button>
    </AuthForm>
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
  const [attempt, setAttempt] = useState(0);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const mounted = useMounted();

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
  }, [handleAuthError, attempt]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const next = await api.admin.confirmEnrolment(code);
      if (mounted.current) apply(next);
    } catch (e) {
      if (!mounted.current) return;
      setCode('');
      if (e instanceof ApiError && e.code !== 'AUTHENTICATION_FAILED' && handleAuthError(e)) return;
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const secret = enrolment ? secretOf(enrolment.otpauthUri) : '';
  return (
    <AuthForm title={t('auth.enrol.title')} subtitle={t('auth.enrol.intro')}>
      <Steps current={2} />
      {error ? (
        <ErrorMessage
          title={errorText(t, error)}
          action={
            enrolment ? undefined : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setError(null);
                  setAttempt((n) => n + 1);
                }}
              >
                {t('auth.common.retry')}
              </Button>
            )
          }
        />
      ) : null}
      {!enrolment || !qr ? (
        error ? null : (
          <LoadingIndicator label={t('auth.common.loading')} />
        )
      ) : (
        <ol className="admin-setup">
          <li>
            <span className="admin-setup__title">
              <Smartphone size={18} aria-hidden="true" />
              {t('auth.enrol.step1')}
            </span>
          </li>
          <li>
            <span className="admin-setup__title">{t('auth.enrol.step2')}</span>
            <div className="admin-qr">
              <img src={qr} alt={t('auth.enrol.qrAlt')} width={200} height={200} />
            </div>
            <details className="admin-manual">
              <summary>{t('auth.enrol.manual')}</summary>
              <code className="admin-secret" aria-label={t('auth.enrol.secretLabel')}>
                {secret.replace(/(.{4})/g, '$1 ').trim()}
              </code>
              <CopyButton
                value={secret}
                label={t('auth.enrol.copyKey')}
                copiedLabel={t('auth.common.copied')}
              />
            </details>
          </li>
          <li>
            <span className="admin-setup__title">{t('auth.enrol.step3')}</span>
            <form className="tc-stack" onSubmit={(e) => void submit(e)} noValidate>
              <TextField
                label={t('auth.fields.totp')}
                autoComplete="one-time-code"
                inputMode="numeric"
                maxLength={6}
                variant="code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                required
              />
              <Button type="submit" loading={busy} block>
                {t('auth.enrol.submit')}
              </Button>
            </form>
          </li>
        </ol>
      )}
      <Button variant="ghost" onClick={() => void signOut()}>
        {t('auth.common.cancel')}
      </Button>
    </AuthForm>
  );
}

export function RecoveryCodesNotice({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState(false);
  return (
    <AuthForm title={t('auth.codes.title')} subtitle={t('auth.codes.intro')}>
      <Alert tone="warning" title={t('auth.codes.onceTitle')}>
        <p>{t('auth.codes.onceText')}</p>
      </Alert>
      <ol className="auth-codes">
        {codes.map((c) => (
          <li key={c}>
            <code>{c}</code>
          </li>
        ))}
      </ol>
      <div className="tc-row">
        <CopyButton
          value={codes.join('\n')}
          label={t('auth.codes.copy')}
          copiedLabel={t('auth.common.copied')}
        />
      </div>
      <Checkbox checked={saved} onChange={(e) => setSaved(e.target.checked)} label={t('auth.codes.saved')} />
      <Button disabled={!saved} onClick={onDone} block>
        {t('auth.codes.continue')}
      </Button>
    </AuthForm>
  );
}

/**
 * The server did not confirm the sign-out (network or server error). The page says so instead of
 * showing the sign-in page, and shows nothing private until the sign-out works.
 */
export function SignOutUnconfirmed() {
  const { t } = useTranslation();
  const { signOut, refresh } = useAdminAuth();
  const [busy, setBusy] = useState(false);
  const keepFocus = useFocusReturn(busy);
  return (
    <AuthForm title={t('auth.signOut.title')}>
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
    </AuthForm>
  );
}
