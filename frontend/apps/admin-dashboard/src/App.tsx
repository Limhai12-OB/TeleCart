import { useState, type ReactNode } from 'react';
import { NavLink, Route, Routes, useNavigate } from 'react-router';
import { Button, Card, EmptyState, ErrorMessage, LoadingIndicator } from '@telecart/ui';
import { LanguageSwitcher, useTranslation } from '@telecart/i18n';
import { ServiceStatus } from './ServiceStatus';
import { AdminAuthProvider } from './auth/AdminAuthProvider';
import { useAdminAuth } from './auth/useAdminAuth';
import {
  AdminLoginPage,
  AdminSecurityPage,
  EnrolmentPage,
  MfaChallengePage,
  RecoveryCodesNotice,
} from './auth/pages';

const NAV = [
  { to: '/', key: 'overview' },
  { to: '/verification', key: 'verification' },
  { to: '/stores', key: 'stores' },
  { to: '/audit', key: 'audit' },
  { to: '/security', key: 'security' },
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
    <div className="auth-shell" data-app="admin">
      <header className="dash-header">
        <span className="app-brand">{t('appName')}</span>
        <LanguageSwitcher />
      </header>
      <main id="main">{children}</main>
    </div>
  );
}

function Gate() {
  const { t } = useTranslation();
  const { status, refresh, newRecoveryCodes, acknowledgeRecoveryCodes } = useAdminAuth();
  if (newRecoveryCodes) {
    return (
      <PublicShell>
        <RecoveryCodesNotice codes={newRecoveryCodes} onDone={acknowledgeRecoveryCodes} />
      </PublicShell>
    );
  }
  switch (status) {
    case 'loading':
      return (
        <PublicShell>
          <LoadingIndicator label={t('auth.common.loading')} />
        </PublicShell>
      );
    case 'unavailable':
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
    case 'anonymous':
      return (
        <PublicShell>
          <AdminLoginPage />
        </PublicShell>
      );
    case 'mfa':
      return (
        <PublicShell>
          <MfaChallengePage />
        </PublicShell>
      );
    case 'enrolment':
      return (
        <PublicShell>
          <EnrolmentPage />
        </PublicShell>
      );
    default:
      return <Dashboard />;
  }
}

export function App() {
  return (
    <AdminAuthProvider>
      <Gate />
    </AdminAuthProvider>
  );
}

function Dashboard() {
  const { t } = useTranslation();
  const { state, signOut } = useAdminAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <div className="dash-shell" data-app="admin">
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
        <span className="dash-user">{state?.username}</span>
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
          <Route path="/security" element={<AdminSecurityPage />} />
          {NAV.filter((item) => item.to !== '/' && item.to !== '/security').map((item) => (
            <Route key={item.to} path={item.to} element={<Planned titleKey={`nav.${item.key}`} />} />
          ))}
          <Route path="*" element={<EmptyState title={t('error.pageNotFound')} />} />
        </Routes>
      </main>
    </div>
  );
}
