import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { CheckCircle2, ClipboardList, Package, RefreshCw } from 'lucide-react';
import {
  ApiError,
  type CustomerOrder,
  type CustomerOrderSummary,
  type OrderQuote,
} from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Alert,
  Button,
  Dialog,
  EmptyState,
  ErrorMessage,
  LoadingIndicator,
  Select,
  StatusBadge,
  useReconnect,
} from '@telecart/ui';
import { hapticNotify } from '@telecart/telegram';
import { api } from '../api';
import { useCustomer } from '../customer/useCustomer';
import { money, pick, shopPath, useShop } from './logic';
import {
  QUOTE_RELOAD,
  cambodiaTime,
  openQuote,
  orderProblem,
  quoteProblem,
  statusKey,
  statusTone,
} from './orderLogic';
import { PaymentCard } from './PaymentCard';
import { ProgressCard } from './ProgressCard';
import { CustomerAftersales } from './Aftersales';
import { ReplacementLink } from './Exchanges';
import { UpdatesPrompt, UpdatesToggle } from './TelegramUpdates';
import {
  FULFILLMENT_TONE,
  PAYMENT_TONE,
  isCashPayment,
  showFulfillmentChip,
  showPaymentChip,
} from './progressLogic';

const REASONS = ['', 'CHANGED_MIND', 'ORDERED_BY_MISTAKE', 'FOUND_ELSEWHERE', 'OTHER'] as const;

/**
 * CM-07/CM-08 (FR-ORDER-013, FR-RET-001; PROMPT-016A): the customer's own order request with its
 * status, items, product subtotal, method, contact details and the seller's confirmation deadline.
 * It is a request, not a purchase: no payment is due and no payable total is shown while the
 * delivery fee is pending. The customer may cancel it while the seller has not confirmed it.
 */
