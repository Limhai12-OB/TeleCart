import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ChevronRight, ClipboardList } from 'lucide-react';
import {
  Alert,
  Button,
  ChipGroup,
  EmptyState,
  List,
  ListRow,
  ListSkeleton,
  StatusBadge,
  type StatusTone,
} from '@telecart/ui';
import { formatDateTime, formatMoney, useTranslation } from '@telecart/i18n';
import type {
  OrderQuote,
  OrderStatus,
  SellerOrderPage,
  SellerOrderRequest,
  SellerOrderSummary,
} from '@telecart/api-client';
import { api } from '../api';
import { LoadFailed } from '../shared';
import { useLoad } from '../lib';
import { StoreGate } from '../stores/StoreGate';
import { localized, useLang } from '../catalog/logic';
import { OrderActions } from './OrderActions';
import { OrderProgress } from './OrderProgress';
import { OrderAftersales } from './Aftersales';
import { AftersalesQueues } from './AftersalesQueues';
import { ReplacementOrders } from './ExchangeForms';
import { FULFILLMENT_TONE, PAYMENT_TONE } from './commandLogic';

function statusTone(status: string): StatusTone {
  switch (status) {
    case 'PENDING_CONFIRMATION':
      return 'warning';
    case 'AWAITING_ACCEPTANCE':
      return 'info';
    case 'CONFIRMED':
    case 'COMPLETED':
      return 'success';
    default:
      return 'neutral';
  }
}

const QUOTE_TONE: Record<OrderQuote['status'], StatusTone> = {
  OPEN: 'info',
  SUPERSEDED: 'neutral',
  ACCEPTED: 'success',
  DECLINED: 'neutral',
  EXPIRED: 'warning',
  WITHDRAWN: 'neutral',
};

type Filter = 'ALL' | 'PENDING_CONFIRMATION' | 'AWAITING_ACCEPTANCE' | 'CONFIRMED';
const FILTERS: readonly Filter[] = ['ALL', 'PENDING_CONFIRMATION', 'AWAITING_ACCEPTANCE', 'CONFIRMED'];

/** PROMPT-016C list chips: only states that tell the seller something (not "not due" or "not started"). */
const chipPayment = (o: SellerOrderSummary) =>
  Boolean(o.paymentStatus && o.paymentStatus !== 'UNPAID' && o.paymentStatus !== 'VOID');
const chipFulfillment = (o: SellerOrderSummary) =>
  Boolean(o.fulfillmentStatus && o.fulfillmentStatus !== 'NOT_STARTED');

/** When the next step is due, if one is: the seller's answer, or the customer's quote decision. */
function deadlineText(
  t: (key: string, options: { time: string }) => string,
  o: Pick<SellerOrderSummary, 'status' | 'confirmationDeadline' | 'quoteExpiresAt'>,
  language: string,
): string | null {
  if (o.status === 'PENDING_CONFIRMATION')
    return t('orders016b.confirmBy', { time: formatDateTime(o.confirmationDeadline, language) });
  if (o.status === 'AWAITING_ACCEPTANCE' && o.quoteExpiresAt)
    return t('orders016b.answerBy', { time: formatDateTime(o.quoteExpiresAt, language) });
  return null;
}

/**
 * Order requests of the current store (PROMPT-016A list; PROMPT-016B filters, deadlines and actions).
 * Ended requests appear under All. The store comes from StoreGate, so another store's orders never
 * show here.
 */
