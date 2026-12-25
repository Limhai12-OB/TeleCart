import { useState, type ReactNode } from 'react';
import {
  Ban,
  CheckCircle2,
  HandCoins,
  PackageCheck,
  PackageOpen,
  RotateCcw,
  Scale,
  ShieldCheck,
  Truck,
  Undo2,
  XCircle,
} from 'lucide-react';
import { Alert, Button, StatusBadge } from '@telecart/ui';
import { formatDateTime, formatMoney, useTranslation } from '@telecart/i18n';
import type { OrderFulfillmentProgress, OrderPayment, SellerOrderRequest } from '@telecart/api-client';
import { FULFILLMENT_TONE, PAYMENT_TONE } from './commandLogic';
import { useOrderCommand } from './useOrderCommand';
import {
  CancelMismatchDialog,
  CashForm,
  LatePaymentForm,
  MismatchForm,
  RejectPaymentForm,
  VerifyPaymentForm,
} from './PaymentForms';
import {
  CollectionForm,
  DeliveryFailureForm,
  DispatchDialog,
  RedeliveryForm,
  ReturnedDialog,
  UncollectedDialog,
} from './FulfillmentForms';
import { CashAdjustmentForm } from './AftersalesForms';
import { excessCashOwed } from './exchangeLogic';

type Allowed = SellerOrderRequest['allowedActions'][number];
type Panel =
  | 'verify'
  | 'reject'
  | 'mismatch'
  | 'cancelMismatch'
  | 'late'
  | 'cash'
  | 'collection'
  | 'uncollected'
  | 'dispatch'
  | 'failure'
  | 'redelivery'
  | 'returned'
  | 'cashAdjust';

const PAYMENT_ACTIONS: readonly Allowed[] = [
  'VERIFY_PAYMENT',
  'REJECT_PAYMENT',
  'RECORD_MISMATCH',
  'CANCEL_FOR_MISMATCH',
  'RECORD_LATE_PAYMENT',
  'RECORD_CASH',
  'RECORD_CASH_ADJUSTMENT',
];
const FULFILLMENT_ACTIONS: readonly Allowed[] = [
  'START_PREPARING',
  'MARK_READY_FOR_PICKUP',
  'RECORD_COLLECTION',
  'CANCEL_UNCOLLECTED',
  'DISPATCH',
  'MARK_OUT_FOR_DELIVERY',
  'MARK_DELIVERED',
  'RECORD_DELIVERY_FAILURE',
  'RECORD_REDELIVERY',
  'RECORD_RETURN_TO_SELLER',
];

const ONLINE = new Set(['KHQR', 'BANK_TRANSFER', 'SIMULATED']);
const DUE_STATES = new Set(['AWAITING_PAYMENT', 'PENDING_VERIFICATION', 'VERIFICATION_FAILED']);
const RECONCILIATION = new Set(['RECONCILIATION_REQUIRED', 'RECONCILIATION_ESCALATED']);
const PAID = new Set(['VERIFIED', 'CASH_COLLECTED']);

/**
 * PROMPT-016C order detail: the payment (SM-05) and the delivery or pickup progress (SM-06) with the
 * seller's actions. Only the actions in allowedActions are offered; the server re-checks each one.
 * One action runs at a time across both cards.
 */