export function OrderPage() {
  const { t, i18n } = useTranslation();
  const { ref = '' } = useParams();
  const location = useLocation();
  const justSent = (location.state as { justSent?: boolean } | null)?.justSent === true;
  const { slug, signedIn } = useShop();
  const { webApp } = useCustomer();
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState<(typeof REASONS)[number]>('');
  const [cancelling, setCancelling] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // PROMPT-016B: the customer's answer to the store's delivery quote.
  const [declining, setDeclining] = useState(false);
  const [deciding, setDeciding] = useState(false);
  const decidingRef = useRef(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning' | 'danger'; text: string } | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!signedIn) return undefined;
    let active = true;
    api.orders
      .get(slug, ref)
      .then((o) => {
        if (!active) return;
        setOrder(o);
        setState('ready');
      })
      .catch(
        (e: unknown) => active && setState(e instanceof ApiError && e.status === 404 ? 'missing' : 'error'),
      );
    return () => {
      active = false;
    };
  }, [slug, ref, signedIn, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  useReconnect(reload);
  useEffect(() => {
    if (state === 'ready') heading.current?.focus();
  }, [state]);

  const cancel = async () => {
    if (!order || cancelling) return;
    setCancelling(true);
    setProblem(null);
    try {
      const updated = await api.orders.cancel(slug, order.reference, reason ? { reasonCode: reason } : {});
      setOrder(updated);
      setConfirm(false);
      hapticNotify(webApp, 'success');
    } catch (e) {
      setProblem(orderProblem(e));
      setConfirm(false);
      hapticNotify(webApp, 'error');
      reload();
    } finally {
      setCancelling(false);
    }
  };

  /** Accept or decline exactly the quote shown; a second tap while one is on its way does nothing. */
  const decide = async (kind: 'accept' | 'decline', quote: OrderQuote) => {
    if (!order || decidingRef.current) return;
    decidingRef.current = true;
    setDeciding(true);
    setNotice(null);
    try {
      const updated =
        kind === 'accept'
          ? await api.orders.acceptQuote(slug, order.reference, quote.version)
          : await api.orders.declineQuote(slug, order.reference, quote.version);
      setOrder(updated);
      setDeclining(false);
      setNotice({
        tone: 'success',
        text: t(kind === 'accept' ? 'order016b.quote.accepted' : 'order016b.quote.declined'),
      });
      hapticNotify(webApp, 'success');
    } catch (e) {
      const code = quoteProblem(e);
      setDeclining(false);
      setNotice({
        tone: QUOTE_RELOAD.has(code) ? 'warning' : 'danger',
        text: t(`order016b.problem.${code}`),
      });
      hapticNotify(webApp, 'error');
      if (QUOTE_RELOAD.has(code)) reload();
    } finally {
      decidingRef.current = false;
      setDeciding(false);
      requestAnimationFrame(() => noticeRef.current?.focus());
    }
  };

  if (!signedIn) {
    return (
      <div className="mini-card">
        <EmptyState headingLevel={1} icon={ClipboardList} title={t('order016.orders.title')}>
          <p>{t('order016.orders.guest')}</p>
        </EmptyState>
      </div>
    );
  }
  if (state === 'loading' && !order) return <LoadingIndicator label={t('order016.order.loading')} />;
  if (state === 'missing') {
    return (
      <div className="mini-card">
        <EmptyState
          headingLevel={1}
          icon={ClipboardList}
          title={t('order016.order.missing')}
          action={
            <Link className="tc-button tc-button--secondary" to={shopPath(slug, '/orders')}>
              {t('order016.orders.title')}
            </Link>
          }
        >
          <p>{t('order016.order.missingText')}</p>
        </EmptyState>
      </div>
    );
  }
  if (state === 'error' && !order) {
    return (
      <ErrorMessage
        title={t('order016.order.error')}
        action={
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={reload}>
            {t('shop.retry')}
          </Button>
        }
      />
    );
  }
  if (!order) return null;

  const pending = order.status === 'PENDING_CONFIRMATION';
  const f = order.fulfillment;
  const quote = order.status === 'AWAITING_ACCEPTANCE' ? openQuote(order.quotes) : null;
  return (
    <section className="mini-stack" aria-labelledby="order-title">
      {justSent && pending ? (
        <div className="mini-note mini-note--success" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div>
            <h2 className="mini-note__title">{t('order016.order.sentTitle')}</h2>
            <p>{t('order016.order.sentText')}</p>
          </div>
        </div>
      ) : null}
      {/* RD-T01: offered once after the first order request; never blocks anything. */}
      {justSent ? <UpdatesPrompt /> : null}
      <header className="mini-order-head">
        <h1 id="order-title" ref={heading} tabIndex={-1} className="mini-page-title">
          {t('order016.order.title', { reference: order.reference })}
        </h1>
        <StatusBadge tone={statusTone(order.status)}>
          {t(statusKey(order.status, order.endReason))}
        </StatusBadge>
      </header>
      {order.orderKind === 'REPLACEMENT' ? (
        <p className="mini-replacement" data-testid="customer-replacement-label">
          <StatusBadge tone="info">{t('order0171.replacement.badge')}</StatusBadge>{' '}
          {order.originOrderReference ? (
            <Link to={shopPath(slug, `/orders/${order.originOrderReference}`)}>
              {t('order0171.replacement.for', { reference: order.originOrderReference })}
            </Link>
          ) : null}
        </p>
      ) : null}
      {(order.replacementOrders ?? []).length > 0 ? (
        <section className="mini-card mini-stack" aria-labelledby="replacements-title">
          <h2 id="replacements-title" className="mini-section-title">
            {t('order0171.replacement.title')}
          </h2>
          {(order.replacementOrders ?? []).map((r) => (
            <ReplacementLink key={r.orderId} slug={slug} summary={r} />
          ))}
        </section>
      ) : null}
      {problem ? <Alert tone="danger" title={t(`order016.problem.${problem}`)} /> : null}
      <div ref={noticeRef} tabIndex={-1} className="mini-focus-target" aria-live="polite">
        {notice ? <Alert tone={notice.tone} title={notice.text} /> : null}
      </div>

      <section className="mini-card" aria-labelledby="next-title">
        <h2 id="next-title" className="mini-section-title">
          {t('order016.order.next')}
        </h2>
        {pending ? (
          <>
            <p>{t(f.method === 'PICKUP' ? 'order016.order.nextPickup' : 'order016.order.nextDelivery')}</p>
            <p className="mini-muted">
              {t('order016.order.deadline', {
                time: cambodiaTime(order.confirmationDeadline, i18n.language),
              })}
            </p>
          </>
        ) : (
          <NextStep order={order} />
        )}
      </section>

      {quote ? (
        <QuoteCard
          order={order}
          quote={quote}
          deciding={deciding}
          onAccept={() => void decide('accept', quote)}
          onDecline={() => setDeclining(true)}
        />
      ) : null}

      <PaymentCard
        order={order}
        slug={slug}
        onUpdated={(updated, message) => {
          setOrder(updated);
          setNotice({ tone: 'success', text: message });
          requestAnimationFrame(() => noticeRef.current?.focus());
        }}
        onStale={(message) => {
          setNotice({ tone: 'warning', text: message });
          requestAnimationFrame(() => noticeRef.current?.focus());
          reload();
        }}
      />
      <ProgressCard order={order} />
      <CustomerAftersales
        order={order}
        slug={slug}
        onUpdated={(updated, message) => {
          setOrder(updated);
          setNotice({ tone: 'success', text: message });
          requestAnimationFrame(() => noticeRef.current?.focus());
        }}
        onStale={(message) => {
          setNotice({ tone: 'warning', text: message });
          requestAnimationFrame(() => noticeRef.current?.focus());
          reload();
        }}
      />

      <section className="mini-card mini-summary" aria-labelledby="items-title">
        <h2 id="items-title" className="mini-section-title">
          {order.storeName ?? t('order016.order.items')}
        </h2>
        <ul className="mini-review">
          {order.lines.map((l) => (
            <li key={l.lineId}>
              <span className="mini-line__media" aria-hidden="true">
                <Package size={20} />
              </span>
              <span className="mini-review__text">
                <span>{pick(l.productName, i18n.language)}</span>
                {pick(l.variantLabel, i18n.language) ? (
                  <span className="mini-muted">{pick(l.variantLabel, i18n.language)}</span>
                ) : null}
                <span className="mini-muted">
                  {t('order016.checkout.qtyEach', { count: l.quantity, price: money(l.unitPrice) })}
                </span>
              </span>
              <strong>{money(l.lineTotal)}</strong>
            </li>
          ))}
        </ul>
        <dl>
          <div>
            <dt>{t('order016.order.subtotal')}</dt>
            <dd>{money(order.merchandiseTotal)}</dd>
          </div>
          <div>
            <dt>{t('shop015.cart.delivery')}</dt>
            <dd>
              {order.deliveryFeeStatus === 'NOT_APPLICABLE'
                ? t('order016.fee.none')
                : order.deliveryFee
                  ? money(order.deliveryFee)
                  : ['REJECTED', 'EXPIRED', 'CANCELLED'].includes(order.status)
                    ? '—'
                    : t('order016.fee.pending')}
            </dd>
          </div>
          {order.exchangeCredit ? (
            <div data-testid="customer-exchange-credit">
              <dt>{t('order0171.replacement.credit')}</dt>
              <dd>− {money(order.exchangeCredit)}</dd>
            </div>
          ) : null}
          {order.total ? (
            <div className="mini-summary__total">
              <dt>{t('order016.fee.total')}</dt>
              <dd>{money(order.total)}</dd>
            </div>
          ) : null}
        </dl>
        {order.exchangeCredit ? <p className="mini-muted">{t('order0171.replacement.creditNote')}</p> : null}
        {order.deliveryFeeStatus === 'PENDING' ? (
          <p className="mini-muted">{t('order016.checkout.deliveryNote')}</p>
        ) : null}
      </section>

      <section className="mini-card" aria-labelledby="details-title">
        <h2 id="details-title" className="mini-section-title">
          {t('order016.order.details')}
        </h2>
        <dl className="mini-details">
          <div>
            <dt>{t('order016.checkout.method')}</dt>
            <dd>{t(`order016.method.${f.method}`)}</dd>
          </div>
          {f.pickup ? (
            <div>
              <dt>{t('order016.checkout.pickupAt')}</dt>
              <dd>{f.pickup.location}</dd>
            </div>
          ) : null}
          {f.deliveryAddress ? (
            <div>
              <dt>{t('order016.field.address')}</dt>
              <dd>{f.deliveryAddress}</dd>
            </div>
          ) : null}
          {f.preferredDeliveryService ? (
            <div>
              <dt>{t('order016.field.app')}</dt>
              <dd>{f.preferredDeliveryService}</dd>
            </div>
          ) : null}
          {f.deliveryInstructions ? (
            <div>
              <dt>{t('order016.field.instructions')}</dt>
              <dd>{f.deliveryInstructions}</dd>
            </div>
          ) : null}
          <div>
            <dt>{t('order016.checkout.payment')}</dt>
            <dd>{t(`order016.payment.${order.paymentMethod}`)}</dd>
          </div>
          <div>
            <dt>{t('order016.field.name')}</dt>
            <dd>{order.contactName}</dd>
          </div>
          <div>
            <dt>{t('order016.field.phone')}</dt>
            <dd>{order.contactPhone}</dd>
          </div>
          {order.note ? (
            <div>
              <dt>{t('order016.field.note')}</dt>
              <dd>{order.note}</dd>
            </div>
          ) : null}
          <div>
            <dt>{t('order016.order.sentAt')}</dt>
            <dd>{cambodiaTime(order.createdAt, i18n.language)}</dd>
          </div>
        </dl>
      </section>

      {order.cancellable ? (
        <Button variant="secondary" onClick={() => setConfirm(true)} disabled={cancelling}>
          {t('order016.cancel.action')}
        </Button>
      ) : null}
      <Link className="mini-link-row" to={shopPath(slug, '/orders')}>
        <ClipboardList size={18} aria-hidden="true" />
        <span>{t('order016.orders.title')}</span>
      </Link>

      {declining && quote ? (
        <Dialog
          title={t('order016b.quote.declineTitle')}
          description={t('order016b.quote.declineText')}
          closeLabel={t('order016b.quote.keep')}
          onClose={() => !deciding && setDeclining(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setDeclining(false)} disabled={deciding}>
                {t('order016b.quote.keep')}
              </Button>
              <Button variant="danger" loading={deciding} onClick={() => void decide('decline', quote)}>
                {t('order016b.quote.declineConfirm')}
              </Button>
            </>
          }
        >
          <p>
            {t('order016b.quote.earlierRow', { fee: money(quote.deliveryFee), total: money(quote.total) })}
          </p>
        </Dialog>
      ) : null}

      {confirm ? (
        <Dialog
          title={t('order016.cancel.title')}
          description={t('order016.cancel.text')}
          closeLabel={t('shop015.cart.close')}
          onClose={() => setConfirm(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirm(false)} disabled={cancelling}>
                {t('order016.cancel.keep')}
              </Button>
              <Button variant="danger" loading={cancelling} onClick={() => void cancel()}>
                {t('order016.cancel.confirm')}
              </Button>
            </>
          }
        >
          <Select
            label={t('order016.cancel.reason')}
            optionalLabel={t('order016.field.optional')}
            value={reason}
            onChange={(e) => setReason(e.target.value as (typeof REASONS)[number])}
            options={REASONS.map((r) => ({ value: r, label: t(`order016.cancel.reasons.${r || 'none'}`) }))}
          />
        </Dialog>
      ) : null}
    </section>
  );
}

/** What the status means for the customer, for every state after the request was sent (PROMPT-016B). */
function NextStep({ order }: { order: CustomerOrder }) {
  const { t, i18n } = useTranslation();
  switch (order.status) {
    case 'AWAITING_ACCEPTANCE':
      return (
        <p>
          {t('order016b.state.awaiting', {
            time: cambodiaTime(order.quoteExpiresAt ?? openQuote(order.quotes)?.expiresAt, i18n.language),
          })}
        </p>
      );
    case 'CONFIRMED': {
      // PROMPT-016C: the payment and progress cards below say what happens next; older answers lack them.
      const payNow =
        order.payment &&
        !isCashPayment(order.payment.method) &&
        (order.payment.status === 'AWAITING_PAYMENT' || order.payment.status === 'VERIFICATION_FAILED');
      if (order.payment)
        return (
          <p>
            {t(payNow ? 'order016c.state.confirmedOnline' : 'order016c.state.confirmedCash', {
              total: money(order.payment.amountDue),
            })}
          </p>
        );
      return (
        <p>
          {t(
            order.fulfillment.method === 'PICKUP'
              ? 'order016b.state.confirmedPickup'
              : 'order016b.state.confirmedDelivery',
            { total: money(order.total ?? order.merchandiseTotal) },
          )}
        </p>
      );
    }
    case 'COMPLETED':
      return (
        <p>
          {order.completedAt
            ? t('order016c.state.completed', { time: cambodiaTime(order.completedAt, i18n.language) })
            : t('order016.status.COMPLETED')}
        </p>
      );
    case 'REJECTED':
      return (
        <>
          <p>{t('order016b.state.rejected')}</p>
          {order.rejectionReason ? (
            <p className="mini-muted">
              {t('order016b.state.rejectedReason', {
                reason: t(`order016b.reason.${order.rejectionReason}`),
              })}
            </p>
          ) : null}
        </>
      );
    default: {
      const reason = order.endReason;
      if (
        reason === 'QUOTE_DECLINED' ||
        reason === 'QUOTE_EXPIRED' ||
        reason === 'CONFIRMATION_DEADLINE_PASSED'
      )
        return <p>{t(`order016b.state.${reason}`)}</p>;
      if (reason === 'SELLER_REJECTED') return <p>{t('order016b.state.rejected')}</p>;
      return <p>{t(`order016.order.ended.${reason ?? order.status}`)}</p>;
    }
  }
}

/**
 * CM-07 delivery quote (FR-ORDER-021, FR-ORDER-023; RD-O05, RD-P02): the latest open quote with the
 * product subtotal, delivery fee, total, estimate and exact expiry. Earlier versions are shown as
 * replaced, without actions.
 */
function QuoteCard({
  order,
  quote,
  deciding,
  onAccept,
  onDecline,
}: {
  order: CustomerOrder;
  quote: OrderQuote;
  deciding: boolean;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const { t, i18n } = useTranslation();
  const earlier = (order.quotes ?? []).filter((q) => q.version < quote.version).reverse();
  return (
    <section className="mini-card mini-summary mini-quote" aria-labelledby="quote-title">
      <h2 id="quote-title" className="mini-section-title">
        {t('order016b.quote.title')}
      </h2>
      {quote.version > 1 ? <p>{t('order016b.quote.revised')}</p> : null}
      <dl>
        <div>
          <dt>{t('order016b.quote.products')}</dt>
          <dd>{money(quote.merchandiseTotal)}</dd>
        </div>
        <div>
          <dt>{t('order016b.quote.fee')}</dt>
          <dd>{money(quote.deliveryFee)}</dd>
        </div>
        <div className="mini-summary__total">
          <dt>{t('order016b.quote.total')}</dt>
          <dd>{money(quote.total)}</dd>
        </div>
        {quote.estimate ? (
          <div>
            <dt>{t('order016b.quote.estimate')}</dt>
            <dd>{quote.estimate}</dd>
          </div>
        ) : null}
      </dl>
      <p>
        <strong>
          {t('order016b.quote.expires', { time: cambodiaTime(quote.expiresAt, i18n.language) })}
        </strong>
      </p>
      <p className="mini-muted">{t('order016b.quote.explain')}</p>
      <div className="mini-quote__actions">
        <Button block loading={deciding} onClick={onAccept}>
          {t('order016b.quote.accept')}
        </Button>
        <Button block variant="secondary" disabled={deciding} onClick={onDecline}>
          {t('order016b.quote.decline')}
        </Button>
      </div>
      {earlier.length > 0 ? (
        <>
          <h3 className="mini-quote__earlier">{t('order016b.quote.earlier')}</h3>
          <ul className="mini-quote__list">
            {earlier.map((q) => (
              <li key={q.version}>
                <span>
                  {t('order016b.quote.earlierRow', { fee: money(q.deliveryFee), total: money(q.total) })}
                </span>
                <StatusBadge tone="neutral">{t('order016b.quote.replaced')}</StatusBadge>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

/** CM-07 list (FR-ORDER-013): the customer's own order requests in this store, newest first. */
export function OrdersPage() {
  const { t, i18n } = useTranslation();
  const { slug, signedIn } = useShop();
  const [items, setItems] = useState<CustomerOrderSummary[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (!signedIn) return undefined;
    let active = true;
    api.orders
      .list(slug)
      .then((page) => {
        if (!active) return;
        setItems(page.items);
        setNext(page.nextCursor ?? null);
        setState('ready');
      })
      .catch(() => active && setState('error'));
    return () => {
      active = false;
    };
  }, [slug, signedIn, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  useReconnect(() => {
    if (state === 'error') reload();
  });

  const loadMore = async () => {
    if (!next || more) return;
    setMore(true);
    try {
      const page = await api.orders.list(slug, next);
      setItems((list) => [
        ...list,
        ...page.items.filter((i) => !list.some((x) => x.reference === i.reference)),
      ]);
      setNext(page.nextCursor ?? null);
    } catch {
      // the button stays; the customer can try again
    } finally {
      setMore(false);
    }
  };

  if (!signedIn) {
    return (
      <div className="mini-card">
        <EmptyState headingLevel={1} icon={ClipboardList} title={t('order016.orders.title')}>
          <p>{t('order016.orders.guest')}</p>
        </EmptyState>
      </div>
    );
  }
  if (state === 'loading' && items.length === 0)
    return <LoadingIndicator label={t('order016.orders.loading')} />;
  if (state === 'error' && items.length === 0) {
    return (
      <ErrorMessage
        title={t('order016.orders.error')}
        action={
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={reload}>
            {t('shop.retry')}
          </Button>
        }
      />
    );
  }
  if (items.length === 0) {
    return (
      <div className="mini-card">
        <EmptyState
          headingLevel={1}
          icon={ClipboardList}
          title={t('order016.orders.empty')}
          action={
            <Link className="tc-button tc-button--primary" to={shopPath(slug)}>
              {t('shop015.cart.browse')}
            </Link>
          }
        >
          <p>{t('order016.orders.emptyText')}</p>
        </EmptyState>
      </div>
    );
  }
  return (
    <section className="mini-stack" aria-labelledby="orders-title">
      <h1 id="orders-title" className="mini-page-title">
        {t('order016.orders.title')}
      </h1>
      <ul className="mini-orders">
        {items.map((o) => (
          <li key={o.reference}>
            <Link className="mini-card mini-order-row" to={shopPath(slug, `/orders/${o.reference}`)}>
              <span className="mini-order-row__top">
                <strong>{o.reference}</strong>
                <StatusBadge tone={statusTone(o.status)}>{t(statusKey(o.status, o.endReason))}</StatusBadge>
              </span>
              <span className="mini-muted">
                {t('order016.orders.summary', {
                  count: o.itemCount,
                  amount: money(o.total ?? o.merchandiseTotal),
                  method: t(`order016.method.${o.fulfillmentMethod}`),
                })}
              </span>
              {showPaymentChip(o.paymentStatus) || showFulfillmentChip(o.fulfillmentStatus) ? (
                <span className="mini-chips">
                  {showPaymentChip(o.paymentStatus) ? (
                    <StatusBadge tone={PAYMENT_TONE[o.paymentStatus]}>
                      {t('order016c.chip.payment', {
                        status: t(`order016c.paymentStatus.${o.paymentStatus}`),
                      })}
                    </StatusBadge>
                  ) : null}
                  {showFulfillmentChip(o.fulfillmentStatus) ? (
                    <StatusBadge tone={FULFILLMENT_TONE[o.fulfillmentStatus]}>
                      {t('order016c.chip.fulfillment', {
                        status: t(`order016c.fulfillmentStatus.${o.fulfillmentStatus}`),
                      })}
                    </StatusBadge>
                  ) : null}
                </span>
              ) : null}
              {o.status === 'AWAITING_ACCEPTANCE' && o.quoteExpiresAt ? (
                <strong className="mini-order-row__due">
                  {t('order016b.orders.acceptBy', { time: cambodiaTime(o.quoteExpiresAt, i18n.language) })}
                </strong>
              ) : null}
              <span className="mini-muted">{cambodiaTime(o.createdAt, i18n.language)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {next ? (
        <Button variant="secondary" loading={more} onClick={() => void loadMore()}>
          {t('order016.orders.more')}
        </Button>
      ) : null}
      <UpdatesToggle />
    </section>
  );
}