function Page({
  storeId,
  status,
  onCount,
}: {
  storeId: string;
  status: Filter;
  onCount: (count: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const wanted: OrderStatus | undefined = status === 'ALL' ? undefined : status;
  const first = useLoad(() => api.seller.orders(storeId, wanted), `orders:${storeId}:${status}`);
  const [more, setMore] = useState<{ items: SellerOrderSummary[]; next?: string | null }>({ items: [] });
  const [loading, setLoading] = useState(false);
  const pendingCount = first.data?.pendingCount;
  useEffect(() => {
    if (pendingCount !== undefined) onCount(pendingCount);
  }, [pendingCount, onCount]);
  const next = more.next === undefined ? first.data?.nextCursor : more.next;
  const items = [
    ...(first.data?.items ?? []),
    ...more.items.filter((i) => !first.data?.items.some((x) => x.orderId === i.orderId)),
  ];
  const loadMore = async () => {
    if (!next || loading) return;
    setLoading(true);
    try {
      const page: SellerOrderPage = await api.seller.orders(storeId, wanted, next);
      setMore((m) => ({ items: [...m.items, ...page.items], next: page.nextCursor ?? null }));
    } catch {
      // The button stays; the seller can try again.
    } finally {
      setLoading(false);
    }
  };
  if (first.failed) return <LoadFailed onRetry={first.reload} />;
  if (!first.data) return <ListSkeleton label={t('orders016.loading')} rows={3} />;
  if (items.length === 0) {
    return status === 'ALL' ? (
      <EmptyState icon={ClipboardList} title={t('orders016.empty')}>
        <p>{t('orders016.emptyText')}</p>
      </EmptyState>
    ) : (
      <EmptyState icon={ClipboardList} title={t('orders016b.emptyFiltered')}>
        <p>{t('orders016b.emptyFilteredText')}</p>
      </EmptyState>
    );
  }
  return (
    <>
      <List label={t('orders016.title')}>
        {items.map((o) => {
          const due = deadlineText(t, o, i18n.language);
          return (
            <ListRow
              key={o.orderId}
              renderLink={(props) => <Link to={`/orders/${o.orderId}`} {...props} />}
              title={`${o.reference} · ${o.contactName ?? ''}`}
              meta={
                <>
                  <span>{t('orders016.items', { count: o.itemCount })}</span>
                  <span>{` · ${formatMoney(o.merchandiseTotal)}`}</span>
                  <span>{` · ${t(`orders016.method.${o.fulfillmentMethod}`)}`}</span>
                  <span>{` · ${due ?? formatDateTime(o.createdAt, i18n.language)}`}</span>
                  {chipPayment(o) || chipFulfillment(o) ? (
                    <span className="mini-chips">
                      {chipPayment(o) && o.paymentStatus ? (
                        <StatusBadge tone={PAYMENT_TONE[o.paymentStatus]}>
                          {t('orders016c.chip.payment', {
                            status: t(`orders016c.paymentStatus.${o.paymentStatus}`),
                          })}
                        </StatusBadge>
                      ) : null}
                      {chipFulfillment(o) && o.fulfillmentStatus ? (
                        <StatusBadge tone={FULFILLMENT_TONE[o.fulfillmentStatus]}>
                          {t('orders016c.chip.fulfillment', {
                            status: t(`orders016c.fulfillmentStatus.${o.fulfillmentStatus}`),
                          })}
                        </StatusBadge>
                      ) : null}
                    </span>
                  ) : null}
                </>
              }
              trailing={
                <StatusBadge tone={statusTone(o.status)}>{t(`orders016.status.${o.status}`)}</StatusBadge>
              }
            />
          );
        })}
      </List>
      {next ? (
        <Button variant="secondary" block loading={loading} onClick={() => void loadMore()}>
          {t('orders016.more')}
        </Button>
      ) : null}
    </>
  );
}

function ListFor({ storeId }: { storeId: string }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<Filter>('ALL');
  // Every page carries the store's waiting count (pendingCount), whatever the filter.
  const [count, setCount] = useState<number | undefined>(undefined);
  return (
    <div className="mini-stack">
      <section className="mini-intro">
        <span className="mini-intro__icon" aria-hidden="true">
          <ClipboardList size={24} />
        </span>
        <h1>{t('orders016.title')}</h1>
        <p>{t('orders016.text')}</p>
      </section>
      {count !== undefined ? (
        <p className="mini-note" role="status">
          {count > 0 ? t('orders016.waiting', { count }) : t('orders016b.noneWaiting')}
        </p>
      ) : null}
      <AftersalesQueues storeId={storeId} />
      <ChipGroup
        label={t('orders016b.filter.label')}
        value={status}
        onChange={setStatus}
        options={FILTERS.map((f) => ({
          value: f,
          label: t(`orders016b.filter.${f}`),
          ...(f === 'PENDING_CONFIRMATION' && count !== undefined ? { count } : {}),
        }))}
      />
      <Page key={status} storeId={storeId} status={status} onCount={setCount} />
      <p className="mini-muted">{t('orders016b.cambodiaTime')}</p>
    </div>
  );
}

function StateText({ order }: { order: SellerOrderRequest }) {
  const { t, i18n } = useTranslation();
  const time = (iso: string) => formatDateTime(iso, i18n.language);
  switch (order.status) {
    case 'PENDING_CONFIRMATION':
      return (
        <p>
          {t(
            order.fulfillment.method === 'PICKUP'
              ? 'orders016b.state.pending'
              : 'orders016b.state.pendingDelivery',
            {
              time: time(order.confirmationDeadline),
            },
          )}
        </p>
      );
    case 'AWAITING_ACCEPTANCE':
      return (
        <p>
          {t('orders016b.state.awaiting', {
            time: order.quoteExpiresAt ? time(order.quoteExpiresAt) : '',
          })}
        </p>
      );
    case 'CONFIRMED':
      return (
        <>
          <p>
            <strong>
              {t('orders016b.state.confirmed', { total: formatMoney(order.total ?? order.merchandiseTotal) })}
            </strong>
          </p>
          {order.confirmedAt ? (
            <p className="mini-muted">
              {t('orders016b.state.confirmedAt', { time: time(order.confirmedAt) })}
            </p>
          ) : null}
          {/* PROMPT-016C: payment and delivery or pickup are handled below; older answers lack them. */}
          <p>{t(order.payment ? 'orders016c.state.confirmedNext' : 'orders016b.state.confirmedNext')}</p>
        </>
      );
    case 'COMPLETED':
      return (
        <>
          <p>
            <strong>
              {t('orders016b.state.confirmed', { total: formatMoney(order.total ?? order.merchandiseTotal) })}
            </strong>
          </p>
          {order.completedAt ? (
            <p>{t('orders016c.state.completed', { time: time(order.completedAt) })}</p>
          ) : null}
        </>
      );
    default:
      return (
        <>
          <p>{t(`orders016.ended.${order.endReason ?? order.status}`)}</p>
          {order.rejectionReason ? (
            <p>
              {t('orders016b.state.rejectedReason', {
                reason: t(`orders016b.reject.${order.rejectionReason}`),
              })}
            </p>
          ) : null}
          {order.rejectionNote ? <p className="mini-muted">{order.rejectionNote}</p> : null}
        </>
      );
  }
}

function Quotes({ quotes }: { quotes: OrderQuote[] }) {
  const { t, i18n } = useTranslation();
  if (quotes.length === 0) return null;
  return (
    <section className="mini-card" aria-labelledby="quotes-title">
      <h2 id="quotes-title" className="mini-section-title">
        {t('orders016b.quotes.title')}
      </h2>
      <ol className="mini-quotes">
        {[...quotes].reverse().map((q) => (
          <li key={q.version}>
            <div className="mini-quotes__head">
              <strong>{t('orders016b.quotes.version', { version: q.version })}</strong>
              <StatusBadge tone={QUOTE_TONE[q.status]}>
                {t(`orders016b.quotes.status.${q.status}`)}
              </StatusBadge>
            </div>
            <dl className="mini-order-facts">
              <div>
                <dt>{t('orders016b.quotes.fee')}</dt>
                <dd>{formatMoney(q.deliveryFee)}</dd>
              </div>
              <div>
                <dt>{t('orders016b.quotes.total')}</dt>
                <dd>{formatMoney(q.total)}</dd>
              </div>
              {q.estimate ? (
                <div>
                  <dt>{t('orders016b.quotes.estimate')}</dt>
                  <dd>{q.estimate}</dd>
                </div>
              ) : null}
              <div>
                <dt>{t('orders016b.quotes.issued')}</dt>
                <dd>{formatDateTime(q.issuedAt, i18n.language)}</dd>
              </div>
              <div>
                <dt>{t('orders016b.quotes.expires')}</dt>
                <dd>{formatDateTime(q.expiresAt, i18n.language)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>
    </section>
  );
}

function DetailFor({ storeId, orderId }: { storeId: string; orderId: string }) {
  const { t, i18n } = useTranslation();
  const lang = useLang();
  const order = useLoad(() => api.seller.order(storeId, orderId), `order:${storeId}:${orderId}`);
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const announce = (tone: 'success' | 'warning', text: string) => {
    setNotice({ tone, text });
    // Focus moves to the result so keyboard and screen reader users hear what happened.
    requestAnimationFrame(() => noticeRef.current?.focus());
  };
  if (order.failed && !order.data) return <LoadFailed onRetry={order.reload} />;
  if (!order.data) return <ListSkeleton label={t('orders016.loading')} rows={3} />;
  const o = order.data;
  const f = o.fulfillment;
  return (
    <div className="mini-stack">
      <section className="mini-store-head" aria-labelledby="order-title">
        <div className="mini-store-head__row">
          <h1 id="order-title">{o.reference}</h1>
          <StatusBadge tone={statusTone(o.status)}>{t(`orders016.status.${o.status}`)}</StatusBadge>
        </div>
        <p className="mini-muted">{formatDateTime(o.createdAt, i18n.language)}</p>
        {o.orderKind === 'REPLACEMENT' ? (
          <p data-testid="replacement-label">
            <StatusBadge tone="info">{t('orders0171.replacement.badge')}</StatusBadge>{' '}
            {o.originOrderReference
              ? t('orders0171.replacement.for', { reference: o.originOrderReference })
              : null}
          </p>
        ) : null}
      </section>
      {(o.replacementOrders ?? []).length > 0 ? (
        <section className="mini-card" aria-labelledby="replacements-title">
          <h2 id="replacements-title" className="mini-section-title">
            {t('orders0171.replacement.title')}
          </h2>
          <ReplacementOrders items={o.replacementOrders ?? []} />
        </section>
      ) : null}
      <div ref={noticeRef} tabIndex={-1} className="mini-focus-target">
        {notice ? (
          <Alert
            tone={notice.tone}
            title={notice.tone === 'success' ? notice.text : t('orders016b.updatedTitle')}
          >
            {notice.tone === 'success' ? null : <p>{notice.text}</p>}
          </Alert>
        ) : null}
      </div>
      {order.failed ? <LoadFailed onRetry={order.reload} /> : null}
      <section className="mini-card">
        <StateText order={o} />
      </section>
      <OrderActions
        key={`${o.orderId}:${o.version}`}
        storeId={storeId}
        order={o}
        onUpdated={(updated, message) => {
          order.replace(updated);
          announce('success', message);
        }}
        onStale={(message) => {
          announce('warning', message);
          order.reload();
        }}
      />
      <OrderProgress
        key={`progress:${o.orderId}:${o.version}`}
        storeId={storeId}
        order={o}
        onUpdated={(updated, message) => {
          order.replace(updated);
          announce('success', message);
        }}
        onStale={(message) => {
          announce('warning', message);
          order.reload();
        }}
      />
      <OrderAftersales
        key={`aftersales:${o.orderId}:${o.version}`}
        storeId={storeId}
        order={o}
        onUpdated={(updated, message) => {
          order.replace(updated);
          announce('success', message);
        }}
        onStale={(message) => {
          announce('warning', message);
          order.reload();
        }}
      />
      <section className="mini-card" aria-labelledby="lines-title">
        <h2 id="lines-title" className="mini-section-title">
          {t('orders016.requested')}
        </h2>
        <ul className="mini-order-lines">
          {o.lines.map((l) => (
            <li key={l.lineId}>
              <span>
                {localized(l.productName, lang)}
                {localized(l.variantLabel, lang) ? <small> — {localized(l.variantLabel, lang)}</small> : null}
              </span>
              <span>
                {l.quantity} × {formatMoney(l.unitPrice)}
              </span>
            </li>
          ))}
        </ul>
        <dl className="mini-order-facts">
          <div>
            <dt>{t('orders016.subtotal')}</dt>
            <dd>{formatMoney(o.merchandiseTotal)}</dd>
          </div>
          <div>
            <dt>{t('orders016.fee')}</dt>
            <dd>
              {o.deliveryFeeStatus === 'NOT_APPLICABLE'
                ? t('orders016.noFee')
                : o.deliveryFee
                  ? formatMoney(o.deliveryFee)
                  : t('orders016.feePending')}
            </dd>
          </div>
          {o.exchangeCredit ? (
            <div data-testid="exchange-credit">
              <dt>{t('orders0171.replacement.credit')}</dt>
              <dd>− {formatMoney(o.exchangeCredit)}</dd>
            </div>
          ) : null}
          {o.total ? (
            <div>
              <dt>{t('orders016b.total')}</dt>
              <dd>
                <strong>{formatMoney(o.total)}</strong>
              </dd>
            </div>
          ) : null}
        </dl>
      </section>
      <Quotes quotes={o.quotes ?? []} />
      <section className="mini-card" aria-labelledby="customer-title">
        <h2 id="customer-title" className="mini-section-title">
          {t('orders016.customer')}
        </h2>
        <dl className="mini-order-facts">
          <div>
            <dt>{t('orders016.name')}</dt>
            <dd>{o.contactName}</dd>
          </div>
          <div>
            <dt>{t('orders016.phone')}</dt>
            <dd>
              <a href={`tel:${o.contactPhone}`}>{o.contactPhone}</a>
            </dd>
          </div>
          <div>
            <dt>{t('orders016.receive')}</dt>
            <dd>{t(`orders016.method.${f.method}`)}</dd>
          </div>
          {f.deliveryAddress ? (
            <div>
              <dt>{t('orders016.address')}</dt>
              <dd>{f.deliveryAddress}</dd>
            </div>
          ) : null}
          {f.preferredDeliveryService ? (
            <div>
              <dt>{t('orders016.app')}</dt>
              <dd>{f.preferredDeliveryService}</dd>
            </div>
          ) : null}
          {f.deliveryInstructions ? (
            <div>
              <dt>{t('orders016.instructions')}</dt>
              <dd>{f.deliveryInstructions}</dd>
            </div>
          ) : null}
          {f.pickup ? (
            <div>
              <dt>{t('orders016.pickup')}</dt>
              <dd>{f.pickup.location}</dd>
            </div>
          ) : null}
          <div>
            <dt>{t('orders016.payment')}</dt>
            <dd>{t(`orders016.paymentMethod.${o.paymentMethod}`)}</dd>
          </div>
          {o.note ? (
            <div>
              <dt>{t('orders016.note')}</dt>
              <dd>{o.note}</dd>
            </div>
          ) : null}
        </dl>
      </section>
      {o.history.some((e) => e.dimension === 'ORDER') ? (
        <section className="mini-card" aria-labelledby="history-title">
          <h2 id="history-title" className="mini-section-title">
            {t('orders016b.history.title')}
          </h2>
          <ol className="mini-history">
            {o.history
              .filter((e) => e.dimension === 'ORDER')
              .map((e, n) => (
                <li key={`${e.at}-${n}`}>
                  <span>
                    {e.from
                      ? t(`orders016.status.${e.to}`, { defaultValue: t('orders016b.history.created') })
                      : t('orders016b.history.created')}
                  </span>
                  <span className="mini-muted">{` · ${formatDateTime(e.at, i18n.language)}`}</span>
                </li>
              ))}
          </ol>
        </section>
      ) : null}
      <p className="mini-muted">{t('orders016b.cambodiaTime')}</p>
      <Link className="tc-button tc-button--secondary" to="/orders">
        {t('orders016.back')}
      </Link>
    </div>
  );
}

export function OrderRequests() {
  return <StoreGate>{(storeId) => <ListFor storeId={storeId} />}</StoreGate>;
}

export function OrderRequest() {
  const { orderId = '' } = useParams();
  return <StoreGate>{(storeId) => <DetailFor storeId={storeId} orderId={orderId} />}</StoreGate>;
}

/** Home card: waiting order requests of the current store, with a link to the list. */
export function OrderRequestsCard({ storeId }: { storeId: string }) {
  const { t } = useTranslation();
  const page = useLoad(() => api.seller.orders(storeId, 'PENDING_CONFIRMATION'), `orders-card:${storeId}`);
  const waiting = page.data?.pendingCount ?? 0;
  return (
    <nav className="mini-card" aria-labelledby="orders-card-title">
      <h2 id="orders-card-title" className="mini-section-title">
        {t('orders016.title')}
      </h2>
      <ul className="mini-links">
        <li>
          <Link to="/orders">
            <ClipboardList size={20} aria-hidden="true" />
            <span>
              {page.failed || !page.data ? t('orders016.open') : t('orders016.waiting', { count: waiting })}
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </Link>
        </li>
      </ul>
    </nav>
  );
}
