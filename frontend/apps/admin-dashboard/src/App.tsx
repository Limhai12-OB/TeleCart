import { useState, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router';
import {
  BadgeCheck,
  FileCheck2,
  FileSearch,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  ShieldCheck,
  Store,
  UserCheck,
  Users,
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
  StatusBadge,
} from '@telecart/ui';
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
import { VerificationReviewPage } from './admin/VerificationReviewPage';
import { SellersAdminPage } from './admin/SellersAdminPage';
import { StoresAdminPage } from './admin/StoresAdminPage';
import { PaymentReviewsPage } from './admin/PaymentReviewsPage';

const NAV: ReadonlyArray<{ to: string; key: string; icon: LucideIcon; planned?: boolean }> = [
  { to: '/', key: 'overview', icon: LayoutDashboard },
  { to: '/verification', key: 'verification', icon: UserCheck },
  { to: '/sellers', key: 'sellers', icon: Users },
  { to: '/stores', key: 'stores', icon: Store },
  { to: '/payment-reviews', key: 'payments', icon: FileCheck2 },
  { to: '/audit', key: 'audit', icon: FileSearch, planned: true },
  { to: '/security', key: 'security', icon: ShieldCheck },
];

function Overview() {
  const { t } = useTranslation();
  const { state } = useAdminAuth();
  return (
    <div className="tc-stack tc-stack--lg">
      <header className="tc-page-header">
        <span className="tc-page-header__eyebrow">{t('page.overviewTitle')}</span>
        <h1>{t('page.welcome', { username: state?.username ?? '' })}</h1>
        <p className="tc-page-header__description">{t('page.welcomeText')}</p>
      </header>
      <div className="admin-grid">
        <Card title={t('page.sessionTitle')} icon={BadgeCheck} subtitle={t('page.sessionText')}>
          <StatusBadge tone="success">{t('page.mfaVerified')}</StatusBadge>
        </Card>
        <Card title={t('page.toolsTitle')} icon={LockKeyhole} subtitle={t('page.toolsText')}>
          <div className="tc-stack tc-stack--sm">
            <Link className="dash-card-link" to="/verification">
              {t('nav.verification')}
            </Link>
            <Link className="dash-card-link" to="/payment-reviews">
              {t('nav.payments')}
            </Link>
          </div>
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
      <EmptyState title={t(titleKey)} icon={LockKeyhole}>
        <p>{t('page.notBuilt')}</p>
      </EmptyState>
    </div>
  );
}

function PublicShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <AuthLayout
      tone="secure"
      brand={<Brand suffix={t('brandSuffix')} />}
      top={<LanguageSwitcher />}
      panel={
        <div>
          <h2 className="tc-auth__panel-title">{t('panel.title')}</h2>
          <ul className="tc-auth__panel-points">
            <li>
              <ShieldCheck size={20} aria-hidden="true" />
              <span>{t('panel.point1')}</span>
            </li>
            <li>
              <LockKeyhole size={20} aria-hidden="true" />
              <span>{t('panel.point2')}</span>
            </li>
            <li>
              <FileSearch size={20} aria-hidden="true" />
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
          <div className="tc-auth__form">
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
    <div className="dash-shell admin-shell" data-app="admin">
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
          <LanguageSwitcher />
          <span className="dash-account">
            <Avatar name={state?.username} size={34} />
            <span className="dash-user">{state?.username}</span>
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
          <Route path="/security" element={<AdminSecurityPage />} />
          <Route path="/verification" element={<VerificationReviewPage />} />
          <Route path="/sellers" element={<SellersAdminPage />} />
          <Route path="/stores" element={<StoresAdminPage />} />
          <Route path="/payment-reviews" element={<PaymentReviewsPage />} />
          {NAV.filter((item) => item.planned).map((item) => (
            <Route key={item.to} path={item.to} element={<Planned titleKey={`nav.${item.key}`} />} />
          ))}
          <Route path="*" element={<EmptyState title={t('error.pageNotFound')} />} />
        </Routes>
      </main>
    </div>
  );
}
