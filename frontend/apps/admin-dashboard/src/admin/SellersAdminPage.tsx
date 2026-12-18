import { useEffect, useState, type FormEvent } from 'react';
import { Search, Users } from 'lucide-react';
import type { AdminSeller } from '@telecart/api-client';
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
  ACTIVE: ['RESTRICT', 'LOCKDOWN', 'REVOKE_VERIFICATION'],
  RESTRICTED: ['REINSTATE', 'LOCKDOWN'],
  SECURITY_LOCKDOWN: [],
  DEACTIVATED: [],
};

/** SCR-ADM-006: sellers, restrictions (SM-01b) and store-limit exceptions (FR-ADMIN-002, FR-ADMIN-017, RD-J09). */
export function SellersAdminPage() {
  const { t, i18n } = useTranslation();
  const { handleAuthError } = useAdminAuth();
  const action = useAdminAction();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<AdminSeller[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [selected, setSelected] = useState<AdminSeller | null>(null);
  const [reason, setReason] = useState('');
  const [limit, setLimit] = useState('4');

  useEffect(() => {
    let active = true;
    api.admin
      .sellers(search || undefined)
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

  function transition(sellerId: string, kind: string) {
    void action.run(
      kind,
      async () => {
        setSelected(await api.admin.changeSellerRestriction(sellerId, kind, reason.trim()));
        setReason('');
        setItems((await api.admin.sellers(search || undefined)).items);
      },
      t('sellers.changed'),
    );
  }

  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader eyebrow={t('nav.sellers')} title={t('sellers.title')} description={t('sellers.text')} />
      <form className="tc-toolbar" onSubmit={submitSearch} role="search">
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
      {error ? <ErrorMessage title={errorText(t, error)} /> : null}
      {!items ? (
        <LoadingIndicator label={t('auth.common.loading')} />
      ) : items.length === 0 ? (
        <div className="tc-card">
          <EmptyState title={t('sellers.empty')} icon={Users} />
        </div>
      ) : (
        <ul className="dash-list">
          {items.map((s) => (
            <li key={s.sellerId}>
              <div className="dash-list__main">
                <span className="dash-list__title">{s.username}</span>
                <span className="dash-list__meta">
                  {t('sellers.meta', {
                    stores: s.storeCount,
                    created: new Date(s.createdAt).toLocaleDateString(i18n.language),
                  })}
                </span>
              </div>
              <div className="dash-inline">
                <StatusBadge tone="neutral">
                  {t(`review.status.${s.verification}`, { defaultValue: s.verification })}
                </StatusBadge>
                <StatusBadge tone={s.restriction === 'ACTIVE' ? 'success' : 'danger'}>
                  {t(`sellers.restriction.${s.restriction}`)}
                </StatusBadge>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSelected(s);
                    setReason('');
                  }}
                >
                  {t('review.open')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {selected ? (
        <Card
          title={selected.username}
          icon={Users}
          subtitle={t(`sellers.restriction.${selected.restriction}`)}
        >
          <AdminFeedback action={action} />
          <TextArea
            label={t('sellers.reason')}
            rows={3}
            required
            maxLength={4000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="dash-inline">
            {(ACTIONS[selected.restriction] ?? []).map((kind) => (
              <Button
                key={kind}
                variant={kind === 'REINSTATE' ? 'primary' : 'danger'}
                disabled={!reason.trim()}
                loading={action.busy === kind}
                onClick={() => transition(selected.sellerId, kind)}
              >
                {t(`sellers.action.${kind}`)}
              </Button>
            ))}
          </div>
          {selected.restriction === 'SECURITY_LOCKDOWN' ? (
            <p className="app-muted">{t('sellers.lockdownNote')}</p>
          ) : null}
          <div className="dash-zone">
            <strong>{t('sellers.limitTitle')}</strong>
            <div className="tc-toolbar">
              <TextField
                label={t('sellers.limitValue')}
                inputMode="numeric"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
              />
              <Button
                variant="secondary"
                disabled={!reason.trim() || !Number(limit)}
                loading={action.busy === 'limit'}
                onClick={() =>
                  void action.run(
                    'limit',
                    async () => {
                      await api.admin.grantStoreLimit(selected.sellerId, Number(limit), reason.trim());
                      setReason('');
                    },
                    t('sellers.limitGranted'),
                  )
                }
              >
                {t('sellers.limitButton')}
              </Button>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
