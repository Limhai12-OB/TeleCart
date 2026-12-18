import { useEffect, useState, type FormEvent } from 'react';
import { Search, Store } from 'lucide-react';
import type { AdminStore } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  LoadingIndicator,
  PageHeader,
  StatusBadge,
  TextArea,
  TextField,
} from '@telecart/ui';
import { api } from '../api';
import { useAdminAuth } from '../auth/useAdminAuth';
import { errorText } from '../auth/errors';
import { AdminFeedback } from './hooks';
import { useAdminAction } from './useAdminAction';

const ACTIONS: Record<string, string[]> = {
  PUBLISHED: ['SUSPEND'],
  PAUSED: ['SUSPEND'],
  SUSPENDED: ['REINSTATE', 'RESTORE_TO_PAUSED'],
};

/** SCR-ADM-007 and SCR-ADM-008: store oversight and administrator lifecycle transitions (SM-02). */
export function StoresAdminPage() {
  const { t } = useTranslation();
  const { handleAuthError } = useAdminAuth();
  const action = useAdminAction();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<AdminStore[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [selected, setSelected] = useState<AdminStore | null>(null);
  const [reason, setReason] = useState('');

  useEffect(() => {
    let active = true;
    api.admin
      .stores(search || undefined)
      .then((page) => active && setItems(page.items))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setError(e);
      });
    return () => {
      active = false;
    };
  }, [search, handleAuthError]);

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setSearch(query.trim());
  }

  function open(storeId: string) {
    void action.run('open', async () => {
      setSelected(await api.admin.store(storeId));
      setReason('');
    });
  }

  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader
        eyebrow={t('nav.stores')}
        title={t('adminStores.title')}
        description={t('adminStores.text')}
      />
      <form className="tc-toolbar" onSubmit={submitSearch} role="search">
        <TextField
          leadingIcon={Search}
          type="search"
          label={t('adminStores.search')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button type="submit" variant="secondary">
          {t('sellers.searchButton')}
        </Button>
      </form>
      {error ? <ErrorMessage title={errorText(t, error)} /> : null}
      {!items ? (
        <LoadingIndicator label={t('auth.common.loading')} />
      ) : items.length === 0 ? (
        <div className="tc-card">
          <EmptyState title={t('adminStores.empty')} icon={Store} />
        </div>
      ) : (
        <ul className="dash-list">
          {items.map((s) => (
            <li key={s.storeId}>
              <div className="dash-list__main">
                <span className="dash-list__title">{s.name}</span>
                <span className="dash-list__meta">{s.slug}</span>
              </div>
              <div className="dash-inline">
                <StatusBadge tone={s.status === 'SUSPENDED' ? 'danger' : 'neutral'}>
                  {t(`adminStores.status.${s.status}`)}
                </StatusBadge>
                <Button variant="secondary" size="sm" onClick={() => open(s.storeId)}>
                  {t('review.open')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {selected ? (
        <Card title={selected.name} icon={Store} subtitle={selected.slug}>
          <AdminFeedback action={action} />
          {selected.suspensionReason ? (
            <p>{t('adminStores.suspendedFor', { reason: selected.suspensionReason })}</p>
          ) : null}
          {(ACTIONS[selected.status] ?? []).length ? (
            <>
              <TextArea
                label={t('sellers.reason')}
                rows={3}
                required
                maxLength={4000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <div className="dash-inline">
                {(ACTIONS[selected.status] ?? []).map((kind) => (
                  <Button
                    key={kind}
                    variant={kind === 'SUSPEND' ? 'danger' : 'secondary'}
                    disabled={!reason.trim()}
                    loading={action.busy === kind}
                    onClick={() =>
                      void action.run(
                        kind,
                        async () => {
                          setSelected(
                            await api.admin.changeStoreLifecycle(selected.storeId, kind, reason.trim()),
                          );
                          setItems((await api.admin.stores(search || undefined)).items);
                          setReason('');
                        },
                        t('adminStores.changed'),
                      )
                    }
                  >
                    {t(`adminStores.action.${kind}`)}
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <p className="app-muted">{t('adminStores.noActions')}</p>
          )}
        </Card>
      ) : null}
    </div>
  );
}
