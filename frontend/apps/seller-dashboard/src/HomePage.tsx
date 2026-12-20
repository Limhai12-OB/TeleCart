import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  BadgeCheck,
  Mail,
  Plus,
  Rocket,
  SlidersHorizontal,
  Store as StoreIcon,
  Warehouse,
} from 'lucide-react';
import type { PublicationChecklist, SellerAccount, StoreSummaryList } from '@telecart/api-client';
import { List, ListRow, ListSkeleton, PageHeader, StatusBadge, type ListRowTone } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import { ServiceStatus } from './ServiceStatus';
import { api } from './api';
import { useAuth } from './auth/useAuth';
import { currentStore, rememberActiveStore } from './stores/activeStore';
import { nextItem } from './stores/checklist';
import { STORE_TONE } from './stores/format';
import { LoadError } from './stores/LoadError';

type Summary = StoreSummaryList['items'][number];
type HomeData = {
  account?: SellerAccount;
  stores?: Summary[];
  store?: Summary;
  checklist?: PublicationChecklist;
  checklistFailed?: boolean;
};

/** Only these states have setup steps left; the other states are explained on their own. */
const WITH_SETUP = ['DRAFT', 'PAUSED'];
/** A suspended or closing store needs something else first, so "Add product" is not offered. */
const SELLING = ['DRAFT', 'PUBLISHED', 'PAUSED'];
const STORE_ROW_TONE: Record<string, ListRowTone> = {
  DRAFT: 'brand',
  PUBLISHED: 'success',
  PAUSED: 'warning',
  SUSPENDED: 'danger',
  CLOSING: 'warning',
  CLOSED: 'neutral',
};

