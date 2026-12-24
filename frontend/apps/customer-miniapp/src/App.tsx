import { useEffect, useRef } from 'react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router';
import { ArrowLeft, Compass, Info, Link2, MessageCircle, ShieldCheck, Store } from 'lucide-react';
import { Brand, EmptyState, OfflineBanner } from '@telecart/ui';
import { LanguageSwitcher, useTranslation } from '@telecart/i18n';
import { bindBackButton, telegramCapabilities, type TelegramEnvironment } from '@telecart/telegram';
import { ServiceStatus } from './ServiceStatus';
import { CustomerStatus, SignInProblem } from './customer/CustomerStatus';
import { ShopLayout } from './shop/ShopLayout';
import { parentOf } from './shop/logic';
import { StoreHome } from './shop/StoreHome';
import { ProductPage } from './shop/ProductPage';
import { CartPage } from './shop/CartPage';
import { CheckoutPage } from './shop/CheckoutPage';
import { OrderPage, OrdersPage } from './shop/OrderPage';
import { StoreInfo } from './shop/StoreInfo';
import { useCustomer } from './customer/useCustomer';

const STEPS = [
  { key: 'step1', icon: MessageCircle },
  { key: 'step2', icon: Store },
  { key: 'step3', icon: ShieldCheck },
] as const;

/** CM-01: opened without a store. Explains how to start; the only screen with the identity card (AUD-17). */
function Home({ telegram }: { telegram: TelegramEnvironment }) {
  const { t } = useTranslation();
  return (
    <div className="mini-stack">
      <section className="mini-intro" aria-labelledby="home-title">
        <span className="mini-intro__icon" aria-hidden="true">
          <Link2 size={24} />
        </span>
        <h1 id="home-title">{t('home.title')}</h1>
        <p>{telegram.insideTelegram ? t('home.subtitleInside') : t('home.subtitleOutside')}</p>
      </section>

      <CustomerStatus />

      <section className="mini-card" aria-labelledby="how-title">
        <h2 id="how-title" className="mini-section-title">
          {t('home.howTitle')}
        </h2>
        <ul className="mini-steps">
          {STEPS.map(({ key, icon: Icon }) => (
            <li key={key}>
              <span className="mini-steps__icon" aria-hidden="true">
                <Icon size={20} />
              </span>
              <span>{t(`home.${key}`)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mini-note" aria-labelledby="scope-title">
        <Info size={20} aria-hidden="true" />
        <div>
          <h2 id="scope-title" className="mini-note__title">
            {t('order016.home.scopeTitle')}
          </h2>
          <p>{t('order016.home.scopeText')}</p>
        </div>
      </section>

      {telegram.insideTelegram ? (
        <section className="mini-card mini-language" aria-labelledby="language-title">
          <h2 id="language-title">{t('home.language')}</h2>
          <LanguageSwitcher />
        </section>
      ) : null}

      {import.meta.env.DEV ? (
        <details className="mini-diagnostics">
          <summary>{t('home.diagnostics')}</summary>
          <ServiceStatus />
        </details>
      ) : null}
    </div>
  );
}

function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="mini-card">
      <EmptyState
        headingLevel={1}
        icon={Compass}
        title={t('error.pageNotFound')}
        action={
          <Link className="tc-button tc-button--secondary" to="/">
            {t('store.home')}
          </Link>
        }
      />
    </div>
  );
}

export function App({ telegram }: { telegram: TelegramEnvironment }) {
  const { t } = useTranslation();
  const { webApp } = useCustomer();
  const location = useLocation();
  const navigate = useNavigate();
  const atHome = location.pathname === '/';
  const from = (location.state as { from?: string } | null)?.from;
  const parent = parentOf(location.pathname, from);

  // A store link (t.me/<bot>?startapp=<slug>) opens that store's page once (FR-STORE-020).
  // `navigate` changes with every location, so without the guard "Back to home" would reopen the store.
  const startParam = telegram.startParam;
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !startParam || !/^[a-z0-9-]{3,32}$/.test(startParam)) return;
    opened.current = true;
    void navigate(`/s/${startParam}`, { replace: true });
  }, [startParam, navigate]);

  // Telegram's native back button replaces an in-page back link on inner screens. It goes one level up:
  // product → the list it was opened from (filters kept), cart or store information → store, store → start.
  useEffect(
    () => bindBackButton(webApp, parent === null ? null : () => void navigate(parent)),
    [webApp, parent, navigate],
  );

  // Telegram draws its own header with the bot name; a second one is shown only in a browser (DD-06).
  const inside = telegram.insideTelegram;
  const needsBackLink = inside && !atHome && !telegramCapabilities(webApp).backButton;

  return (
    <div className="mini-shell">
      {inside ? null : (
        <header className="mini-header">
          <Link to="/" className="mini-header__brand" aria-label={t('appName')}>
            <Brand size={30} />
          </Link>
          <LanguageSwitcher />
        </header>
      )}
      <main className="mini-main" id="main">
        <OfflineBanner title={t('common:offline.title')}>
          <p>{t('common:offline.text')}</p>
        </OfflineBanner>
        {needsBackLink ? (
          <Link to={parent ?? '/'} className="mini-back">
            <ArrowLeft size={18} aria-hidden="true" />
            {t('shop015.nav.back')}
          </Link>
        ) : null}
        <Routes>
          <Route path="/" element={<Home telegram={telegram} />} />
          <Route path="/s/:slug" element={<ShopLayout />}>
            <Route index element={<StoreHome />} />
            <Route path="p/:productId" element={<ProductPage />} />
            <Route path="cart" element={<CartPage />} />
            <Route path="checkout" element={<CheckoutPage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="orders/:ref" element={<OrderPage />} />
            <Route path="info" element={<StoreInfo />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
        {atHome ? null : <SignInProblem />}
      </main>
      <footer className="mini-footer">{t('home.footer')}</footer>
    </div>
  );
}
