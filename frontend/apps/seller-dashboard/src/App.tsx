import { useState, type ReactNode } from 'react';
import { NavLink, Route, Routes, useNavigate } from 'react-router';
import { Button, Card, EmptyState, ErrorMessage, LoadingIndicator } from '@telecart/ui';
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

const NAV = [
  { to: '/', key: 'overview' },
  { to: '/orders', key: 'orders' },
  { to: '/products', key: 'products' },
  { to: '/settings', key: 'settings' },
  { to: '/settings/security', key: 'security' },
] as const;

function Overview() {
  const { t } = useTranslation();
  return (
    <div className="tc-stack">
      <h1>{t('page.overviewTitle')}</h1>
      <Card>
        <ServiceStatus />
        <p className="app-muted">{t('foundation.notice')}</p>
      </Card>
    </div>
  );
}

function Planned({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation();
  return (
    <EmptyState title={t(titleKey)}>
      <p>{t('page.notBuilt')}</p>
    </EmptyState>
  );
}

function PublicShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="auth-shell" data-app="seller">
      <header className="dash-header">
        <span className="app-brand">{t('appName')}</span>
        <LanguageSwitcher />
      </header>
      <main id="main">{children}</main>
    </div>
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
        <div className="auth-page">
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
          variant="secondary"
          className="dash-menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="dash-nav"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {t('page.menu')}
        </Button>
        <span className="app-brand">{t('appName')}</span>
        <LanguageSwitcher />
        <span className="dash-user">{session?.username}</span>
        <Button variant="secondary" onClick={() => void signOut().then(() => navigate('/'))}>
          {t('auth.common.signOut')}
        </Button>
      </header>
      <nav
        id="dash-nav"
        className={`dash-nav${menuOpen ? ' dash-nav--open' : ''}`}
        aria-label={t('page.navigation')}
      >
        <ul>
          {NAV.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} end onClick={() => setMenuOpen(false)}>
                {t(`nav.${item.key}`)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="dash-main" id="main">
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/settings/security" element={<SecurityPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          {NAV.filter((item) => item.to !== '/' && item.to !== '/settings/security').map((item) => (
            <Route key={item.to} path={item.to} element={<Planned titleKey={`nav.${item.key}`} />} />
          ))}
          <Route path="*" element={<EmptyState title={t('error.pageNotFound')} />} />
        </Routes>
      </main>
    </div>
  );
}
