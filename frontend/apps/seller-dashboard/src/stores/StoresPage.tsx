import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Plus, Store as StoreIcon } from 'lucide-react';
import type { QuotaUsage, StoreSummaryList } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  LoadingIndicator,
  PageHeader,
  StatusBadge,
  TextField,
} from '@telecart/ui';
import { api } from '../api';
import { useAuth } from '../auth/useAuth';
import { errorText, fieldError } from '../auth/errors';
import { ActionFeedback } from './hooks';
import { useAction } from './actions';
import { proposeSlug, STORE_TONE } from './format';

/** SCR-SEL-009 and SCR-SEL-010: owned stores, quota and store creation (FR-STORE-001 to FR-STORE-004). */
export function StoresPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { handleAuthError } = useAuth();
  const action = useAction();
  const [stores, setStores] = useState<StoreSummaryList | null>(null);
  const [quota, setQuota] = useState<QuotaUsage | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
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
  }, [handleAuthError]);

  if (loadError) return <ErrorMessage title={errorText(t, loadError)} />;
  if (!stores || !quota) return <LoadingIndicator label={t('auth.common.loading')} />;
  const full = quota.stores.counted >= quota.stores.limit;

  async function create(event: FormEvent) {
    event.preventDefault();
    await action.run('create', async () => {
      const store = await api.seller.createStore({
        name: form.name,
        slug: form.slug,
        primaryCurrency: form.primaryCurrency,
      });
      navigate(`/stores/${store.storeId}`);
    });
  }

  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader
        eyebrow={t('nav.stores')}
        title={t('stores.title')}
        description={t('stores.quota', { counted: quota.stores.counted, limit: quota.stores.limit })}
      />
      {stores.items.length === 0 ? (
        <div className="tc-card">
          <EmptyState title={t('stores.empty')} icon={StoreIcon}>
            <p>{t('stores.emptyText')}</p>
          </EmptyState>
        </div>
      ) : (
        <ul className="dash-list" aria-label={t('stores.title')}>
          {stores.items.map((s) => (
            <li key={s.storeId}>
              <div className="dash-list__main">
                <Link className="dash-list__title" to={`/stores/${s.storeId}`}>
                  {s.name}
                </Link>
                <span className="dash-list__meta">{s.slug}</span>
              </div>
              <StatusBadge tone={STORE_TONE[s.status] ?? 'neutral'}>
                {t(`stores.status.${s.status}`)}
              </StatusBadge>
            </li>
          ))}
        </ul>
      )}
      <Card
        title={t('stores.createTitle')}
        icon={Plus}
        subtitle={full ? t('stores.quotaFull') : t('stores.createText')}
      >
        <ActionFeedback action={action} />
        <form className="tc-stack" onSubmit={(e) => void create(e)} noValidate>
          <div className="dash-form-grid">
            <TextField
              label={t('stores.name')}
              value={form.name}
              maxLength={80}
              error={fieldError(t, action.error, 'name')}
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
            <label className="tc-field">
              <span className="tc-field__label">{t('stores.currency')}</span>
              <select
                className="dash-select"
                value={form.primaryCurrency}
                onChange={(e) => setForm((f) => ({ ...f, primaryCurrency: e.target.value as 'USD' | 'KHR' }))}
                disabled={full}
              >
                <option value="USD">USD</option>
                <option value="KHR">KHR (៛)</option>
              </select>
              <span className="tc-field__hint">{t('stores.currencyHint')}</span>
            </label>
          </div>
          <div>
            <Button
              type="submit"
              icon={Plus}
              loading={action.busy === 'create'}
              disabled={full || !form.name.trim() || !form.slug}
            >
              {t('stores.create')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
