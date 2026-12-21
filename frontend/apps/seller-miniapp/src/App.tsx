import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router';
import { KeyRound, LogOut, MessageCircle, ShieldCheck, Store, UserPlus } from 'lucide-react';
import {
  Alert,
  Brand,
  Button,
  Checkbox,
  EmptyState,
  LoadingIndicator,
  OfflineBanner,
  PasswordField,
  StatusBadge,
  TextField,
  toneFor,
} from '@telecart/ui';
import { LanguageSwitcher, useTranslation } from '@telecart/i18n';
import { ApiError, type SellerIdentity, type StoreSummaryList } from '@telecart/api-client';
import {
  bindBackButton,
  bindMainButton,
  closeTelegramApp,
  sellerStartRoute,
  telecartButtonColors,
  telegramCapabilities,
  type TelegramEnvironment,
} from '@telecart/telegram';
import { api } from './api';
import { useSellerSession } from './sessionContext';

/** Placeholder terms for development only (owner decision Q10, RD-M10; OI-057). */
export const TERMS_VERSION = 'provisional-2026-12';

function errorMessage(t: (key: string) => string, e: unknown): string {
  if (e instanceof ApiError) {
    if (e.kind === 'network') return t('errors.networkText');
    if (
      e.code &&
      ['AUTHENTICATION_FAILED', 'SELLER_ALREADY_LINKED', 'TELEGRAM_ALREADY_LINKED', 'RATE_LIMITED'].includes(
        e.code,
      )
    ) {
      return t(`errors.${e.code}`);
    }
  }
  return t('errors.genericText');
}

/** A full-screen state with an optional way out (reopen, retry, close). */
function StateScreen({
  title,
  text,
  tone = 'info',
  action,
}: {
  title: string;
  text: string;
  tone?: 'info' | 'warning' | 'danger';
  action?: React.ReactNode;
}) {
  return (
    <div className="mini-stack">
      <Alert tone={tone} title={title} action={action}>
        <p>{text}</p>
      </Alert>
    </div>
  );
}

function ReopenButton() {
  const { t } = useTranslation();
  const { webApp } = useSellerSession();
  if (!webApp?.close) return null;
  return (
    <Button variant="secondary" onClick={() => closeTelegramApp(webApp)}>
      {t('start.reopen')}
    </Button>
  );
}

