import { useState, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router';
import {
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  Store,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  AuthLayout,
  Avatar,
  Brand,
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  LoadingIndicator,
} from '@telecart/ui';
import { LanguageSwitcher, useTranslation } from '@telecart/i18n';
import { ServiceStatus } from './ServiceStatus';
import { AuthProvider } from './auth/AuthContext';
import { useAuth } from './auth/useAuth';
import {
  ForgotPasswordPage,
  LockScreen,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from './auth/pages';
import { SecurityPage } from './auth/SecurityPage';
import { VerificationPage } from './stores/VerificationPage';
import { StoresPage } from './stores/StoresPage';
import { StorePage } from './stores/StorePage';
import { StoreSwitcher } from './stores/StoreSwitcher';
import { ProductsEntry } from './stores/ProductsEntry';

const NAV: ReadonlyArray<{ to: string; key: string; icon: LucideIcon; planned?: boolean }> = [
  { to: '/', key: 'overview', icon: LayoutDashboard },
  { to: '/stores', key: 'stores', icon: Store },
  { to: '/verification', key: 'verification', icon: BadgeCheck },
  { to: '/orders', key: 'orders', icon: ClipboardList, planned: true },
  { to: '/products', key: 'products', icon: Package },
  { to: '/settings', key: 'settings', icon: Settings, planned: true },
  { to: '/settings/security', key: 'security', icon: ShieldCheck },
];

function Overview() {
  const { t } = useTranslation();
  const { session } = useAuth();
  return (
    <div className="tc-stack tc-stack--lg">
      <header className="tc-page-header">
        <span className="tc-page-header__eyebrow">{t('page.overviewTitle')}</span>
        <h1>{t('page.welcome', { username: session?.username ?? '' })}</h1>
        <p className="tc-page-header__description">{t('page.welcomeText')}</p>
      </header>
      <div className="dash-grid">
        <Card title={t('page.accountTitle')} icon={ShieldCheck} subtitle={t('page.accountText')}>
          <ul className="dash-checklist">
            <li>
              <CheckCircle2 size={18} aria-hidden="true" className="dash-checklist__done" />
              <span>{t('page.checkAccount')}</span>
            </li>
            <li>
              {session?.emailVerified ? (
                <CheckCircle2 size={18} aria-hidden="true" className="dash-checklist__done" />
              ) : (
                <span className="dash-checklist__todo" aria-hidden="true" />
              )}
              <span>{session?.emailVerified ? t('page.checkEmailDone') : t('page.checkEmail')}</span>
            </li>
          </ul>
          <Link className="dash-card-link" to="/settings/security">
            {t('page.manageSecurity')}
          </Link>
        </Card>
        <Card title={t('page.onboardingTitle')} icon={BadgeCheck} subtitle={t('page.onboardingText')}>
          <Link className="dash-card-link" to="/verification">
            {t('page.openVerification')}
          </Link>
        </Card>
        <Card title={t('page.storesTitle')} icon={Store} subtitle={t('page.storesText')}>
          <Link className="dash-card-link" to="/stores">
            {t('page.openStores')}
          </Link>
        </Card>
      </div>
      <section className="dash-system" aria-label={t('page.systemTitle')}>
        <ServiceStatus />
        <p className="app-muted">{t('foundation.notice')}</p>
      </section>
    </div>
  );
}

function Planned({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation();
  return (
    <div className="tc-card">
      <EmptyState title={t(titleKey)} icon={Store}>
        <p>{t('page.notBuilt')}</p>
      </EmptyState>
    </div>
  );
}

function PublicShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <AuthLayout
      brand={<Brand suffix={t('brandSuffix')} />}
      top={<LanguageSwitcher />}
      panel={
        <div>
          <h2 className="tc-auth__panel-title">{t('panel.title')}</h2>
          <ul className="tc-auth__panel-points">
            <li>
              <Store size={20} aria-hidden="true" />
              <span>{t('panel.point1')}</span>
            </li>
            <li>
              <ShieldCheck size={20} aria-hidden="true" />
              <span>{t('panel.point2')}</span>
            </li>
            <li>
              <ClipboardList size={20} aria-hidden="true" />
              <span>{t('panel.point3')}</span>
            </li>
          </ul>
          <p className="tc-auth__panel-note">{t('panel.note')}</p>
        </div>
      }
    >
      {children}
    </AuthLayout>
  );
}

/** Routes reachable without a session (TD-016): sign-in, registration and recovery. */
function AnonymousRoutes() {
  return (
    <Routes>
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="*" element={<LoginPage />} />
    </Routes>
  );
}

function Gate() {
  const { t } = useTranslation();
  const { status, refresh } = useAuth();
  if (status === 'loading') {
    return (
      <PublicShell>
        <LoadingIndicator label={t('auth.common.loading')} />
      </PublicShell>
    );
  }
  if (status === 'unavailable') {
    return (
      <PublicShell>
        <div className="tc-auth__form">
          <ErrorMessage
            title={t('auth.errors.NETWORK')}
            action={<Button onClick={() => void refresh()}>{t('auth.common.retry')}</Button>}
          />
        </div>
      </PublicShell>
    );
  }
  if (status === 'locked') {
    return (
      <PublicShell>
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="*" element={<LockScreen />} />
        </Routes>
      </PublicShell>
    );
  }
  if (status === 'anonymous') {
    return (
      <PublicShell>
        <AnonymousRoutes />
      </PublicShell>
    );
  }
  return <Dashboard />;
}

export function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}

