import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { Package } from 'lucide-react';
import type { StoreSummaryList } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { EmptyState, ErrorMessage, LoadingIndicator } from '@telecart/ui';
import { api } from '../api';
import { useAuth } from '../auth/useAuth';
import { errorText } from '../auth/errors';
import { activeStore } from './activeStore';

/** "Products" in the main navigation opens the products of the active store (or the only store). */
export function ProductsEntry() {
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
  if (target) return <Navigate replace to={`/stores/${target.storeId}/products`} />;
  return (
    <EmptyState icon={Package} title={t('catalog.products')}>
      <p className="app-muted">{t('switcher.choose')}</p>
      <Link className="tc-button tc-button--primary" to="/stores">
        {t('nav.stores')}
      </Link>
    </EmptyState>
  );
}
