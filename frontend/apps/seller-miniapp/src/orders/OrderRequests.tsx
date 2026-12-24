import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ChevronRight, ClipboardList, Info } from 'lucide-react';
import { Button, EmptyState, List, ListRow, ListSkeleton, StatusBadge } from '@telecart/ui';
import { formatDateTime, formatMoney, useTranslation } from '@telecart/i18n';
import type { SellerOrderPage, SellerOrderSummary } from '@telecart/api-client';
import { api } from '../api';
import { LoadFailed } from '../shared';
import { useLoad } from '../lib';
import { StoreGate } from '../stores/StoreGate';
import { localized, useLang } from '../catalog/logic';

const tone = (status: string) =>
  status === 'PENDING_CONFIRMATION' ? 'info' : status === 'EXPIRED' ? 'warning' : 'neutral';

/**
 * Order requests, read-only (PROMPT-016A; RD-P03 "View order"). The seller sees what was requested,
 * the contact details and when the request ends if not confirmed. Confirming, declining and delivery
 * quotes arrive with PROMPT-016B, so this screen has no order actions; the reserved stock is visible
 * on the Stock screen.
 */
function ListFor({ storeId }: { storeId: string }) {
  const { t, i18n } = useTranslation();
  const first = useLoad(() => api.seller.orders(storeId), `orders:${storeId}`);
  const [more, setMore] = useState<{ items: SellerOrderSummary[]; next?: string | null }>({ items: [] });
  const [loading, setLoading] = useState(false);
  const next = more.next === undefined ? first.data?.nextCursor : more.next;
  const items = [...(first.data?.items ?? []), ...more.items];
  const loadMore = async () => {
    if (!next || loading) return;
    setLoading(true);
    try {
      const page: SellerOrderPage = await api.seller.orders(storeId, undefined, next);
      setMore((m) => ({ items: [...m.items, ...page.items], next: page.nextCursor ?? null }));
    } catch {
      // The button stays; the seller can try again.
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="mini-stack">
      <section className="mini-intro">
        <span className="mini-intro__icon" aria-hidden="true">
          <ClipboardList size={24} />
        </span>
        <h1>{t('orders016.title')}</h1>
        <p>{t('orders016.text')}</p>
      </section>
      <p className="mini-note">
        <Info size={18} aria-hidden="true" /> {t('orders016.readOnly')}
      </p>
      {first.failed ? (
        <LoadFailed onRetry={first.reload} />
      ) : !first.data ? (
        <ListSkeleton label={t('orders016.loading')} rows={3} />
      ) : items.length === 0 ? (
        <EmptyState icon={ClipboardList} title={t('orders016.empty')}>
          <p>{t('orders016.emptyText')}</p>
        </EmptyState>
      ) : (
        <>
          <List label={t('orders016.title')}>
            {items.map((o) => (
              <ListRow
                key={o.orderId}
                renderLink={(props) => <Link to={`/orders/${o.orderId}`} {...props} />}
                title={`${o.reference} · ${o.contactName ?? ''}`}
                meta={
                  <>
                    <span>{t('orders016.items', { count: o.itemCount })}</span>
                    <span>{` · ${formatMoney(o.merchandiseTotal)}`}</span>
                    <span>{` · ${t(`orders016.method.${o.fulfillmentMethod}`)}`}</span>
                    <span>{` · ${formatDateTime(o.createdAt, i18n.language)}`}</span>
                  </>
                }
                trailing={
                  <StatusBadge tone={tone(o.status)}>{t(`orders016.status.${o.status}`)}</StatusBadge>
                }
              />
            ))}
          </List>
          {next ? (
            <Button variant="secondary" block loading={loading} onClick={() => void loadMore()}>
              {t('orders016.more')}
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}

function DetailFor({ storeId, orderId }: { storeId: string; orderId: string }) {
  const { t, i18n } = useTranslation();
  const lang = useLang();
  const order = useLoad(() => api.seller.order(storeId, orderId), `order:${storeId}:${orderId}`);
  if (order.failed) return <LoadFailed onRetry={order.reload} />;
  if (!order.data) return <ListSkeleton label={t('orders016.loading')} rows={3} />;
  const o = order.data;
  const f = o.fulfillment;
  const pending = o.status === 'PENDING_CONFIRMATION';
  return (
    <div className="mini-stack">
      <section className="mini-store-head" aria-labelledby="order-title">
        <div className="mini-store-head__row">
          <h1 id="order-title">{o.reference}</h1>
          <StatusBadge tone={tone(o.status)}>{t(`orders016.status.${o.status}`)}</StatusBadge>
        </div>
        <p className="mini-muted">{formatDateTime(o.createdAt, i18n.language)}</p>
      </section>
      <section className="mini-card">
        <p>
          {pending
            ? t('orders016.pending', { time: formatDateTime(o.confirmationDeadline, i18n.language) })
            : t(`orders016.ended.${o.endReason ?? o.status}`)}
        </p>
        {pending ? <p className="mini-muted">{t('orders016.readOnly')}</p> : null}
      </section>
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
        </dl>
      </section>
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
