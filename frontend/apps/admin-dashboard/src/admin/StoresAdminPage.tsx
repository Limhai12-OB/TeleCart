import { useCallback, useState, type FormEvent } from 'react';
import { Search, Store } from 'lucide-react';
import type { AdminStore } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Alert,
  Button,
  DataTable,
  PageHeader,
  StatusBadge,
  TextArea,
  TextField,
  toneFor,
} from '@telecart/ui';
import { api } from '../api';
import { AdminFeedback } from './hooks';
import { DetailPanel, Facts, ListState, OpenButton, ReviewLayout, RowTitle } from './review';
import { OPEN, useAdminAction } from './useAdminAction';
import { useAdminList } from './useAdminList';

const ACTIONS: Record<string, string[]> = {
  PUBLISHED: ['SUSPEND'],
  PAUSED: ['SUSPEND'],
  SUSPENDED: ['REINSTATE', 'RESTORE_TO_PAUSED'],
};

/** SCR-ADM-007 and SCR-ADM-008: store oversight and administrator lifecycle transitions (SM-02). */
export function StoresAdminPage() {
  const { t } = useTranslation();
  const action = useAdminAction();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const list = useAdminList<AdminStore>(useCallback(() => api.admin.stores(search || undefined), [search]));
  const [selected, setSelected] = useState<AdminStore | null>(null);
  const [reason, setReason] = useState('');

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setSearch(query.trim());
  }

  function open(storeId: string) {
    void action.run(OPEN, async (isCurrent) => {
      const item = await api.admin.store(storeId);
      if (!isCurrent()) return;
      setSelected(item);
      setReason('');
    });
  }

  const badge = (status: string) => (
    <StatusBadge tone={toneFor(status)}>{t(`adminStores.status.${status}`)}</StatusBadge>
  );
  const actions = selected ? (ACTIONS[selected.status] ?? []) : [];

  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader title={t('adminStores.title')} description={t('adminStores.text')} />
      <form className="tc-toolbar admin-search" onSubmit={submitSearch} role="search">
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
      <ReviewLayout
        list={
          <div className="tc-stack">
            {!selected ? <AdminFeedback action={action} /> : null}
            <ListState list={list} empty={t('adminStores.empty')} icon={Store}>
              <DataTable
                caption={t('adminStores.title')}
                rows={list.items ?? []}
                rowKey={(s) => s.storeId}
                columns={[
                  {
                    key: 'store',
                    header: t('adminStores.store'),
                    render: (s) => <RowTitle title={s.name} meta={s.slug} />,
                  },
                  { key: 'status', header: t('adminStores.statusLabel'), render: (s) => badge(s.status) },
                  {
                    key: 'open',
                    header: t('review.details'),
                    render: (s) => (
                      <OpenButton
                        selected={s.storeId === selected?.storeId}
                        disabled={action.deciding}
                        onClick={() => open(s.storeId)}
                      />
                    ),
                  },
                ]}
              />
            </ListState>
          </div>
        }
        detail={
          selected ? (
            <DetailPanel
              itemId={selected.storeId}
              title={selected.name}
              subtitle={selected.slug}
              status={badge(selected.status)}
            >
              <AdminFeedback action={action} />
              {selected.suspensionReason ? (
                <Alert
                  tone="info"
                  title={t('adminStores.suspendedFor', { reason: selected.suspensionReason })}
                />
              ) : null}
              <Facts
                items={[
                  selected.ownerUsername ? [t('adminStores.owner'), selected.ownerUsername] : null,
                  selected.ownerVerification
                    ? [t('sellers.verification'), t(`review.status.${selected.ownerVerification}`)]
                    : null,
                  selected.ownerRestriction
                    ? [t('sellers.account'), t(`sellers.restriction.${selected.ownerRestriction}`)]
                    : null,
                ]}
              />
              {actions.length ? (
                <div className="admin-decision">
                  <TextArea
                    label={t('sellers.reason')}
                    rows={3}
                    required
                    maxLength={4000}
                    value={reason}
                    disabled={action.locked}
                    onChange={(e) => setReason(e.target.value)}
                  />
                  <div className="admin-actions admin-actions--start">
                    {actions.map((kind) => (
                      <Button
                        key={kind}
                        variant={kind === 'SUSPEND' ? 'danger' : 'secondary'}
                        disabled={!reason.trim() || (action.deciding && action.busy !== kind)}
                        loading={action.busy === kind}
                        onClick={() =>
                          void action.run(
                            kind,
                            async (isCurrent) => {
                              const updated = await api.admin.changeStoreLifecycle(
                                selected.storeId,
                                kind,
                                reason.trim(),
                              );
                              if (isCurrent()) {
                                setSelected(updated);
                                setReason('');
                              }
                              await list.reload();
                            },
                            {
                              success: t('adminStores.changed'),
                              label: `${t(`adminStores.action.${kind}`)}: ${selected.name}`,
                            },
                          )
                        }
                      >
                        {t(`adminStores.action.${kind}`)}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="app-muted">{t('adminStores.noActions')}</p>
              )}
            </DetailPanel>
          ) : null
        }
      />
    </div>
  );
}
