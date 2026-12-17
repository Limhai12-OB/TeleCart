import { useState } from 'react';
import { NavLink, Route, Routes } from 'react-router';
import { Button, Card, EmptyState } from '@telecart/ui';
import { LanguageSwitcher, useTranslation } from '@telecart/i18n';
import { ServiceStatus } from './ServiceStatus';

const NAV = [
  { to: '/', key: 'overview' },
  { to: '/verification', key: 'verification' },
  { to: '/stores', key: 'stores' },
  { to: '/audit', key: 'audit' },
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

export function App() {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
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
          {NAV.filter((item) => item.to !== '/').map((item) => (
            <Route key={item.to} path={item.to} element={<Planned titleKey={`nav.${item.key}`} />} />
          ))}
          <Route path="*" element={<EmptyState title={t('error.pageNotFound')} />} />
        </Routes>
      </main>
    </div>
  );
}
