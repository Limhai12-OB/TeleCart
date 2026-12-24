import { useState } from 'react';
import { Link } from 'react-router';
import {
  CheckCircle2,
  FolderTree,
  ChevronRight,
  Circle,
  Clock,
  CreditCard,
  FileText,
  Lock,
  PauseCircle,
  PlayCircle,
  Plus,
  Share2,
  ShieldCheck,
  Store as StoreIcon,
  Truck,
  UserRound,
} from 'lucide-react';
import {
  Alert,
  Button,
  EmptyState,
  LoadingIndicator,
  Select,
  StatusBadge,
  TextField,
  toneFor,
} from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { PublicationChecklist, SellerIdentity, Store } from '@telecart/api-client';
import { api } from '../api';
import { ActionResult, LoadFailed } from '../shared';
import { useAction, useLoad } from '../lib';
import { useStores } from './storeState';
import { itemState } from './rules';
import { OrderRequestsCard } from '../orders/OrderRequests';

/** Where the seller completes each requirement in this app; undefined when TeleCart completes it. */
const PLACE: Record<string, string | undefined> = {
  SELLER_VERIFIED: '/account/verification',
  RECOVERY_EMAIL: '/account#email',
  STORE_NAME: '/store/profile',
  SLUG: '/store/profile',
  CONTACT_TELEGRAM: '/store/profile',
  FULFILLMENT: '/store/delivery',
  PAYMENT_METHOD: '/store/payments',
  POLICY: '/store/policies',
  PLATFORM_POLICIES: '/store/policies#platform-policies',
  DISCLOSURES: '/store/policies#disclosures',
};

const ICON = { done: CheckCircle2, todo: Circle, review: Clock, blocked: Lock } as const;