/** Home (SW-01 / SM-03): what needs attention, from real account and store data only. */
export function HomePage() {
  const { t } = useTranslation();
  const { session, handleAuthError } = useAuth();
  const [data, setData] = useState<HomeData | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const fail = (e: unknown) => {
      handleAuthError(e);
      return undefined;
    };
    void (async () => {
      const [account, list] = await Promise.all([
        api.seller.account().catch(fail),
        api.seller.stores().catch(fail),
      ]);
      const stores = list?.items;
      const store = stores ? currentStore(stores) : undefined;
      const setup = !!store && WITH_SETUP.includes(store.status);
      const checklist = setup ? await api.seller.checklist(store.storeId).catch(fail) : undefined;
      if (active) setData({ account, stores, store, checklist, checklistFailed: setup && !checklist });
    })();
    return () => {
      active = false;
    };
  }, [handleAuthError, attempt]);

  const retry = () => {
    setData(null);
    setAttempt((n) => n + 1);
  };
  const failed = !!data && (!data.account || !data.stores);
  const emailVerified = data?.account?.recoveryEmailVerified ?? session?.emailVerified ?? false;
  const verification = data?.account?.verification;
  const store = data?.store;
  const base = store ? `/stores/${store.storeId}` : '';
  const choose = data?.stores && !store ? data.stores.filter((s) => s.status !== 'CLOSED') : [];
  const createStore = !!data?.stores && !store && choose.length === 0;
  const editable = !!store && store.status !== 'CLOSED';
  const state = store?.status === 'DRAFT' && data?.checklist?.ready ? 'READY' : store?.status;
  const nothingToDo =
    !!data && !failed && emailVerified && verification === 'APPROVED' && store?.status === 'PUBLISHED';

  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader
        title={t('page.welcome', { username: session?.username ?? '' })}
        actions={
          store && SELLING.includes(store.status) ? (
            <Link className="tc-button tc-button--primary" to={`${base}/products/new`}>
              <Plus size={18} aria-hidden="true" />
              {t('home.addProduct')}
            </Link>
          ) : undefined
        }
      />
      <section className="tc-stack" aria-labelledby="home-next">
        <h2 id="home-next" className="seller-section-title">
          {choose.length > 0 ? t('home.chooseStore') : t('home.attentionTitle')}
        </h2>
        {failed ? <LoadError message={t('home.loadError')} onRetry={retry} /> : null}
        {!data ? <ListSkeleton label={t('auth.common.loading')} rows={2} /> : null}
        {choose.length > 0 ? (
          <>
            <p className="app-muted">{t('home.chooseStoreText')}</p>
            <List label={t('home.chooseStore')}>
              {choose.map((s) => (
                <ListRow
                  key={s.storeId}
                  icon={StoreIcon}
                  title={s.name}
                  trailing={
                    <StatusBadge tone={STORE_TONE[s.status] ?? 'neutral'}>
                      {t(`stores.status.${s.status}`)}
                    </StatusBadge>
                  }
                  renderLink={(p) => (
                    <Link
                      to="/"
                      {...p}
                      onClick={() => {
                        rememberActiveStore(s.storeId);
                        retry();
                      }}
                    />
                  )}
                />
              ))}
            </List>
          </>
        ) : null}
        {data ? (
          <List label={t('home.attentionTitle')}>
            {createStore ? (
              <ListRow
                icon={Plus}
                tone="brand"
                title={t('home.createStore')}
                meta={t('home.createStoreText')}
                renderLink={(p) => <Link to="/stores" {...p} />}
              />
            ) : null}
            {store && state ? (
              <ListRow
                icon={StoreIcon}
                tone={STORE_ROW_TONE[store.status] ?? 'neutral'}
                title={t(`home.store.${state}`, { name: store.name })}
                meta={t(`home.storeText.${state}`)}
                renderLink={(p) => (
                  <Link to={WITH_SETUP.includes(store.status) ? `${base}/publication` : base} {...p} />
                )}
              />
            ) : null}
            {!emailVerified ? (
              <ListRow
                icon={Mail}
                tone="warning"
                title={t('home.email')}
                meta={t('home.emailText')}
                renderLink={(p) => <Link to="/settings/security" {...p} />}
              />
            ) : null}
            {verification && verification !== 'APPROVED' ? (
              <ListRow
                icon={BadgeCheck}
                tone={verification === 'PENDING_REVIEW' ? 'neutral' : 'warning'}
                title={t('home.verification')}
                meta={
                  verification === 'PENDING_REVIEW'
                    ? t('home.verificationPending')
                    : t(`verify.status.${verification}`)
                }
                renderLink={(p) => <Link to="/verification" {...p} />}
              />
            ) : null}
          </List>
        ) : null}
        {nothingToDo ? <p className="app-muted">{t('home.allDone')}</p> : null}
      </section>
      {store && data?.checklist ? (
        <SetupProgress checklist={data.checklist} to={`${base}/publication`} />
      ) : null}
      {data?.checklistFailed && !failed ? (
        <LoadError message={t('home.checklistError')} onRetry={retry} />
      ) : null}
      {editable ? (
        <section className="tc-stack" aria-labelledby="home-quick">
          <h2 id="home-quick" className="seller-section-title">
            {t('home.quickTitle')}
          </h2>
          <List label={t('home.quickTitle')}>
            <ListRow
              icon={Warehouse}
              title={t('home.updateStock')}
              renderLink={(p) => <Link to={`${base}/inventory`} {...p} />}
            />
            <ListRow
              icon={SlidersHorizontal}
              title={t('home.storeSettings')}
              renderLink={(p) => <Link to={base} {...p} />}
            />
          </List>
        </section>
      ) : null}
      <footer className="seller-home-note">
        <p>{t('common:foundation.notice')}</p>
        <p>{t('home.earlyBuild')}</p>
        <section aria-label={t('page.systemTitle')}>
          <ServiceStatus />
        </section>
      </footer>
    </div>
  );
}

/** Setup progress of a draft or paused store: how far it is and the next step for the seller. */
function SetupProgress({ checklist, to }: { checklist: PublicationChecklist; to: string }) {
  const { t } = useTranslation();
  const total = checklist.items.length;
  const done = checklist.items.filter((i) => i.satisfied).length;
  const next = nextItem(checklist.items);
  if (total === 0 || done === total) return null;
  return (
    <section className="tc-stack seller-setup" aria-labelledby="home-setup">
      <div className="dash-section-head">
        <h2 id="home-setup" className="seller-section-title">
          {t('home.setupTitle')}
        </h2>
        <span className="app-muted">{t('home.storeProgress', { done, total })}</span>
      </div>
      <div className="seller-progress" aria-hidden="true">
        {checklist.items.map((item, i) => (
          <span key={item.code} data-done={i < done} />
        ))}
      </div>
      <p>
        {next
          ? t('home.nextStep', {
              item: t(`publish.item.${next.code}`, { defaultValue: t('publish.item.OTHER') }),
            })
          : t('home.waitingOnly')}
      </p>
      <div>
        <Link className="tc-button tc-button--secondary" to={to}>
          <Rocket size={18} aria-hidden="true" />
          {t('home.setupOpen')}
        </Link>
      </div>
    </section>
  );
}
