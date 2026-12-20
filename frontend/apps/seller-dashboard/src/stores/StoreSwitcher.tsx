import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Plus } from 'lucide-react';
import type { StoreSummaryList } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { Select } from '@telecart/ui';
import { api } from '../api';
import { activeStore, forgetActiveStore, rememberActiveStore } from './activeStore';

/**
 * Header store selector (C1): lists only the signed-in seller's stores (from the server), shows the
 * active one and switches between them keeping the current section. A remembered id that is no
 * longer in the seller's list is dropped.
 */
export function StoreSwitcher() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [stores, setStores] = useState<StoreSummaryList['items'] | null>(null);
  const routeStore = location.pathname.match(/^\/stores\/([0-9a-f-]{36})/)?.[1] ?? null;

  useEffect(() => {
    let active = true;
    api.seller
      .stores()
      .then((list) => {
        if (!active) return;
        setStores(list.items);
        const remembered = activeStore();
        if (remembered && !list.items.some((s) => s.storeId === remembered)) forgetActiveStore();
      })
      // Unknown is not "no stores": keep the last list, or show nothing; the page reports errors.
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [location.pathname]);

  if (!stores) return null;
  if (stores.length === 0) {
    return (
      <Link className="tc-button tc-button--secondary tc-button--sm dash-store-switcher" to="/stores">
        <Plus size={16} aria-hidden="true" />
        {t('switcher.create')}
      </Link>
    );
  }
  const current = routeStore ?? activeStore() ?? '';
  const known = stores.some((s) => s.storeId === current);
  return (
    <div className="dash-store-switcher">
      <Select
        label={t('switcher.label')}
        value={known ? current : ''}
        onChange={(e) => {
          const id = e.target.value;
          if (!id) return;
          // A store page remembers its store itself once it opens, so a switch that the seller
          // cancels (unsaved changes) does not change the active store.
          if (!routeStore) rememberActiveStore(id);
          const section = location.pathname.match(/^\/stores\/[0-9a-f-]{36}(\/[a-z]+)?/)?.[1] ?? '';
          void navigate(`/stores/${id}${section}`);
        }}
        options={[
          ...(known ? [] : [{ value: '', label: t('switcher.choose') }]),
          ...stores.map((s) => ({
            value: s.storeId,
            label: `${s.name} · ${t(`stores.status.${s.status}`)}`,
          })),
        ]}
      />
    </div>
  );
}
