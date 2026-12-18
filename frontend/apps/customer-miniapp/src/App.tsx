import { useEffect } from 'react';
import { Link, Route, Routes, useLocation, useNavigate, useParams } from 'react-router';
import { Clock3, MessageCircle, ShieldCheck, Store } from 'lucide-react';
import { Avatar, Brand, EmptyState } from '@telecart/ui';
import { LanguageSwitcher, useTranslation } from '@telecart/i18n';
import { bindBackButton, type TelegramEnvironment } from '@telecart/telegram';
import { ServiceStatus } from './ServiceStatus';
import { CustomerStatus } from './customer/CustomerStatus';
import { useCustomer } from './customer/useCustomer';

function WelcomeArt() {
  return (
    <svg className="mini-hero__art" viewBox="0 0 160 120" aria-hidden="true">
      <circle cx="120" cy="30" r="22" fill="rgb(255 255 255 / 14%)" />
      <circle cx="28" cy="100" r="16" fill="rgb(255 255 255 / 10%)" />
      <path d="M38 46h84l-7 50a8 8 0 0 1-8 7H53a8 8 0 0 1-8-7l-7-50Z" fill="rgb(255 255 255 / 95%)" />
      <path
        d="M62 52V40a18 18 0 0 1 36 0v12"
        fill="none"
        stroke="#fff"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="62" cy="54" r="3.5" fill="#1E5AA8" />
      <circle cx="98" cy="54" r="3.5" fill="#1E5AA8" />
      <path
        d="m72 68 14 8-14 8"
        fill="none"
        stroke="#1E5AA8"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="132" cy="84" r="9" fill="#229ED9" />
      <path
        d="m128 84 3 3 5-6"
        fill="none"
        stroke="#fff"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Home({ telegram }: { telegram: TelegramEnvironment }) {
  const { t } = useTranslation();
  return (
    <div className="mini-stack">
      <section className="mini-hero" aria-labelledby="hero-title">
        <div className="mini-hero__text">
          <h1 id="hero-title">{t('home.title')}</h1>
          <p>{telegram.insideTelegram ? t('home.subtitleInside') : t('home.subtitleOutside')}</p>
        </div>
        <WelcomeArt />
      </section>

      <CustomerStatus />

      <section className="mini-card" aria-labelledby="how-title">
        <h2 id="how-title" className="mini-section-title">
          {t('home.howTitle')}
        </h2>
        <ul className="mini-steps">
          <li>
            <span className="mini-steps__icon" aria-hidden="true">
              <MessageCircle size={20} />
            </span>
            <span>{t('home.step1')}</span>
          </li>
          <li>
            <span className="mini-steps__icon" aria-hidden="true">
              <Store size={20} />
            </span>
            <span>{t('home.step2')}</span>
          </li>
          <li>
            <span className="mini-steps__icon" aria-hidden="true">
              <ShieldCheck size={20} />
            </span>
            <span>{t('home.step3')}</span>
          </li>
        </ul>
      </section>

      <section className="mini-note" aria-labelledby="soon-title">
        <Clock3 size={20} aria-hidden="true" />
        <div>
          <h2 id="soon-title" className="mini-note__title">
            {t('home.soonTitle')}
          </h2>
          <p>{t('home.soonText')}</p>
        </div>
      </section>

      {import.meta.env.DEV ? (
        <details className="mini-diagnostics">
          <summary>{t('home.diagnostics')}</summary>
          <ServiceStatus />
        </details>
      ) : null}
    </div>
  );
}

function StorePlaceholder() {
  const { t } = useTranslation();
  const { slug } = useParams();
  return (
    <div className="mini-card">
      <EmptyState title={t('store.title')} icon={Store}>
        <p>{t('store.notAvailable')}</p>
        {slug ? <p className="mini-muted">{t('store.slug', { slug })}</p> : null}
        <Link to="/">{t('store.home')}</Link>
      </EmptyState>
    </div>
  );
}

function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="mini-card">
      <EmptyState title={t('error.pageNotFound')}>
        <Link to="/">{t('store.home')}</Link>
      </EmptyState>
    </div>
  );
}

export function App({ telegram }: { telegram: TelegramEnvironment }) {
  const { t } = useTranslation();
  const { status, profile, webApp } = useCustomer();
  const location = useLocation();
  const navigate = useNavigate();
  const atHome = location.pathname === '/';

  // Telegram's native back button replaces an in-page back link on inner screens.
  useEffect(
    () => bindBackButton(webApp, atHome ? null : () => void navigate('/')),
    [webApp, atHome, navigate],
  );

  return (
    <div className="mini-shell">
      <header className="mini-header">
        <Link to="/" className="mini-header__brand" aria-label={t('appName')}>
          <Brand size={30} />
        </Link>
        <div className="mini-header__actions">
          <LanguageSwitcher />
          {status === 'signed-in' ? <Avatar name={profile?.displayName ?? null} size={36} /> : null}
        </div>
      </header>
      <main className="mini-main" id="main">
        <Routes>
          <Route path="/" element={<Home telegram={telegram} />} />
          <Route path="/s/:slug" element={<StorePlaceholder />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="mini-footer">{t('home.footer')}</footer>
    </div>
  );
}