/** First-time entry (FR-AUTH-020, FR-AUTH-022): create an account or connect an existing one. */
function Welcome() {
  const { t } = useTranslation();
  const { register, link, webApp } = useSellerSession();
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [accepted, setAccepted] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    setError(null);
    if (mode === 'new' && !accepted) {
      setError(t('errors.TERMS'));
      return;
    }
    setBusy(true);
    try {
      if (mode === 'new') await register(TERMS_VERSION);
      else await link(username, password);
    } catch (e) {
      setError(errorMessage(t, e));
    } finally {
      setBusy(false);
      setPassword('');
    }
  };

  // The task screen's single action may use Telegram's bottom button, in TeleCart blue (DD-07).
  const nativeButton = telegramCapabilities(webApp).mainButton;
  const enabled = mode === 'new' ? accepted : username.trim() !== '' && password !== '';
  useEffect(
    () =>
      bindMainButton(
        webApp,
        nativeButton
          ? {
              text: mode === 'new' ? t('welcome.create') : t('welcome.connect'),
              onClick: () => void submit(),
              enabled,
              loading: busy,
              ...telecartButtonColors(),
            }
          : null,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [webApp, nativeButton, mode, enabled, busy, username, password, accepted, t],
  );

  return (
    <div className="mini-stack">
      <section className="mini-intro" aria-labelledby="welcome-title">
        <span className="mini-intro__icon" aria-hidden="true">
          <Store size={24} />
        </span>
        <h1 id="welcome-title">{t('welcome.title')}</h1>
        <p>{t('welcome.text')}</p>
      </section>
      {error ? (
        <Alert tone="danger" title={t('errors.genericTitle')}>
          <p>{error}</p>
        </Alert>
      ) : null}
      {mode === 'new' ? (
        // Separate keys: React must not reuse the switch button as the other form's submit button.
        <form
          key="new"
          className="mini-card mini-form"
          onSubmit={(e) => void submit(e)}
          aria-labelledby="new-title"
        >
          <h2 id="new-title" className="mini-section-title">
            <UserPlus size={20} aria-hidden="true" /> {t('welcome.newTitle')}
          </h2>
          <p>{t('welcome.newText')}</p>
          <Checkbox
            label={t('welcome.terms', { version: TERMS_VERSION })}
            checked={accepted}
            onChange={(e) => setAccepted(e.currentTarget.checked)}
          />
          {nativeButton ? null : (
            <Button type="submit" block loading={busy}>
              {t('welcome.create')}
            </Button>
          )}
          <Button variant="ghost" onClick={() => setMode('existing')}>
            {t('welcome.useExisting')}
          </Button>
        </form>
      ) : (
        <form
          key="existing"
          className="mini-card mini-form"
          onSubmit={(e) => void submit(e)}
          aria-labelledby="existing-title"
        >
          <h2 id="existing-title" className="mini-section-title">
            <KeyRound size={20} aria-hidden="true" /> {t('welcome.existingTitle')}
          </h2>
          <p>{t('welcome.existingText')}</p>
          <TextField
            label={t('welcome.username')}
            autoComplete="username"
            autoCapitalize="none"
            required
            value={username}
            onChange={(e) => setUsername(e.currentTarget.value)}
          />
          <PasswordField
            label={t('welcome.password')}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
            showLabel={t('welcome.showPassword')}
            hideLabel={t('welcome.hidePassword')}
          />
          {nativeButton ? null : (
            <Button type="submit" block loading={busy}>
              {t('welcome.connect')}
            </Button>
          )}
          <Button variant="ghost" onClick={() => setMode('new')}>
            {t('welcome.useNew')}
          </Button>
        </form>
      )}
    </div>
  );
}

/** Loads with the seller's credential; a 401 means the session ended and the app must be reopened. */
function useSellerData<T>(load: () => Promise<T>) {
  const { expire } = useSellerSession();
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    load()
      .then((value) => active && setData(value))
      .catch((e: unknown) => {
        if (!active) return;
        if (e instanceof ApiError && e.status === 401) expire();
        else setFailed(true);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { data, failed };
}

/** Home shell: only real data from the server, no placeholder figures. */
function Home() {
  const { t } = useTranslation();
  const stores = useSellerData(() => api.seller.stores());
  const identity = useSellerData(() => api.sellerApp.identity());
  return (
    <div className="mini-stack">
      <section className="mini-intro" aria-labelledby="home-title">
        <span className="mini-intro__icon" aria-hidden="true">
          <Store size={24} />
        </span>
        <h1 id="home-title">{t('home.greeting')}</h1>
        {identity.data?.username ? <p>{identity.data.username}</p> : null}
      </section>

      <section
        className="mini-card mini-form"
        aria-labelledby="stores-title"
        aria-busy={!stores.data && !stores.failed}
      >
        <h2 id="stores-title" className="mini-section-title">
          {t('home.storesTitle')}
        </h2>
        {stores.failed ? (
          <p role="alert">{t('home.storesError')}</p>
        ) : !stores.data ? (
          <LoadingIndicator label={t('start.checking')} />
        ) : stores.data.items.length === 0 ? (
          <EmptyState headingLevel={3} icon={Store} title={t('home.storesEmpty')} />
        ) : (
          <ul className="mini-rows">
            {stores.data.items.map((s: StoreSummaryList['items'][number]) => (
              <li key={s.storeId}>
                <span className="mini-rows__name">{s.name}</span>
                <StatusBadge tone={toneFor(s.status)}>{t(`status.${s.status}`)}</StatusBadge>
              </li>
            ))}
          </ul>
        )}
        <p className="mini-muted">{t('home.storesLater')}</p>
      </section>

      <SecurityCard identity={identity.data} />
    </div>
  );
}

function SecurityCard({ identity }: { identity: SellerIdentity | null }) {
  const { t } = useTranslation();
  if (!identity) return null;
  return (
    <section className="mini-card mini-form" aria-labelledby="security-title">
      <h2 id="security-title" className="mini-section-title">
        <ShieldCheck size={20} aria-hidden="true" /> {t('home.securityTitle')}
      </h2>
      <dl className="mini-facts">
        <div>
          <dt>{t('home.password')}</dt>
          <dd>{identity.passwordSet ? t('home.passwordSet') : t('home.passwordMissing')}</dd>
        </div>
        <div>
          <dt>{t('home.email')}</dt>
          <dd>{identity.recoveryEmailVerified ? t('home.emailVerified') : t('home.emailMissing')}</dd>
        </div>
      </dl>
      {identity.recoveryEmailVerified ? null : <p>{t('home.emailNeeded')}</p>}
      <Link className="tc-button tc-button--secondary" to="/account">
        {t('home.account')}
      </Link>
    </section>
  );
}

function Account() {
  const { t } = useTranslation();
  const { signOut } = useSellerSession();
  const [busy, setBusy] = useState(false);
  return (
    <div className="mini-stack">
      <section className="mini-card mini-language" aria-labelledby="account-title">
        <h1 id="account-title">{t('account.title')}</h1>
        <LanguageSwitcher />
      </section>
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
    </div>
  );
}

function SignedIn({ startRoute }: { startRoute: string }) {
  const { t } = useTranslation();
  const { webApp } = useSellerSession();
  const location = useLocation();
  const navigate = useNavigate();
  const atHome = location.pathname === '/';

  // An allowlisted start value chooses the first screen once; it never grants access (D-22).
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    if (startRoute !== '/') void navigate(startRoute, { replace: true });
  }, [startRoute, navigate]);

  useEffect(
    () => bindBackButton(webApp, atHome ? null : () => void navigate('/')),
    [webApp, atHome, navigate],
  );
  const needsBackLink = !atHome && !telegramCapabilities(webApp).backButton;

  return (
    <>
      {needsBackLink ? (
        <Link to="/" className="mini-back">
          {t('account.back')}
        </Link>
      ) : null}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/account" element={<Account />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </>
  );
}

