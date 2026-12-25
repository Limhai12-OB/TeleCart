import { useCallback, useState, type ReactNode } from 'react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router';
import {
  CalendarDays,
  ChevronRight,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Siren,
  Store,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { PaymentConfigReview, VerificationSubmission } from '@telecart/api-client';
import {
  AppShell,
  Avatar,
  Brand,
  BrandMark,
  Button,
  EmptyState,
  ErrorMessage,
  LoadingIndicator,
  NavItem,
  OfflineBanner,
} from '@telecart/ui';
import { LanguageSwitcher, useTranslation } from '@telecart/i18n';
import { api } from './api';
import { ServiceStatus } from './ServiceStatus';
import { AdminAuthProvider } from './auth/AdminAuthProvider';
import { useAdminAuth } from './auth/useAdminAuth';
import {
  AdminLoginPage,
  EnrolmentPage,
  MfaChallengePage,
  RecoveryCodesNotice,
  SignOutUnconfirmed,
} from './auth/pages';
import { AdminSecurityPage } from './auth/SecurityPage';
import { VerificationReviewPage } from './admin/VerificationReviewPage';
import { SellersAdminPage } from './admin/SellersAdminPage';
import { StoresAdminPage } from './admin/StoresAdminPage';
import { PaymentReviewsPage } from './admin/PaymentReviewsPage';
import { EscalationsPage } from './admin/EscalationsPage';
import { HolidaysPage } from './admin/HolidaysPage';
import { useAdminList } from './admin/useAdminList';

/** Only built destinations (UX-10). Audit history, moderation and legal records are not built (OI-070). */
const NAV: ReadonlyArray<{ to: string; key: string; icon: LucideIcon }> = [
  { to: '/', key: 'overview', icon: LayoutDashboard },
  { to: '/verification', key: 'verification', icon: UserCheck },
  { to: '/sellers', key: 'sellers', icon: Users },
  { to: '/stores', key: 'stores', icon: Store },
  { to: '/payment-reviews', key: 'payments', icon: FileCheck2 },
  { to: '/escalations', key: 'escalations', icon: Siren },
  { to: '/holidays', key: 'holidays', icon: CalendarDays },
  { to: '/security', key: 'security', icon: ShieldCheck },
];

/**
 * The only deployment fact this app really has is its own build mode; no endpoint or setting tells
 * it the environment name. The label therefore names the build, never a guessed environment.
 */
const BUILD = import.meta.env.DEV ? 'development' : 'release';

type Queue = ReturnType<typeof useAdminList>;

/** A work queue: real link, and the number waiting from the first page of the existing queue list. */
function QueueCard({
  to,
  icon: Icon,
  title,
  queue,
}: {
  to: string;
  icon: LucideIcon;
  title: string;
  queue: Queue;
}) {
  const { t } = useTranslation();
  const count = queue.items?.length ?? 0;
  const text = queue.error
    ? t('page.queueUnavailable')
    : !queue.items
      ? t('auth.common.loading')
      : queue.hasMore
        ? t('page.queueMore', { count })
        : count
          ? t('page.queueCount', { count })
          : t('page.queueEmpty');
  return (
    <li>
      <Link to={to} className="admin-queue">
        <span className="admin-queue__icon" aria-hidden="true">
          <Icon size={20} />
        </span>
        <span className="admin-queue__title">{title}</span>
        <span className="admin-queue__meta" aria-live="polite">
          {text}
        </span>
      </Link>
    </li>
  );
}

const loadVerifications = () => api.admin.verificationQueue('PENDING_REVIEW');
const loadPaymentReviews = () => api.admin.paymentReviews('FLAGGED');

/** AD-02: what waits for an administrator, from the two review queues that exist (AUD-14). */
function Overview() {
  const { t } = useTranslation();
  const { state } = useAdminAuth();
  const verifications = useAdminList<VerificationSubmission>(loadVerifications);
  const payments = useAdminList<PaymentConfigReview>(loadPaymentReviews);
  return (
    <div className="tc-stack tc-stack--lg">
      <header className="tc-page-header">
        <h1>{t('page.welcome', { username: state?.username ?? '' })}</h1>
        <p className="tc-page-header__description">{t('page.welcomeText')}</p>
      </header>
      <section className="tc-stack" aria-labelledby="queues-title">
        <h2 id="queues-title">{t('page.queuesTitle')}</h2>
        <ul className="admin-queues">
          <QueueCard
            to="/verification"
            icon={UserCheck}
            title={t('nav.verification')}
            queue={verifications}
          />
          <QueueCard to="/payment-reviews" icon={FileCheck2} title={t('nav.payments')} queue={payments} />
        </ul>
      </section>
      <section className="tc-stack" aria-labelledby="directory-title">
        <h2 id="directory-title">{t('page.directoryTitle')}</h2>
        <ul className="admin-links">
          {(['sellers', 'stores'] as const).map((key) => (
            <li key={key}>
              <Link to={`/${key}`}>
                <span className="admin-row">
                  <span className="admin-row__title">{t(`nav.${key}`)}</span>
                  <span className="admin-row__meta">{t(`page.${key}Link`)}</span>
                </span>
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="admin-system" aria-label={t('page.systemTitle')}>
        <ServiceStatus />
        <p className="app-muted">{t('foundation.notice')}</p>
      </section>
    </div>
  );
}

/** Signed-out administrator pages (AD-01): one centred card, no marketing panel. */
function PublicShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="admin-auth" data-app="admin">
      <header className="admin-auth__top">
        <Brand suffix={t('brandSuffix')} />
        <LanguageSwitcher />
      </header>
      <main className="admin-auth__main" id="main">
        <div className="admin-auth__card">{children}</div>
        <p className="admin-auth__note">{t('panel.note')}</p>
      </main>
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
          <div className="tc-auth__form">
            <ErrorMessage
              title={t('auth.errors.NETWORK')}
              action={<Button onClick={() => void refresh()}>{t('auth.common.retry')}</Button>}
            />
          </div>
        </PublicShell>
      );
    case 'sign-out-unconfirmed':
      return (
        <PublicShell>
          <SignOutUnconfirmed />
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
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [leaving, setLeaving] = useState(false);
  const leave = useCallback(() => {
    setLeaving(true);
    void signOut().then(() => navigate('/'));
  }, [signOut, navigate]);
  return (
    <AppShell
      app="admin"
      brand={
        <Link to="/" className="admin-brand">
          <BrandMark size={30} />
          <span className="admin-brand__text">
            <span className="admin-brand__name">TeleCart {t('brandSuffix')}</span>
            <span className={`admin-brand__build admin-brand__build--${BUILD}`}>
              {t(`page.build.${BUILD}`)}
            </span>
          </span>
        </Link>
      }
      navLabel={t('page.navigation')}
      menuLabel={t('page.menu')}
      routeKey={pathname}
      nav={
        <ul>
          {NAV.map(({ to, key, icon }) => (
            <li key={to}>
              <Link
                to={to}
                className={`tc-nav__link${pathname === to ? ' active' : ''}`}
                aria-current={pathname === to ? 'page' : undefined}
              >
                <NavItem icon={icon} label={t(`nav.${key}`)} />
              </Link>
            </li>
          ))}
        </ul>
      }
      sidebarFooter={
        <>
          <span className="tc-account">
            <Avatar name={state?.username} size={34} />
            <span className="tc-account__text">
              <span className="tc-account__name">{state?.username}</span>
              <span className="tc-account__meta">{t('page.mfaVerified')}</span>
            </span>
          </span>
          <div className="tc-shell__footer-row">
            <LanguageSwitcher />
            <Button variant="ghost" size="sm" icon={LogOut} loading={leaving} onClick={leave}>
              {t('auth.common.signOut')}
            </Button>
          </div>
        </>
      }
    >
      <OfflineBanner title={t('common:offline.title')}>
        <p>{t('common:offline.text')}</p>
      </OfflineBanner>
      <Routes>
        <Route path="/" element={<Overview />} />
        <Route path="/security" element={<AdminSecurityPage />} />
        <Route path="/verification" element={<VerificationReviewPage />} />
        <Route path="/sellers" element={<SellersAdminPage />} />
        <Route path="/stores" element={<StoresAdminPage />} />
        <Route path="/payment-reviews" element={<PaymentReviewsPage />} />
        <Route path="/escalations" element={<EscalationsPage />} />
        <Route path="/holidays" element={<HolidaysPage />} />
        <Route
          path="*"
          element={
            <EmptyState
              headingLevel={1}
              title={t('error.pageNotFound')}
              action={
                <Link className="tc-button tc-button--secondary" to="/">
                  {t('page.backToOverview')}
                </Link>
              }
            />
          }
        />
      </Routes>
    </AppShell>
  );
}
