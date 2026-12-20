import { useState, type ReactNode } from 'react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router';
import {
  BadgeCheck,
  Home,
  LogOut,
  Package,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';
import {
  AppShell,
  AuthLayout,
  Avatar,
  Brand,
  Button,
  EmptyState,
  ErrorMessage,
  LoadingIndicator,
  NavItem,
  OfflineBanner,
} from '@telecart/ui';
import { LanguageSwitcher, useTranslation } from '@telecart/i18n';
import { HomePage } from './HomePage';
import { AuthProvider } from './auth/AuthContext';
import { useAuth } from './auth/useAuth';
import {
  ForgotPasswordPage,
  LockScreen,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  SignOutUnconfirmed,
  VerifyEmailPage,
} from './auth/pages';
import { SecurityPage } from './auth/SecurityPage';
import { UnsavedChangesProvider } from './stores/UnsavedChanges';
import { VerificationPage } from './stores/VerificationPage';
import { StoresPage } from './stores/StoresPage';
import { StorePage } from './stores/StorePage';
import { StoreSwitcher } from './stores/StoreSwitcher';
import { leaveNow } from './stores/unsaved';
import { ActiveStoreEntry } from './stores/ProductsEntry';

type NavEntry = {
  to: string;
  key: string;
  icon: LucideIcon;
  /** Whether the current path belongs to this destination (store sections live under /stores/:id). */
  match: (path: string) => boolean;
  tab?: boolean;
  /** Shorter label for the tab bar, which has about 70 px per tab on the smallest phones. */
  tabLabel?: string;
};

const STORE = /^\/stores\/[0-9a-f-]{36}/;
const inStore = (path: string, sections: string[]) =>
  STORE.test(path) && sections.some((s) => new RegExp(`^/stores/[0-9a-f-]{36}/${s}(/|$)`).test(path));

/** Information Architecture V2 (PRV-012C): only built destinations; no "Soon" items (UX-10). */
const NAV: ReadonlyArray<NavEntry> = [
  { to: '/', key: 'overview', icon: Home, match: (p) => p === '/', tab: true },
  {
    to: '/products',
    key: 'products',
    icon: Package,
    match: (p) => p === '/products' || inStore(p, ['products', 'categories']),
    tab: true,
  },
  {
    to: '/stock',
    key: 'stock',
    icon: Warehouse,
    match: (p) => p === '/stock' || inStore(p, ['inventory']),
    tab: true,
  },
  {
    to: '/store',
    key: 'store',
    icon: SlidersHorizontal,
    match: (p) => p === '/store' || (STORE.test(p) && !inStore(p, ['products', 'categories', 'inventory'])),
    tab: true,
    tabLabel: 'shell.storeTab',
  },
  { to: '/stores', key: 'stores', icon: Store, match: (p) => p === '/stores' },
  { to: '/verification', key: 'verification', icon: BadgeCheck, match: (p) => p === '/verification' },
  { to: '/settings/security', key: 'security', icon: ShieldCheck, match: (p) => p === '/settings/security' },
];

function NotFound() {
  const { t } = useTranslation();
  return (
    <EmptyState
      title={t('common:error.pageNotFound')}
      headingLevel={1}
      action={
        <Link className="tc-button tc-button--primary" to="/">
          {t('nav.overview')}
        </Link>
      }
    />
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
              <Package size={20} aria-hidden="true" />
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
  if (status === 'sign-out-unconfirmed') {
    return (
      <PublicShell>
        <SignOutUnconfirmed />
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
  const [leaving, setLeaving] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const link = (item: NavEntry, className: string, label = `nav.${item.key}`) => {
    const active = item.match(pathname);
    return (
      <Link
        to={item.to}
        className={`${className}${active ? ' active' : ''}`}
        aria-current={active ? 'page' : undefined}
      >
        <NavItem icon={item.icon} label={t(label)} />
      </Link>
    );
  };
  return (
    <AppShell
      app="seller"
      brand={
        <Link to="/" className="tc-shell__home" aria-label={t('appName')}>
          <Brand suffix={t('brandSuffix')} size={30} />
        </Link>
      }
      navLabel={t('page.navigation')}
      menuLabel={t('page.menu')}
      routeKey={pathname}
      topbarEnd={<StoreSwitcher />}
      nav={
        <ul>
          {NAV.map((item) => (
            <li key={item.to}>{link(item, 'tc-nav__link')}</li>
          ))}
        </ul>
      }
      sidebarFooter={
        <>
          <span className="tc-account">
            <Avatar name={session?.username} size={34} />
            <span className="tc-account__text">
              <span className="tc-account__name">{session?.username}</span>
              <span className="tc-account__meta">{t('shell.account')}</span>
            </span>
          </span>
          <div className="tc-shell__footer-row">
            <LanguageSwitcher />
            <Button
              variant="ghost"
              size="sm"
              icon={LogOut}
              loading={leaving}
              onClick={() => {
                setLeaving(true);
                void signOut().then(() => leaveNow(() => navigate('/')));
              }}
            >
              {t('auth.common.signOut')}
            </Button>
          </div>
        </>
      }
      tabsLabel={t('shell.tabs')}
      tabs={NAV.filter((item) => item.tab).map((item) => (
        <span key={item.to} className="tc-tabbar__item">
          {link(item, 'tc-tabbar__link', item.tabLabel)}
        </span>
      ))}
    >
      <OfflineBanner title={t('common:offline.title')}>
        <p>{t('common:offline.text')}</p>
      </OfflineBanner>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/settings/security" element={<SecurityPage />} />
        <Route
          path="/verification"
          element={
            <UnsavedChangesProvider>
              <VerificationPage />
            </UnsavedChangesProvider>
          }
        />
        <Route path="/stores" element={<StoresPage />} />
        <Route path="/stores/:storeId/*" element={<StorePage />} />
        {/* Keyed, so an error on one destination is not kept when the seller opens the next one. */}
        <Route
          path="/products"
          element={<ActiveStoreEntry key="products" section="/products" titleKey="nav.products" />}
        />
        <Route
          path="/stock"
          element={<ActiveStoreEntry key="stock" section="/inventory" titleKey="nav.stock" />}
        />
        <Route path="/store" element={<ActiveStoreEntry key="store" section="" titleKey="nav.store" />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AppShell>
  );
}
