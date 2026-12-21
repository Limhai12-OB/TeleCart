import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router';
import { Home, KeyRound, MessageCircle, Settings2, Store, UserPlus, UserRound } from 'lucide-react';
import {
  Alert,
  Brand,
  Button,
  Checkbox,
  LoadingIndicator,
  OfflineBanner,
  PasswordField,
  TextField,
} from '@telecart/ui';
import { LanguageSwitcher, useTranslation } from '@telecart/i18n';
import { ApiError } from '@telecart/api-client';
import {
  bindBackButton,
  bindMainButton,
  sellerStartRoute,
  telecartButtonColors,
  telegramCapabilities,
  type TelegramEnvironment,
} from '@telecart/telegram';
import { useSellerSession } from './sessionContext';
import { ReopenButton, StateScreen } from './shared';
import { errorMessage } from './lib';
import { ReauthProvider } from './reauth';
import { StoreProvider } from './stores/StoreContext';
import { useStores } from './stores/storeState';
import { Dashboard } from './stores/Dashboard';
import { CreateStore } from './stores/CreateStore';
import { StoreProfile } from './stores/StoreProfile';
import { Payments } from './stores/Payments';
import { Fulfillment } from './stores/Fulfillment';
import { Policies } from './stores/Policies';
import { Share } from './stores/Share';
import { AccountPage } from './account/AccountPage';
import { Verification } from './account/Verification';

/** Placeholder terms for development only (owner decision Q10, RD-M10; OI-057). */
export const TERMS_VERSION = 'provisional-2026-12';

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
      if (e instanceof ApiError && e.code === 'TELEGRAM_IDENTITY_HAS_ACCOUNT') {
        // RD-N03: this Telegram account is already verified for a seller account: connect it instead.
        setMode('existing');
      }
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

/** Store settings section: only screens that work (catalog and stock come with PROMPT-014C). */
function StoreSettings() {
  const { t } = useTranslation();
  const items = [
    { to: '/store/profile', key: 'profile' },
    { to: '/store/payments', key: 'payments' },
    { to: '/store/delivery', key: 'delivery' },
    { to: '/store/policies', key: 'policies' },
    { to: '/store/share', key: 'share' },
  ];
  return (
    <div className="mini-stack">
      <section className="mini-intro">
        <span className="mini-intro__icon" aria-hidden="true">
          <Settings2 size={24} />
        </span>
        <h1>{t('nav.store')}</h1>
        <p>{t('nav.storeText')}</p>
      </section>
      <nav className="mini-card" aria-label={t('nav.store')}>
        <ul className="mini-links">
          {items.map((i) => (
            <li key={i.to}>
              <Link to={i.to}>
                <span>{t(`nav.${i.key}`)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <p className="mini-muted">{t('nav.catalogLater')}</p>
    </div>
  );
}

/** Top-level screens only: task screens use Telegram's back button, so no bar covers their actions. */
const TAB_SCREENS = new Set(['/', '/store', '/account']);

function BottomNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { current } = useStores();
  if (!TAB_SCREENS.has(pathname)) return null;
  const tabs = [
    { to: '/', icon: Home, label: t('nav.home'), end: true },
    // Store settings exist only once there is a store (no destination that does nothing).
    ...(current ? [{ to: '/store', icon: Store, label: t('nav.store'), end: true }] : []),
    { to: '/account', icon: UserRound, label: t('nav.account'), end: true },
  ];
  return (
    <nav className={tabs.length === 2 ? 'mini-tabs mini-tabs--two' : 'mini-tabs'} aria-label={t('nav.label')}>
      {tabs.map(({ to, icon: Icon, label, end }) => (
        <NavLink key={to} to={to} end={end} className="mini-tabs__item">
          <Icon size={22} aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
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

  // Back goes one level up: a store or account page returns to its section, a section to home.
  const parent = location.pathname.startsWith('/store/')
    ? '/store'
    : location.pathname === '/account/verification'
      ? '/account'
      : '/';
  useEffect(
    () => bindBackButton(webApp, atHome ? null : () => void navigate(parent)),
    [webApp, atHome, navigate, parent],
  );
  const needsBackLink = !atHome && !telegramCapabilities(webApp).backButton;

  return (
    <>
      {needsBackLink ? (
        <Link to={parent} className="mini-back">
          {parent === '/store'
            ? t('nav.backStore')
            : parent === '/account'
              ? t('nav.backAccount')
              : t('account.back')}
        </Link>
      ) : null}
      <ReauthProvider>
        <StoreProvider>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/stores/new" element={<CreateStore />} />
            <Route path="/store" element={<StoreSettings />} />
            <Route path="/store/profile" element={<StoreProfile />} />
            <Route path="/store/payments" element={<Payments />} />
            <Route path="/store/delivery" element={<Fulfillment />} />
            <Route path="/store/policies" element={<Policies />} />
            <Route path="/store/share" element={<Share />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/account/verification" element={<Verification />} />
            <Route path="*" element={<Dashboard />} />
          </Routes>
          <BottomNav />
        </StoreProvider>
      </ReauthProvider>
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
