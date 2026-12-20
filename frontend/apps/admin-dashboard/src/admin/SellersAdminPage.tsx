import { useCallback, useState, type FormEvent } from 'react';
import { Search, Users } from 'lucide-react';
import type { AdminSeller } from '@telecart/api-client';
import { formatDate, useTranslation } from '@telecart/i18n';
import { Button, DataTable, PageHeader, StatusBadge, TextArea, TextField, toneFor } from '@telecart/ui';
import { api } from '../api';
import { AdminFeedback } from './hooks';
import { DetailPanel, Facts, ListState, OpenButton, ReviewLayout, RowTitle } from './review';
import { useAdminAction } from './useAdminAction';
import { useAdminList } from './useAdminList';

const ACTIONS: Record<string, string[]> = {
  ACTIVE: ['RESTRICT', 'LOCKDOWN', 'REVOKE_VERIFICATION'],
  RESTRICTED: ['REINSTATE', 'LOCKDOWN'],
  SECURITY_LOCKDOWN: [],
  DEACTIVATED: [],
};

/** SCR-ADM-006: sellers, restrictions (SM-01b) and store-limit exceptions (FR-ADMIN-002, FR-ADMIN-017, RD-J09). */
export function SellersAdminPage() {
  const { t, i18n } = useTranslation();
  const action = useAdminAction();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const list = useAdminList<AdminSeller>(useCallback(() => api.admin.sellers(search || undefined), [search]));
  const [selected, setSelected] = useState<AdminSeller | null>(null);
  const [reason, setReason] = useState('');
  const [limit, setLimit] = useState('4');

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setSearch(query.trim());
  }

  function transition({ sellerId, username }: AdminSeller, kind: string) {
    void action.run(
      kind,
      async (isCurrent) => {
        const updated = await api.admin.changeSellerRestriction(sellerId, kind, reason.trim());
        if (isCurrent()) {
          setSelected(updated);
          setReason('');
        }
        await list.reload();
      },
      { success: t('sellers.changed'), label: `${t(`sellers.action.${kind}`)}: ${username}` },
    );
  }

  const since = (seller: AdminSeller) => formatDate(seller.createdAt, i18n.language);
  const verification = (seller: AdminSeller) => (
    <StatusBadge tone={toneFor(seller.verification)}>
      {t(`review.status.${seller.verification}`, { defaultValue: seller.verification })}
    </StatusBadge>
  );
  const account = (seller: AdminSeller) => (
    <StatusBadge tone={toneFor(seller.restriction)}>
      {t(`sellers.restriction.${seller.restriction}`)}
    </StatusBadge>
  );

  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader title={t('sellers.title')} description={t('sellers.text')} />
      <form className="tc-toolbar admin-search" onSubmit={submitSearch} role="search">
        <TextField
          leadingIcon={Search}
          type="search"
          label={t('sellers.search')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button type="submit" variant="secondary">
          {t('sellers.searchButton')}
        </Button>
      </form>
      <ReviewLayout
        list={
          <ListState list={list} empty={t('sellers.empty')} icon={Users}>
            <DataTable
              caption={t('sellers.title')}
              rows={list.items ?? []}
              rowKey={(s) => s.sellerId}
              columns={[
                {
                  key: 'seller',
                  header: t('review.seller'),
                  render: (s) => (
                    <RowTitle
                      title={s.username}
                      meta={t('sellers.meta', { stores: s.storeCount, created: since(s) })}
                    />
                  ),
                },
                { key: 'verification', header: t('sellers.verification'), render: verification },
                { key: 'account', header: t('sellers.account'), render: account },
                {
                  key: 'open',
                  header: t('review.details'),
                  render: (s) => (
                    <OpenButton
                      selected={s.sellerId === selected?.sellerId}
                      disabled={action.deciding}
                      onClick={() => {
                        action.reset(); // never confirm a decision about another seller
                        setSelected(s);
                        setReason('');
                      }}
                    />
                  ),
                },
              ]}
            />
          </ListState>
        }
        detail={
          selected ? (
            <DetailPanel
              itemId={selected.sellerId}
              title={selected.username}
              subtitle={t('sellers.meta', { stores: selected.storeCount, created: since(selected) })}
              status={account(selected)}
            >
              <Facts
                items={[
                  [t('sellers.account'), t(`sellers.restriction.${selected.restriction}`)],
                  [
                    t('sellers.verification'),
                    t(`review.status.${selected.verification}`, { defaultValue: selected.verification }),
                  ],
                ]}
              />
              <AdminFeedback action={action} />
              <TextArea
                label={t('sellers.reason')}
                rows={3}
                required
                maxLength={4000}
                value={reason}
                disabled={action.locked}
                onChange={(e) => setReason(e.target.value)}
              />
              {(ACTIONS[selected.restriction] ?? []).length ? (
                <div className="admin-actions admin-actions--start">
                  {(ACTIONS[selected.restriction] ?? []).map((kind) => (
                    <Button
                      key={kind}
                      variant={kind === 'REINSTATE' ? 'primary' : 'danger'}
                      disabled={!reason.trim() || (action.deciding && action.busy !== kind)}
                      loading={action.busy === kind}
                      onClick={() => transition(selected, kind)}
                    >
                      {t(`sellers.action.${kind}`)}
                    </Button>
                  ))}
                </div>
              ) : null}
              {selected.restriction === 'SECURITY_LOCKDOWN' ? (
                <p className="app-muted">{t('sellers.lockdownNote')}</p>
              ) : null}
              <div className="admin-decision">
                <h3>{t('sellers.limitTitle')}</h3>
                <div className="tc-toolbar">
                  <TextField
                    label={t('sellers.limitValue')}
                    inputMode="numeric"
                    value={limit}
                    disabled={action.locked}
                    onChange={(e) => setLimit(e.target.value)}
                  />
                  <Button
                    variant="secondary"
                    disabled={
                      !reason.trim() || !Number(limit) || (action.deciding && action.busy !== 'limit')
                    }
                    loading={action.busy === 'limit'}
                    onClick={() =>
                      void action.run(
                        'limit',
                        async (isCurrent) => {
                          await api.admin.grantStoreLimit(selected.sellerId, Number(limit), reason.trim());
                          if (isCurrent()) setReason('');
                        },
                        {
                          success: t('sellers.limitGranted'),
                          label: `${t('sellers.limitButton')} (${limit}): ${selected.username}`,
                        },
                      )
                    }
                  >
                    {t('sellers.limitButton')}
                  </Button>
                </div>
              </div>
            </DetailPanel>
          ) : null
        }
      />
    </div>
  );
}
