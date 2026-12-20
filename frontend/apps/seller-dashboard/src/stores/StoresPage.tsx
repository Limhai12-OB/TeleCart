import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Plus, Store as StoreIcon } from 'lucide-react';
import type { QuotaUsage, StoreSummaryList } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Button,
  Card,
  EmptyState,
  FormActions,
  FormGrid,
  List,
  ListRow,
  LoadingIndicator,
  PageHeader,
  Select,
  StatusBadge,
  TextField,
} from '@telecart/ui';
import { api } from '../api';
import { useAuth } from '../auth/useAuth';
import { errorText, fieldError } from '../auth/errors';
import { ActionFeedback } from './hooks';
import { useAction } from './actions';
import { proposeSlug, STORE_TONE } from './format';
import { LoadError } from './LoadError';
import { useRetry } from './useRetry';

/** SCR-SEL-009 and SCR-SEL-010: owned stores, quota and store creation (FR-STORE-001 to FR-STORE-004). */
export function StoresPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { handleAuthError } = useAuth();
  const action = useAction();
  const [stores, setStores] = useState<StoreSummaryList | null>(null);
  const [quota, setQuota] = useState<QuotaUsage | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const { attempt, retry } = useRetry(setLoadError);
  const [form, setForm] = useState({
    name: '',
    slug: '',
    primaryCurrency: 'USD' as 'USD' | 'KHR',
    slugTouched: false,
  });

  useEffect(() => {
    let active = true;
    Promise.all([api.seller.stores(), api.seller.quotas()])
      .then(([s, q]) => {
        if (!active) return;
        setStores(s);
        setQuota(q);
      })
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setLoadError(e);
      });
    return () => {
      active = false;
    };
  }, [handleAuthError, attempt]);

  if (loadError) {
    return (
      <div className="tc-stack tc-stack--lg">
        <PageHeader title={t('stores.title')} />
        <LoadError message={errorText(t, loadError)} onRetry={retry} />
      </div>
    );
  }
  if (!stores || !quota) return <LoadingIndicator label={t('auth.common.loading')} />;
  const full = quota.stores.counted >= quota.stores.limit;

  async function create(event: FormEvent) {
    event.preventDefault();
    await action.run(
      'create',
      async (isCurrent) => {
        const store = await api.seller.createStore({
          name: form.name,
          slug: form.slug,
          primaryCurrency: form.primaryCurrency,
        });
        // The seller may have left meanwhile: a late answer never moves them to another page.
        if (isCurrent()) navigate(`/stores/${store.storeId}`);
      },
      { label: `${t('stores.create')}: ${form.name}` },
    );
  }

  return (
    <div className="tc-stack tc-stack--lg seller-form">
      <PageHeader
        title={t('stores.title')}
        description={t('stores.quota', { counted: quota.stores.counted, limit: quota.stores.limit })}
      />
      {stores.items.length === 0 ? (
        <EmptyState title={t('stores.empty')} icon={StoreIcon}>
          <p>{t('stores.emptyText')}</p>
        </EmptyState>
      ) : (
        <List label={t('stores.title')}>
          {stores.items.map((s) => (
            <ListRow
              key={s.storeId}
              icon={StoreIcon}
              title={s.name}
              meta={s.slug}
              trailing={
                <StatusBadge tone={STORE_TONE[s.status] ?? 'neutral'}>
                  {t(`stores.status.${s.status}`)}
                </StatusBadge>
              }
              renderLink={(p) => <Link to={`/stores/${s.storeId}`} {...p} />}
            />
          ))}
        </List>
      )}
      <Card
        title={t('stores.createTitle')}
        icon={Plus}
        subtitle={full ? t('stores.quotaFull') : t('stores.createText')}
      >
        <ActionFeedback action={action} />
        <form className="tc-stack" onSubmit={(e) => void create(e)} noValidate>
          <FormGrid>
            <TextField
              label={t('stores.name')}
              value={form.name}
              maxLength={80}
              error={fieldError(t, action.error, 'name', 'storeName')}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  name: e.target.value,
                  slug: f.slugTouched ? f.slug : proposeSlug(e.target.value),
                }))
              }
              disabled={full}
              required
            />
            <TextField
              label={t('stores.slug')}
              hint={t('stores.slugHint')}
              value={form.slug}
              maxLength={32}
              error={fieldError(t, action.error, 'slug')}
              onChange={(e) =>
                setForm((f) => ({ ...f, slug: e.target.value.toLowerCase(), slugTouched: true }))
              }
              disabled={full}
              required
            />
            <Select
              label={t('stores.currency')}
              hint={t('stores.currencyHint')}
              value={form.primaryCurrency}
              onChange={(e) => setForm((f) => ({ ...f, primaryCurrency: e.target.value as 'USD' | 'KHR' }))}
              disabled={full}
              options={[
                { value: 'USD', label: 'USD ($)' },
                { value: 'KHR', label: 'KHR (៛)' },
              ]}
            />
          </FormGrid>
          <FormActions>
            <Button
              type="submit"
              icon={Plus}
              loading={action.busy === 'create'}
              disabled={action.running || full || !form.name.trim() || !form.slug}
            >
              {t('stores.create')}
            </Button>
          </FormActions>
        </form>
      </Card>
    </div>
  );
}