export function OrderProgress({
  storeId,
  order,
  onUpdated,
  onStale,
}: {
  storeId: string;
  order: SellerOrderRequest;
  onUpdated: (order: SellerOrderRequest, message: string) => void;
  onStale: (message: string) => void;
}) {
  const { t } = useTranslation();
  const allowed = new Set(order.allowedActions ?? []);
  const cmd = useOrderCommand({ storeId, order, onUpdated, onStale });
  const [open, setOpen] = useState<Panel | null>(null);
  const show = (panel: Panel | null) => {
    cmd.clear();
    setOpen(panel);
  };
  const payment = order.payment;
  const progress = order.fulfillmentProgress;
  const showPayment =
    Boolean(payment && payment.status !== 'UNPAID') || PAYMENT_ACTIONS.some((a) => allowed.has(a));
  const showFulfillment =
    Boolean(
      progress &&
      (progress.status !== 'NOT_STARTED' || order.status === 'CONFIRMED' || order.status === 'COMPLETED'),
    ) || FULFILLMENT_ACTIONS.some((a) => allowed.has(a));
  const props = { order, cmd, onCancel: () => show(null) };
  return (
    <>
      {showPayment && payment ? (
        <PaymentCard payment={payment} order={order}>
          {open === 'verify' ? (
            <VerifyPaymentForm
              {...props}
              onMismatch={allowed.has('RECORD_MISMATCH') ? () => show('mismatch') : undefined}
            />
          ) : open === 'reject' ? (
            <RejectPaymentForm {...props} />
          ) : open === 'mismatch' ? (
            <MismatchForm {...props} />
          ) : open === 'late' ? (
            <LatePaymentForm {...props} />
          ) : open === 'cash' ? (
            <CashForm {...props} />
          ) : open === 'cashAdjust' ? (
            <CashAdjustmentForm storeId={storeId} {...props} />
          ) : (
            <ActionButtons>
              {allowed.has('VERIFY_PAYMENT') ? (
                <Button block icon={ShieldCheck} onClick={() => show('verify')} data-testid="verify-payment">
                  {t('orders016c.actions.verify')}
                </Button>
              ) : null}
              {allowed.has('RECORD_CASH') ? (
                <Button block icon={HandCoins} onClick={() => show('cash')} data-testid="record-cash">
                  {t('orders016c.actions.cash')}
                </Button>
              ) : null}
              {allowed.has('RECORD_CASH_ADJUSTMENT') ? (
                <Button block icon={Scale} onClick={() => show('cashAdjust')} data-testid="cash-adjustment">
                  {t('orders017.cash.action')}
                </Button>
              ) : null}
              {allowed.has('REJECT_PAYMENT') ? (
                <Button block variant="secondary" icon={XCircle} onClick={() => show('reject')}>
                  {t('orders016c.actions.reject')}
                </Button>
              ) : null}
              {allowed.has('RECORD_MISMATCH') ? (
                <Button block variant="secondary" icon={Scale} onClick={() => show('mismatch')}>
                  {t('orders016c.actions.mismatch')}
                </Button>
              ) : null}
              {allowed.has('RECORD_LATE_PAYMENT') ? (
                <Button block variant="secondary" icon={HandCoins} onClick={() => show('late')}>
                  {t('orders016c.actions.late')}
                </Button>
              ) : null}
              {allowed.has('CANCEL_FOR_MISMATCH') ? (
                <Button block variant="secondary" icon={Ban} onClick={() => show('cancelMismatch')}>
                  {t('orders016c.actions.cancelMismatch')}
                </Button>
              ) : null}
            </ActionButtons>
          )}
        </PaymentCard>
      ) : null}
      {showFulfillment ? (
        <FulfillmentCard order={order} progress={progress} payment={payment}>
          {open === 'collection' ? (
            <CollectionForm {...props} />
          ) : open === 'failure' ? (
            <DeliveryFailureForm {...props} />
          ) : open === 'redelivery' ? (
            <RedeliveryForm {...props} />
          ) : (
            <ActionButtons>
              {allowed.has('START_PREPARING') ? (
                <Button
                  block
                  icon={PackageOpen}
                  loading={cmd.busy}
                  onClick={() => void cmd.run('fulfillment/preparation', {}, t('orders016c.preparing.done'))}
                  data-testid="start-preparing"
                >
                  {t('orders016c.actions.preparing')}
                </Button>
              ) : null}
              {allowed.has('MARK_READY_FOR_PICKUP') ? (
                <Button
                  block
                  icon={PackageCheck}
                  loading={cmd.busy}
                  onClick={() => void cmd.run('fulfillment/ready-for-pickup', {}, t('orders016c.ready.done'))}
                  data-testid="ready-for-pickup"
                >
                  {t('orders016c.actions.ready')}
                </Button>
              ) : null}
              {allowed.has('RECORD_COLLECTION') ? (
                <Button
                  block
                  icon={CheckCircle2}
                  onClick={() => show('collection')}
                  data-testid="record-collection"
                >
                  {t('orders016c.actions.collection')}
                </Button>
              ) : null}
              {allowed.has('DISPATCH') ? (
                <Button block icon={Truck} onClick={() => show('dispatch')} data-testid="dispatch-order">
                  {t('orders016c.actions.dispatch')}
                </Button>
              ) : null}
              {allowed.has('MARK_OUT_FOR_DELIVERY') ? (
                <Button
                  block
                  icon={Truck}
                  loading={cmd.busy}
                  onClick={() =>
                    void cmd.run('fulfillment/out-for-delivery', {}, t('orders016c.outForDelivery.done'))
                  }
                  data-testid="out-for-delivery"
                >
                  {t('orders016c.actions.outForDelivery')}
                </Button>
              ) : null}
              {allowed.has('MARK_DELIVERED') ? (
                <Button
                  block
                  icon={CheckCircle2}
                  loading={cmd.busy}
                  onClick={() => void cmd.run('fulfillment/delivery', {}, t('orders016c.delivered.done'))}
                  data-testid="mark-delivered"
                >
                  {t('orders016c.actions.delivered')}
                </Button>
              ) : null}
              {allowed.has('RECORD_DELIVERY_FAILURE') ? (
                <Button block variant="secondary" icon={XCircle} onClick={() => show('failure')}>
                  {t('orders016c.actions.failure')}
                </Button>
              ) : null}
              {allowed.has('RECORD_REDELIVERY') ? (
                <Button block variant="secondary" icon={RotateCcw} onClick={() => show('redelivery')}>
                  {t('orders016c.actions.redelivery')}
                </Button>
              ) : null}
              {allowed.has('RECORD_RETURN_TO_SELLER') ? (
                <Button block variant="secondary" icon={Undo2} onClick={() => show('returned')}>
                  {t('orders016c.actions.returned')}
                </Button>
              ) : null}
              {allowed.has('CANCEL_UNCOLLECTED') ? (
                <Button block variant="secondary" icon={Ban} onClick={() => show('uncollected')}>
                  {t('orders016c.actions.uncollected')}
                </Button>
              ) : null}
            </ActionButtons>
          )}
        </FulfillmentCard>
      ) : null}
      {/* Inline errors of one-tap actions (no form open) are shown under the cards. The live region exists only
          with a card (one-tap actions live there), so an order without payment or fulfillment adds no empty gap. */}
      {showPayment || showFulfillment ? (
        <div aria-live="polite">
          {open === null && cmd.error ? (
            <Alert tone="danger" title={t('orders016b.problemTitle')}>
              <p>{cmd.error}</p>
            </Alert>
          ) : null}
        </div>
      ) : null}
      {open === 'cancelMismatch' ? <CancelMismatchDialog {...props} /> : null}
      {open === 'dispatch' ? <DispatchDialog {...props} /> : null}
      {open === 'uncollected' ? <UncollectedDialog {...props} /> : null}
      {open === 'returned' ? <ReturnedDialog {...props} /> : null}
    </>
  );
}

