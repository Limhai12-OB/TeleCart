import { Link, Route, Routes, useParams } from 'react-router';
import { Card, EmptyState } from '@telecart/ui';
import { LanguageSwitcher, useTranslation } from '@telecart/i18n';
import type { TelegramEnvironment } from '@telecart/telegram';
import { ServiceStatus } from './ServiceStatus';
import { CustomerStatus } from './customer/CustomerStatus';

function Home({ telegram }: { telegram: TelegramEnvironment }) {
  const { t } = useTranslation();
  return (
    <div className="tc-stack">
      <h1>{t('home.title')}</h1>
      <Card>
        <p>
          {telegram.insideTelegram
            ? t('home.insideTelegram', { platform: telegram.platform ?? '?' })
            : t('home.outsideTelegram')}
        </p>
        <CustomerStatus />
        <ServiceStatus />
        <p className="app-muted">{t('foundation.notice')}</p>
      </Card>
    </div>
  );
}

function StorePlaceholder() {
  const { t } = useTranslation();
  const { slug } = useParams();
  return (
    <EmptyState title={t('store.title')}>
      <p>{t('store.notAvailable')}</p>
      {slug ? <p>{t('store.slug', { slug })}</p> : null}
    </EmptyState>
  );
}

function NotFound() {
  const { t } = useTranslation();
  return <EmptyState title={t('error.pageNotFound')} />;
}

export function App({ telegram }: { telegram: TelegramEnvironment }) {
  const { t } = useTranslation();
  return (
    <div className="customer-shell">
      <header className="customer-header">
        <Link to="/" className="app-brand">
          {t('appName')}
        </Link>
        <LanguageSwitcher />
      </header>
      <main className="customer-main" id="main">
        <Routes>
          <Route path="/" element={<Home telegram={telegram} />} />
          <Route path="/s/:slug" element={<StorePlaceholder />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
}