export function App({ telegram }: { telegram: TelegramEnvironment }) {
  const { t } = useTranslation();
  const { state, retry } = useSellerSession();
  const inside = telegram.insideTelegram;

  let content: React.ReactNode;
  switch (state.status) {
    case 'outside':
      content = <StateScreen title={t('start.outsideTitle')} text={t('start.outsideText')} action={null} />;
      break;
    case 'starting':
      content = <LoadingIndicator label={t('start.checking')} />;
      break;
    case 'not-linked':
      content = <Welcome />;
      break;
    case 'signed-in':
      content = <SignedIn startRoute={sellerStartRoute(telegram.startParam)} />;
      break;
    case 'locked':
      content = <StateScreen tone="danger" title={t('errors.lockedTitle')} text={t('errors.lockedText')} />;
      break;
    case 'failed':
      content = (
        <StateScreen
          tone="warning"
          title={t('errors.networkTitle')}
          text={t('errors.networkText')}
          action={<Button onClick={retry}>{t('start.retry')}</Button>}
        />
      );
      break;
    case 'signed-out':
      content = (
        <StateScreen
          title={t('account.signedOutTitle')}
          text={t('account.signedOutText')}
          action={<ReopenButton />}
        />
      );
      break;
    default:
      content = (
        <StateScreen
          tone="warning"
          title={t('errors.expiredTitle')}
          text={t('errors.expiredText')}
          action={<ReopenButton />}
        />
      );
  }

  return (
    <div className="mini-shell">
      {inside ? null : (
        <header className="mini-header">
          <span className="mini-header__brand" aria-label={t('appName')}>
            <Brand size={30} />
          </span>
          <LanguageSwitcher />
        </header>
      )}
      <main className="mini-main" id="main">
        <OfflineBanner title={t('common:offline.title')}>
          <p>{t('common:offline.text')}</p>
        </OfflineBanner>
        {content}
      </main>
      <footer className="mini-footer">
        <MessageCircle size={14} aria-hidden="true" /> {t('footer')}
      </footer>
    </div>
  );
}