function ActionButtons({ children }: { children: ReactNode }) {
  const items = (Array.isArray(children) ? children : [children]).filter(Boolean);
  if (items.length === 0) return null;
  return <div className="mini-actions mini-actions--stack">{children}</div>;
}

function PaymentCard({
  payment,
  order,
  children,
}: {
  payment: OrderPayment;
  order: SellerOrderRequest;
  children: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const time = (iso: string) => formatDateTime(iso, i18n.language);
  const online = ONLINE.has(payment.method);
  const differs = payment.cashDifference && Number(payment.cashDifference.amount) !== 0;
  // Finding B: excess cash still owed back; the payment is never shown as settled while it is open.
  const owed = excessCashOwed(payment);
  return (
    <section className="mini-card mini-form" aria-labelledby="payment-title" data-testid="seller-payment">
      <div className="mini-quotes__head">
        <h2 id="payment-title" className="mini-section-title">
          {t('orders016c.payment.title')}
        </h2>
        <StatusBadge tone={PAYMENT_TONE[payment.status]}>
          {t(`orders016c.paymentStatus.${payment.status}`)}
        </StatusBadge>
      </div>
      <dl className="mini-order-facts">
        <div>
          <dt>{t('orders016c.payment.method')}</dt>
          <dd>{t(`orders016.paymentMethod.${payment.method}`)}</dd>
        </div>
        <div>
          <dt>{t('orders016c.payment.amountDue')}</dt>
          <dd>
            <strong className="mini-amount">{formatMoney(payment.amountDue)}</strong>
          </dd>
        </div>
        {payment.deadline && DUE_STATES.has(payment.status) ? (
          <div>
            <dt>{t('orders016c.payment.deadline')}</dt>
            <dd>{time(payment.deadline)}</dd>
          </div>
        ) : null}
        {payment.reconciliationDeadline && RECONCILIATION.has(payment.status) ? (
          <div>
            <dt>{t('orders016c.payment.reconciliationDeadline')}</dt>
            <dd>{time(payment.reconciliationDeadline)}</dd>
          </div>
        ) : null}
        {payment.verifiedAt ? (
          <div>
            <dt>{t('orders016c.payment.verifiedAt')}</dt>
            <dd>{time(payment.verifiedAt)}</dd>
          </div>
        ) : null}
        {payment.verifiedReference ? (
          <div>
            <dt>{t('orders016c.payment.verifiedReference')}</dt>
            <dd>{payment.verifiedReference}</dd>
          </div>
        ) : null}
        {payment.rejectionReason && payment.status === 'VERIFICATION_FAILED' ? (
          <div>
            <dt>{t('orders016c.payment.rejectionReason')}</dt>
            <dd>{t(`orders016c.payment.reason.${payment.rejectionReason}`)}</dd>
          </div>
        ) : null}
        {payment.cashReceived ? (
          <div>
            <dt>{t('orders016c.payment.cashReceived')}</dt>
            <dd>{formatMoney(payment.cashReceived)}</dd>
          </div>
        ) : null}
        {owed ? (
          <div data-testid="cash-excess-owed">
            <dt>{t('orders0171.cash.excessOwedLabel')}</dt>
            <dd>
              <strong>{formatMoney(owed)}</strong>
            </dd>
          </div>
        ) : null}
      </dl>
      {payment.status === 'NOT_REQUIRED' ? (
        <p data-testid="payment-not-required">{t('orders0171.payment.notRequired')}</p>
      ) : null}
      {payment.reportedAt && !payment.verifiedAt ? (
        <Alert tone="warning" title={t('orders016c.payment.reportTitle')}>
          <dl className="mini-order-facts">
            <div>
              <dt>{t('orders016c.payment.reportedAt')}</dt>
              <dd>{time(payment.reportedAt)}</dd>
            </div>
            <div>
              <dt>{t('orders016c.payment.reportedReference')}</dt>
              <dd>{payment.reportedReference || t('orders016c.payment.noReference')}</dd>
            </div>
          </dl>
          <p>{t('orders016c.payment.reportNote')}</p>
        </Alert>
      ) : null}
      {payment.mismatch ? (
        <Alert tone="danger" title={t('orders016c.payment.mismatchTitle')}>
          <dl className="mini-order-facts">
            <div>
              <dt>{t('orders016c.payment.mismatchKind')}</dt>
              <dd>{t(`orders016c.payment.kind.${payment.mismatch.kind}`)}</dd>
            </div>
            <div>
              <dt>{t('orders016c.payment.mismatchReceived')}</dt>
              <dd>{formatMoney(payment.mismatch.amountReceived)}</dd>
            </div>
            <div>
              <dt>{t('orders016c.payment.mismatchRecorded')}</dt>
              <dd>{time(payment.mismatch.recordedAt)}</dd>
            </div>
          </dl>
        </Alert>
      ) : null}
      {owed ? (
        <p className="mini-warning">{t('orders0171.cash.excessOwed', { amount: formatMoney(owed) })}</p>
      ) : null}
      {payment.cashOutstanding ? (
        <p className="mini-warning" data-testid="cash-outstanding">
          {t('orders017.cash.shortfall', { amount: formatMoney(payment.cashOutstanding) })}
        </p>
      ) : null}
      {payment.cashExcess ? (
        <p className="mini-warning" data-testid="cash-excess">
          {t('orders017.cash.excess', { amount: formatMoney(payment.cashExcess) })}
        </p>
      ) : null}
      {differs && payment.cashDifference ? (
        <Alert tone="danger" title={t('orders016c.payment.cashBlocked')}>
          <p>
            {t('orders016c.payment.cashDifference')}: {formatMoney(payment.cashDifference)}
          </p>
        </Alert>
      ) : null}
      {payment.refundObligation ? (
        <Alert
          tone="warning"
          title={t('orders016c.payment.refundTitle', {
            amount: formatMoney(payment.refundObligation.amount),
          })}
        >
          <p>{t(`orders016c.payment.refundReason.${payment.refundObligation.reason}`)}</p>
          <p>{t('orders016c.payment.refundText')}</p>
        </Alert>
      ) : null}
      {order.status === 'CONFIRMED' && !PAID.has(payment.status) ? (
        <p className="mini-muted">
          {t(online ? 'orders016c.payment.onlineNote' : 'orders016c.payment.cashNote')}
        </p>
      ) : null}
      {children}
    </section>
  );
}

function FulfillmentCard({
  order,
  progress,
  payment,
  children,
}: {
  order: SellerOrderRequest;
  progress?: OrderFulfillmentProgress;
  payment?: OrderPayment;
  children: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const time = (iso: string) => formatDateTime(iso, i18n.language);
  // The order is reloaded after every change, so the time it was shown is recent enough for the lock.
  const [shownAt] = useState(() => Date.now());
  const pickup = order.fulfillment.method === 'PICKUP';
  const steps: { key: string; label: string; at?: string; note?: string }[] = [];
  if (progress?.preparingAt)
    steps.push({ key: 'preparing', label: t('orders016c.fulfillment.preparing'), at: progress.preparingAt });
  if (progress?.readyAt)
    steps.push({ key: 'ready', label: t('orders016c.fulfillment.ready'), at: progress.readyAt });
  if (progress?.dispatchedAt)
    steps.push({
      key: 'dispatched',
      label: t('orders016c.fulfillment.dispatched'),
      at: progress.dispatchedAt,
    });
  if (progress?.outForDeliveryAt)
    steps.push({
      key: 'out',
      label: t('orders016c.fulfillment.outForDelivery'),
      at: progress.outForDeliveryAt,
    });
  if (progress?.deliveryFailure)
    steps.push({
      key: 'failure',
      label: t('orders016c.fulfillment.failure', {
        reason: t(`orders016c.fulfillment.failureReason.${progress.deliveryFailure}`),
      }),
    });
  if (progress?.deliveredAt)
    steps.push({ key: 'delivered', label: t('orders016c.fulfillment.delivered'), at: progress.deliveredAt });
  if (progress?.collectedAt)
    steps.push({
      key: 'collected',
      label: t('orders016c.fulfillment.collected'),
      at: progress.collectedAt,
      note: progress.collectedWithOverride ? t('orders016c.fulfillment.withoutCode') : undefined,
    });
  if (progress?.returnedAt)
    steps.push({
      key: 'returned',
      label: t('orders016c.fulfillment.returned'),
      at: progress.returnedAt,
      note: t('orders016c.fulfillment.returnedNote'),
    });
  const locked =
    progress?.pickupCodeLockedUntil && Date.parse(progress.pickupCodeLockedUntil) > shownAt
      ? progress.pickupCodeLockedUntil
      : null;
  const awaitingVerification =
    payment &&
    ONLINE.has(payment.method) &&
    payment.status !== 'VERIFIED' &&
    order.status === 'CONFIRMED' &&
    (!progress || ['NOT_STARTED', 'PREPARING', 'READY_FOR_PICKUP'].includes(progress.status));
  return (
    <section
      className="mini-card mini-form"
      aria-labelledby="fulfillment-title"
      data-testid="seller-fulfillment"
    >
      <div className="mini-quotes__head">
        <h2 id="fulfillment-title" className="mini-section-title">
          {t(pickup ? 'orders016c.fulfillment.titlePickup' : 'orders016c.fulfillment.titleDelivery')}
        </h2>
        {progress ? (
          <StatusBadge tone={FULFILLMENT_TONE[progress.status]}>
            {t(`orders016c.fulfillmentStatus.${progress.status}`)}
          </StatusBadge>
        ) : null}
      </div>
      {steps.length > 0 ? (
        <ol className="mini-timeline" aria-label={t('orders016c.fulfillment.steps')}>
          {steps.map((s) => (
            <li key={s.key}>
              <span>{s.label}</span>
              {s.at ? <span className="mini-muted">{time(s.at)}</span> : null}
              {s.note ? <span className="mini-muted">{s.note}</span> : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mini-muted">{t('orders016c.fulfillment.notStarted')}</p>
      )}
      {progress?.collectionDeadline && progress.status === 'READY_FOR_PICKUP' ? (
        <dl className="mini-order-facts">
          <div>
            <dt>{t('orders016c.fulfillment.collectBy')}</dt>
            <dd>{time(progress.collectionDeadline)}</dd>
          </div>
        </dl>
      ) : null}
      {progress?.deliveryAttempts && progress.deliveryAttempts > 0 ? (
        <p className="mini-muted">
          {t('orders016c.fulfillment.attempts', { count: progress.deliveryAttempts })}
        </p>
      ) : null}
      {locked ? (
        <Alert tone="warning" title={t('orders016c.fulfillment.locked', { time: time(locked) })} />
      ) : null}
      {awaitingVerification ? <p className="mini-muted">{t('orders016c.fulfillment.paymentFirst')}</p> : null}
      {children}
    </section>
  );
}
