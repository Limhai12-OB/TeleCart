import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { Package, Plus, Store as StoreIcon } from 'lucide-react';
import type { StoreSummaryList } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { EmptyState, List, ListRow, ListSkeleton, PageHeader, StatusBadge } from '@telecart/ui';
import { api } from '../api';
import { useAuth } from '../auth/useAuth';
import { errorText } from '../auth/errors';
import { currentStore } from './activeStore';
import { STORE_TONE } from './format';
import { LoadError } from './LoadError';

/**
 * Main-navigation entry for a store section (IA V2): "Products", "Stock" and "Store settings" open
 * that section of the active store (or of the only store). Without one, the seller chooses a store.
 * The remembered store id is a convenience only; the server checks ownership on every request.
 */
export function ActiveStoreEntry({
  section,
  titleKey,
}: {
  /** Path below /stores/:storeId, e.g. "/products"; empty for the store settings. */
  section: string;
  titleKey: string;
}) {
  const { t } = useTranslation();
  const { handleAuthError } = useAuth();
  const [stores, setStores] = useState<StoreSummaryList['items'] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.seller
      .stores()
      .then((l) => active && setStores(l.items))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [handleAuthError, attempt]);

  const target = stores ? currentStore(stores) : undefined;
  if (target) return <Navigate replace to={`/stores/${target.storeId}${section}`} />;
  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader
        title={t(titleKey)}
        description={stores && stores.length > 0 ? t('home.chooseStore') : undefined}
      />
      {error ? (
        <LoadError
          message={errorText(t, error)}
          onRetry={() => {
            setError(null);
            setAttempt((n) => n + 1);
          }}
        />
      ) : !stores ? (
        <ListSkeleton label={t('auth.common.loading')} />
      ) : stores.length === 0 ? (
        <EmptyState
          icon={Package}
          title={t('stores.empty')}
          action={
            <Link className="tc-button tc-button--primary" to="/stores">
              <Plus size={18} aria-hidden="true" />
              {t('switcher.create')}
            </Link>
          }
        />
      ) : (
        <List label={t('home.chooseStore')}>
          {stores.map((s) => (
            <ListRow
              key={s.storeId}
              icon={StoreIcon}
              title={s.name}
              trailing={
                <StatusBadge tone={STORE_TONE[s.status] ?? 'neutral'}>
                  {t(`stores.status.${s.status}`)}
                </StatusBadge>
              }
              renderLink={(p) => <Link to={`/stores/${s.storeId}${section}`} {...p} />}
            />
          ))}
        </List>
      )}
    </div>
  );
}