function Dashboard() {
  const { t } = useTranslation();
  const { session, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <div className="dash-shell" data-app="seller">
      <header className="dash-header">
        <Button
          variant="ghost"
          className="dash-menu-toggle"
          icon={menuOpen ? X : Menu}
          aria-expanded={menuOpen}
          aria-controls="dash-nav"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="dash-btn-label">{t('page.menu')}</span>
        </Button>
        <Link to="/" className="dash-brand" aria-label={t('appName')}>
          <Brand suffix={t('brandSuffix')} />
        </Link>
        <div className="dash-header__actions">
          <StoreSwitcher />
          <LanguageSwitcher />
          <span className="dash-account">
            <Avatar name={session?.username} size={34} />
            <span className="dash-user">{session?.username}</span>
          </span>
          <Button
            variant="secondary"
            size="sm"
            icon={LogOut}
            onClick={() => void signOut().then(() => navigate('/'))}
          >
            <span className="dash-btn-label">{t('auth.common.signOut')}</span>
          </Button>
        </div>
      </header>
      <nav
        id="dash-nav"
        className={`dash-nav${menuOpen ? ' dash-nav--open' : ''}`}
        aria-label={t('page.navigation')}
      >
        <div className="dash-nav__brand">
          <Brand suffix={t('brandSuffix')} />
        </div>
        <ul>
          {NAV.map(({ to, key, icon: Icon, planned }) => (
            <li key={to}>
              <NavLink to={to} end onClick={() => setMenuOpen(false)}>
                <Icon size={18} aria-hidden="true" />
                <span>{t(`nav.${key}`)}</span>
                {planned ? <span className="dash-nav__soon">{t('page.soon')}</span> : null}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="dash-main" id="main">
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/settings/security" element={<SecurityPage />} />
          <Route path="/verification" element={<VerificationPage />} />
          <Route path="/stores" element={<StoresPage />} />
          <Route path="/stores/:storeId/*" element={<StorePage />} />
          <Route path="/products" element={<ProductsEntry />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          {NAV.filter((item) => item.planned).map((item) => (
            <Route key={item.to} path={item.to} element={<Planned titleKey={`nav.${item.key}`} />} />
          ))}
          <Route path="*" element={<EmptyState title={t('error.pageNotFound')} />} />
        </Routes>
      </main>
    </div>
  );
}
