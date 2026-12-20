import { useEffect, useState, type ReactNode } from 'react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router';
import {
  BadgeCheck,
  CheckCircle2,
  CircleDot,
  ClipboardList,
  Clock3,
  Home,
  LogOut,
  Package,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';
import type { PublicationChecklist, SellerAccount, StoreSummaryList } from '@telecart/api-client';
import {
  Alert,
  AppShell,
  AuthLayout,
  Avatar,
  Brand,
  Button,
  EmptyState,
  ErrorMessage,
  LoadingIndicator,
  NavItem,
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
import { ActiveStoreEntry, ProductsEntry } from './stores/ProductsEntry';
import { activeStore } from './stores/activeStore';
import { api } from './api';

type NavEntry = {
  to: string;
  key: string;
  icon: LucideIcon;
  /** Whether the current path belongs to this destination (store sections live under /stores/:id). */
  match: (path: string) => boolean;
  tab?: boolean;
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
  },
  { to: '/stores', key: 'stores', icon: Store, match: (p) => p === '/stores' },
  { to: '/verification', key: 'verification', icon: BadgeCheck, match: (p) => p === '/verification' },
  { to: '/settings/security', key: 'security', icon: ShieldCheck, match: (p) => p === '/settings/security' },
];

type HomeData = {
  account?: SellerAccount;
  store?: StoreSummaryList['items'][number];
  storeCount?: number;
  checklist?: PublicationChecklist;
  failed?: boolean;
};

/** Home (SW-01 / SM-03): what needs attention, from real account and store data only. */
function Overview() {
  const { t } = useTranslation();
  const { session, handleAuthError } = useAuth();
  const [data, setData] = useState<HomeData | null>(null);

  useEffect(() => {
    let active = true;
    const fail = (e: unknown) => {
      handleAuthError(e);
      return undefined;
    };
    void (async () => {
      const [account, stores] = await Promise.all([
        api.seller.account().catch(fail),
        api.seller.stores().catch(fail),
      ]);
      const items = stores?.items ?? [];
      const remembered = activeStore();
      const store = items.find((s) => s.storeId === remembered) ?? items[0];
      const checklist = store ? await api.seller.checklist(store.storeId).catch(fail) : undefined;
      if (active)
        setData({
          account,
          store,
          storeCount: stores ? items.length : undefined,
          checklist,
          failed: !account || !stores,
        });
    })();
    return () => {
      active = false;
    };
  }, [handleAuthError]);

  const emailVerified = data?.account?.recoveryEmailVerified ?? session?.emailVerified ?? false;
  const verification = data?.account?.verification;
  const items = data?.checklist?.items ?? [];
  const done = items.filter((i) => i.satisfied).length;
  const total = items.length;
  const live = data?.store?.status === 'PUBLISHED';
  const storeBase = data?.store ? `/stores/${data.store.storeId}` : null;

  return (
    <div className="tc-stack tc-stack--lg">
      <header className="tc-page-header">
        <h1>{t('page.welcome', { username: session?.username ?? '' })}</h1>
      </header>
      <section className="seller-home__section" aria-labelledby="home-next">
        <h2 id="home-next">{t('home.attentionTitle')}</h2>
        {!data ? <LoadingIndicator label={t('auth.common.loading')} /> : null}
        {data?.failed ? <Alert tone="warning" title={t('home.loadError')} /> : null}
        <ul className="seller-home__list">
          <HomeRow
            done={emailVerified}
            title={emailVerified ? t('home.emailDone') : t('home.email')}
            to={emailVerified ? undefined : '/settings/security'}
          />
          {verification ? (
            <HomeRow
              done={verification === 'APPROVED'}
              waiting={verification === 'PENDING_REVIEW'}
              title={
                verification === 'APPROVED'
                  ? t('home.verificationDone')
                  : verification === 'PENDING_REVIEW'
                    ? t('home.verificationPending')
                    : t('home.verification')
              }
              meta={t(`verify.status.${verification}`)}
              to={verification === 'APPROVED' ? undefined : '/verification'}
            />
          ) : null}
          {data && data.storeCount === 0 ? (
            <HomeRow done={false} title={t('home.createStore')} to="/stores" />
          ) : null}
          {data?.store && storeBase ? (
            <HomeRow
              done={live}
              title={
                live
                  ? t('home.storeLive', { name: data.store.name })
                  : t('home.storeSetup', { name: data.store.name })
              }
              meta={total ? t('home.storeProgress', { done, total }) : undefined}
              progress={total ? done / total : undefined}
              to={live ? undefined : `${storeBase}/publication`}
            />
          ) : null}
        </ul>
      </section>
      {storeBase ? (
        <section className="seller-home__section" aria-labelledby="home-quick">
          <h2 id="home-quick">{t('home.quickTitle')}</h2>
          <div className="seller-home__shortcuts">
            <Link className="tc-button tc-button--secondary" to={`${storeBase}/products/new`}>
              <Plus size={18} aria-hidden="true" />
              {t('home.addProduct')}
            </Link>
            <Link className="tc-button tc-button--secondary" to={`${storeBase}/inventory`}>
              <Warehouse size={18} aria-hidden="true" />
              {t('home.updateStock')}
            </Link>
            <Link className="tc-button tc-button--secondary" to={storeBase}>
              <SlidersHorizontal size={18} aria-hidden="true" />
              {t('home.storeSettings')}
            </Link>
          </div>
        </section>
      ) : null}
      <section className="dash-system" aria-label={t('page.systemTitle')}>
        <ServiceStatus />
      </section>
    </div>
  );
}

function HomeRow({
  done,
  waiting,
  title,
  meta,
  progress,
  to,
}: {
  done: boolean;
  waiting?: boolean;
  title: string;
  meta?: string;
  progress?: number;
  to?: string;
}) {
  const { t } = useTranslation();
  const Icon = done ? CheckCircle2 : waiting ? Clock3 : CircleDot;
  return (
    <li className={`seller-home__row${done ? ' seller-home__row--done' : ''}`}>
      <Icon size={20} aria-hidden="true" className="seller-home__icon" />
      <span className="seller-home__text">
        <span className="seller-home__title">{title}</span>
        {meta ? <span className="seller-home__meta">{meta}</span> : null}
        {progress !== undefined ? (
          <span className="seller-home__progress" aria-hidden="true">
            <span style={{ width: `${Math.round(progress * 100)}%` }} />
          </span>
        ) : null}
      </span>
      {to ? (
        <Link className="tc-button tc-button--secondary tc-button--sm" to={to}>
          {t('home.open')}
          <span className="tc-visually-hidden">: {title}</span>
        </Link>
      ) : null}
    </li>
  );
}

function NotFound() {
  const { t } = useTranslation();
  return <EmptyState title={t('error.pageNotFound')} headingLevel={1} />;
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
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const link = (item: NavEntry, className: string) => {
    const active = item.match(pathname);
    return (
      <Link
        to={item.to}
        className={`${className}${active ? ' active' : ''}`}
        aria-current={active ? 'page' : undefined}
      >
        <NavItem icon={item.icon} label={t(`nav.${item.key}`)} />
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
      sidebarTop={<StoreSwitcher />}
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
              onClick={() => void signOut().then(() => navigate('/'))}
            >
              {t('auth.common.signOut')}
            </Button>
          </div>
        </>
      }
      tabsLabel={t('shell.tabs')}
      tabs={NAV.filter((item) => item.tab).map((item) => (
        <span key={item.to} className="tc-tabbar__item">
          {link(item, 'tc-tabbar__link')}
        </span>
      ))}
    >
      <Routes>
        <Route path="/" element={<Overview />} />
        <Route path="/settings/security" element={<SecurityPage />} />
        <Route path="/verification" element={<VerificationPage />} />
        <Route path="/stores" element={<StoresPage />} />
        <Route path="/stores/:storeId/*" element={<StorePage />} />
        <Route path="/products" element={<ProductsEntry />} />
        <Route
          path="/stock"
          element={<ActiveStoreEntry section="/inventory" titleKey="nav.stock" icon={Warehouse} />}
        />
        <Route
          path="/store"
          element={<ActiveStoreEntry section="" titleKey="nav.store" icon={SlidersHorizontal} />}
        />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AppShell>
  );
}
