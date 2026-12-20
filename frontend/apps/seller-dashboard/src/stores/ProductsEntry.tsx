import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { Package, type LucideIcon } from 'lucide-react';
import type { StoreSummaryList } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { EmptyState, ErrorMessage, LoadingIndicator } from '@telecart/ui';
import { api } from '../api';
import { useAuth } from '../auth/useAuth';
import { errorText } from '../auth/errors';
import { activeStore } from './activeStore';

/**
 * Main-navigation entry for a store section (IA V2): "Products", "Stock" and "Store settings" open
 * that section of the active store (or of the only store). Without one, the seller chooses a store.
 * The remembered store id is a convenience only; the server checks ownership on every request.
 */
export function ActiveStoreEntry({
  section,
  titleKey,
  icon = Package,
}: {
  /** Path below /stores/:storeId, e.g. "/products"; empty for the store settings. */
  section: string;
  titleKey: string;
  icon?: LucideIcon;
}) {
  const { t } = useTranslation();
  const { handleAuthError } = useAuth();
  const [stores, setStores] = useState<StoreSummaryList['items'] | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    api.seller
      .stores()
      .then((l) => setStores(l.items))
      .catch((e: unknown) => {
        if (!handleAuthError(e)) setError(e);
      });
  }, [handleAuthError]);

  if (error) return <ErrorMessage title={errorText(t, error)} />;
  if (!stores) return <LoadingIndicator label={t('auth.common.loading')} />;
  const remembered = activeStore();
  const target =
    stores.find((s) => s.storeId === remembered) ?? (stores.length === 1 ? stores[0] : undefined);
  if (target) return <Navigate replace to={`/stores/${target.storeId}${section}`} />;
  return (
    <EmptyState
      icon={icon}
      title={t(titleKey)}
      headingLevel={1}
      action={
        <Link className="tc-button tc-button--primary" to="/stores">
          {t('nav.stores')}
        </Link>
      }
    >
      <p className="app-muted">{t('switcher.choose')}</p>
    </EmptyState>
  );
}

/** "Products" in the main navigation (kept for existing imports). */
export function ProductsEntry() {
  return <ActiveStoreEntry section="/products" titleKey="catalog.products" />;
}