function Readiness({
  checklist,
  identity,
}: {
  checklist: PublicationChecklist;
  identity: SellerIdentity | null;
}) {
  const { t } = useTranslation();
  const done = checklist.items.filter((i) => i.satisfied).length;
  return (
    <section className="mini-card mini-form" aria-labelledby="ready-title">
      <h2 id="ready-title" className="mini-section-title">
        {t('dashboard.readyTitle')}
      </h2>
      <p>{t('dashboard.progress', { done, total: checklist.items.length })}</p>
      <progress className="mini-progress" max={checklist.items.length} value={done} aria-hidden="true" />
      <ul className="mini-checklist">
        {checklist.items.map((item) => {
          const state = itemState(item, identity);
          const Icon = ICON[state];
          const place = state === 'todo' ? PLACE[item.code] : undefined;
          const body = (
            <>
              <Icon
                size={20}
                aria-hidden="true"
                className={`mini-checklist__icon mini-checklist__icon--${state}`}
              />
              <span className="mini-checklist__text">
                <span className="mini-checklist__label">
                  {t(`checklist.${item.code}`, { defaultValue: item.code })}
                </span>
                <span className="mini-muted">
                  {state === 'blocked'
                    ? t('checklist.blocked')
                    : state === 'review'
                      ? t('checklist.review')
                      : state === 'done'
                        ? t('checklist.done')
                        : t(`checklist.why.${item.code}`, { defaultValue: t('checklist.todo') })}
                </span>
              </span>
              {place ? <ChevronRight size={18} aria-hidden="true" /> : null}
            </>
          );
          return (
            <li key={item.code}>
              {place ? (
                <Link className="mini-checklist__row" to={place}>
                  {body}
                </Link>
              ) : (
                <div className="mini-checklist__row">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function AccountAlerts({ identity }: { identity: SellerIdentity | null }) {
  const { t } = useTranslation();
  if (!identity) return null;
  const alerts: { key: string; to: string }[] = [];
  if (identity.verificationStatus === 'REJECTED')
    alerts.push({ key: 'rejected', to: '/account/verification' });
  if (identity.restriction !== 'ACTIVE' && identity.restriction !== 'NONE')
    alerts.push({ key: 'restricted', to: '/account' });
  if (!identity.recoveryEmailVerified) alerts.push({ key: 'email', to: '/account#email' });
  if (!identity.passwordSet) alerts.push({ key: 'password', to: '/account#password' });
  if (alerts.length === 0) return null;
  return (
    <section aria-label={t('dashboard.alertsLabel')} className="mini-stack">
      {alerts.map((a) => (
        <Alert
          key={a.key}
          tone={a.key === 'rejected' || a.key === 'restricted' ? 'warning' : 'info'}
          title={t(`dashboard.alert.${a.key}`)}
          action={
            <Link className="tc-button tc-button--secondary tc-button--sm" to={a.to}>
              {t('dashboard.alertAction')}
            </Link>
          }
        />
      ))}
    </section>
  );
}

function Shortcuts() {
  const { t } = useTranslation();
  const items = [
    { to: '/store/profile', icon: StoreIcon, label: t('nav.profile') },
    { to: '/store/categories', icon: FolderTree, label: t('nav.categories') },
    { to: '/store/payments', icon: CreditCard, label: t('nav.payments') },
    { to: '/store/delivery', icon: Truck, label: t('nav.delivery') },
    { to: '/store/policies', icon: FileText, label: t('nav.policies') },
    { to: '/store/share', icon: Share2, label: t('nav.share') },
    { to: '/account/verification', icon: ShieldCheck, label: t('nav.verification') },
    { to: '/account', icon: UserRound, label: t('nav.account') },
  ];
  return (
    <nav className="mini-card" aria-labelledby="manage-title">
      <h2 id="manage-title" className="mini-section-title">
        {t('dashboard.manageTitle')}
      </h2>
      <ul className="mini-links">
        {items.map(({ to, icon: Icon, label }) => (
          <li key={to}>
            <Link to={to}>
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Pause and resume with the existing state machine; closure stays on the website (RD-N05). */
function Lifecycle({ store, onChange }: { store: Store; onChange: () => void }) {
  const { t } = useTranslation();
  const action = useAction();
  const [reason, setReason] = useState('');
  return (
    <section className="mini-card mini-form" aria-labelledby="lifecycle-title">
      <h2 id="lifecycle-title" className="mini-section-title">
        {t('lifecycle.title')}
      </h2>
      <ActionResult action={action} />
      {store.status === 'PUBLISHED' ? (
        <>
          <p>{t('lifecycle.pauseText')}</p>
          <TextField
            label={t('lifecycle.reason')}
            maxLength={100}
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value)}
          />
          <Button
            variant="secondary"
            icon={PauseCircle}
            disabled={reason.trim() === ''}
            loading={action.busy === 'pause'}
            onClick={() =>
              void action
                .run('pause', () => api.seller.pause(store.storeId, reason.trim()), t('lifecycle.paused'))
                .then((r) => r && onChange())
            }
          >
            {t('lifecycle.pause')}
          </Button>
        </>
      ) : store.status === 'PAUSED' ? (
        <>
          <p>{t('lifecycle.resumeText')}</p>
          <Button
            icon={PlayCircle}
            loading={action.busy === 'resume'}
            onClick={() =>
              void action
                .run('resume', () => api.seller.resume(store.storeId), t('lifecycle.resumed'))
                .then((r) => r && onChange())
            }
          >
            {t('lifecycle.resume')}
          </Button>
        </>
      ) : (
        <p>{t(`lifecycle.state.${store.status}`)}</p>
      )}
      <p className="mini-muted">{t('lifecycle.closureOnWebsite')}</p>
    </section>
  );
}

function Publish({
  store,
  checklist,
  onChange,
}: {
  store: Store;
  checklist: PublicationChecklist;
  onChange: () => void;
}) {
  const { t } = useTranslation();
  const action = useAction();
  if (store.status !== 'DRAFT') return null;
  return (
    <section className="mini-card mini-form" aria-labelledby="publish-title">
      <h2 id="publish-title" className="mini-section-title">
        {t('publish.title')}
      </h2>
      <ActionResult action={action} />
      {checklist.ready ? (
        <>
          <p>{t('publish.readyText')}</p>
          <Button
            loading={action.busy === 'publish'}
            onClick={() =>
              void action
                .run('publish', () => api.seller.publish(store.storeId), t('publish.done'))
                .then((r) => r && onChange())
            }
          >
            {t('publish.action')}
          </Button>
        </>
      ) : (
        <p>{t('publish.notReady')}</p>
      )}
    </section>
  );
}

function StoreSwitcher() {
  const { t } = useTranslation();
  const { stores, current, select, canCreate } = useStores();
  if (!stores || !current) return null;
  return (
    <div className="mini-switcher">
      {stores.length > 1 ? (
        <Select
          label={t('dashboard.switch')}
          value={current.storeId}
          onChange={(e) => select(e.currentTarget.value)}
          options={stores.map((s) => ({ value: s.storeId, label: `${s.name} · ${t(`status.${s.status}`)}` }))}
        />
      ) : null}
      {canCreate ? (
        <Link className="tc-button tc-button--ghost tc-button--sm" to="/stores/new">
          <Plus size={16} aria-hidden="true" /> {t('dashboard.addStore')}
        </Link>
      ) : null}
    </div>
  );
}

export function Dashboard() {
  const { t } = useTranslation();
  const { stores, current, failed, reload, canCreate, quota } = useStores();
  const identity = useLoad(() => api.sellerApp.identity(), 'identity');
  const storeId = current?.storeId ?? null;
  const store = useLoad(storeId ? () => api.seller.store(storeId) : null, `store:${storeId}`);
  const checklist = useLoad(storeId ? () => api.seller.checklist(storeId) : null, `checklist:${storeId}`);
  const refresh = () => {
    store.reload();
    checklist.reload();
    reload();
  };

  if (failed) return <LoadFailed onRetry={reload} />;
  if (!stores) return <LoadingIndicator label={t('dashboard.loading')} />;
  if (stores.length === 0 || !current) {
    return (
      <div className="mini-stack">
        <AccountAlerts identity={identity.data} />
        <section className="mini-card">
          <EmptyState
            headingLevel={1}
            icon={StoreIcon}
            title={t('dashboard.emptyTitle')}
            action={
              canCreate ? (
                <Link className="tc-button tc-button--primary" to="/stores/new">
                  {t('dashboard.create')}
                </Link>
              ) : null
            }
          >
            <p>{t('dashboard.emptyText')}</p>
          </EmptyState>
          {!canCreate && quota ? (
            <p className="mini-muted">{t('create.quotaText', { limit: quota.stores.limit })}</p>
          ) : null}
          <ol className="mini-steps mini-steps--numbered">
            <li>{t('dashboard.step1')}</li>
            <li>{t('dashboard.step2')}</li>
            <li>{t('dashboard.step3')}</li>
          </ol>
        </section>
      </div>
    );
  }

  return (
    <div className="mini-stack">
      <section className="mini-store-head" aria-labelledby="store-title">
        <div className="mini-store-head__row">
          <h1 id="store-title">{current.name}</h1>
          <StatusBadge tone={toneFor(current.status)}>{t(`status.${current.status}`)}</StatusBadge>
        </div>
        <StoreSwitcher />
      </section>
      <AccountAlerts identity={identity.data} />
      {checklist.failed || store.failed ? (
        <LoadFailed onRetry={refresh} />
      ) : !checklist.data || !store.data ? (
        <LoadingIndicator label={t('dashboard.loading')} />
      ) : (
        <>
          {store.data.status === 'DRAFT' || store.data.status === 'PUBLISHED' ? (
            <Readiness checklist={checklist.data} identity={identity.data} />
          ) : null}
          <Publish store={store.data} checklist={checklist.data} onChange={refresh} />
          <OrderRequestsCard storeId={store.data.storeId} />
          <Shortcuts />
          <Lifecycle store={store.data} onChange={refresh} />
        </>
      )}
      <p className="mini-muted">{t('dashboard.noFigures')}</p>
    </div>
  );
}
