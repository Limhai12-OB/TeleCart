import { useState, type ReactNode } from 'react';
import {
  Ban,
  CheckCircle2,
  ClipboardCheck,
  HandCoins,
  PackageX,
  Repeat2,
  Scale,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { Alert, Button, Dialog, StatusBadge } from '@telecart/ui';
import { formatDate, formatDateTime, formatMoney, useTranslation } from '@telecart/i18n';
import type { SellerOrderRequest } from '@telecart/api-client';
import { useOrderCommand, type OrderCommand } from './useOrderCommand';
import { useLineName } from './useLineName';
import { FormError } from './commandForms';
import { NoteDialog } from './PaymentForms';
import { aftersales, type CancellationRequest, type Refund, type ReturnRequest } from './aftersalesApi';
import { CANCELLATION_TONE, REFUND_TONE, RETURN_TONE } from './aftersalesLogic';
import { InspectionForm, MissingStockForm, ReceiptForm, RefundCompletionForm } from './AftersalesForms';
import {
  CalendarNote,
  CorrectionBanner,
  MissingStockResult,
  ProposalList,
  ProposeExchangeForm,
  RefundCorrectionForm,
  ReplacementOrders,
} from './ExchangeForms';

type Props = {
  storeId: string;
  order: SellerOrderRequest;
  onUpdated: (order: SellerOrderRequest, message: string) => void;
  onStale: (message: string) => void;
};

/** What is open: one panel at a time, keyed by the target (order, a return or a refund). */
type Panel =
  | { kind: 'approveCancellation' | 'declineCancellation' | 'missing' | 'undelivered' }
  | { kind: 'declineReturn' | 'receipt' | 'inspection' | 'resolve' | 'propose'; id: string }
  | { kind: 'refundFailure' | 'refundComplete' | 'refundDispute' | 'refundCorrection'; id: string };

const PAYMENT_UNDECIDED = new Set([
  'PENDING_VERIFICATION',
  'MISMATCH_RECONCILIATION',
  'RECONCILIATION_REQUIRED',
  'RECONCILIATION_ESCALATED',
]);

/**
 * PROMPT-017 seller after-sales on the order detail (SM-08 cancellation requests, SM-09 returns, SM-10
 * refunds; FR-INV-021/023/024): only the actions the server lists are offered, every action sends the
 * order version and one idempotency key, and the answer replaces the order shown.
 */
export function OrderAftersales({ storeId, order, onUpdated, onStale }: Props) {
  const { t } = useTranslation();
  const cmd = useOrderCommand({ storeId, order, onUpdated, onStale });
  const lineName = useLineName(order);
  const [open, setOpen] = useState<Panel | null>(null);
  const show = (panel: Panel | null) => {
    cmd.clear();
    setOpen(panel);
  };
  const allowed = new Set(order.allowedActions ?? []);
  const returns = order.returnRequests ?? [];
  const refunds = order.refunds ?? [];
  const request = order.cancellationRequest;
  const problems =
    allowed.has('CANCEL_FOR_MISSING_STOCK') ||
    allowed.has('RECORD_UNDELIVERED_INSPECTION') ||
    Boolean(order.inspectionPending) ||
    (order.undeliveredInspection?.length ?? 0) > 0 ||
    (order.missingStockCorrections?.length ?? 0) > 0;
  const attention = Boolean(order.escalated || order.stockReleasedAt || order.pendingCorrection);
  if (!request && !problems && !attention && returns.length === 0 && refunds.length === 0) return null;
  const close = () => show(null);
  return (
    <>
      {attention ? <AttentionCard order={order} /> : null}
      {request ? (
        <CancellationCard request={request}>
          {open?.kind === 'declineCancellation' ? null : (
            <Actions>
              {allowed.has('APPROVE_CANCELLATION') ? (
                <Button
                  block
                  icon={CheckCircle2}
                  onClick={() => show({ kind: 'approveCancellation' })}
                  data-testid="approve-cancellation"
                >
                  {t('orders017.cancellation.approve')}
                </Button>
              ) : null}
              {allowed.has('DECLINE_CANCELLATION') ? (
                <Button
                  block
                  variant="secondary"
                  icon={XCircle}
                  onClick={() => show({ kind: 'declineCancellation' })}
                >
                  {t('orders017.cancellation.decline')}
                </Button>
              ) : null}
            </Actions>
          )}
        </CancellationCard>
      ) : null}
      {problems ? (
        <ProblemsCard order={order}>
          {open?.kind === 'missing' ? (
            <MissingStockForm storeId={storeId} order={order} cmd={cmd} onCancel={close} />
          ) : open?.kind === 'undelivered' ? (
            <InspectionForm
              title={t('orders017.undelivered.title')}
              intro={t('orders017.undelivered.text')}
              lines={order.lines.map((l) => ({
                lineId: l.lineId,
                name: lineName(l.lineId),
                total: l.quantity,
              }))}
              cmd={cmd}
              onCancel={close}
              testId="undelivered-inspection-form"
              onSubmit={(items) =>
                void cmd.send(
                  'undelivered',
                  (body, key) =>
                    aftersales.undeliveredInspection(storeId, order.orderId, { ...body, items }, key),
                  {},
                  t('orders017.undelivered.done'),
                )
              }
            />
          ) : (
            <Actions>
              {allowed.has('RECORD_UNDELIVERED_INSPECTION') ? (
                <Button block icon={ClipboardCheck} onClick={() => show({ kind: 'undelivered' })}>
                  {t('orders017.undelivered.action')}
                </Button>
              ) : null}
              {allowed.has('CANCEL_FOR_MISSING_STOCK') ? (
                <Button block variant="secondary" icon={PackageX} onClick={() => show({ kind: 'missing' })}>
                  {t('orders017.missing.action')}
                </Button>
              ) : null}
            </Actions>
          )}
        </ProblemsCard>
      ) : null}
      {returns.map((r) => (
        <ReturnCard key={r.returnId} order={order} request={r}>
          <ReturnPanel storeId={storeId} order={order} request={r} cmd={cmd} open={open} show={show} />
        </ReturnCard>
      ))}
      {refunds.length > 0 ? (
        <section className="mini-card mini-form" aria-labelledby="refunds-title" data-testid="seller-refunds">
          <h2 id="refunds-title" className="mini-section-title">
            {t('orders017.refund.title')}
          </h2>
          <p className="mini-muted">{t('orders017.refund.noMoney')}</p>
          {refunds.map((f) => (
            <RefundItem key={f.refundId} refund={f}>
              <RefundPanel storeId={storeId} refund={f} cmd={cmd} open={open} show={show} />
            </RefundItem>
          ))}
        </section>
      ) : null}
      <div aria-live="polite">
        {open === null && cmd.error ? (
          <Alert tone="danger" title={t('orders016b.problemTitle')}>
            <p>{cmd.error}</p>
          </Alert>
        ) : null}
      </div>
      {open?.kind === 'approveCancellation' && request ? (
        <ApproveCancellationDialog
          storeId={storeId}
          order={order}
          request={request}
          cmd={cmd}
          onCancel={close}
        />
      ) : null}
      {open?.kind === 'declineCancellation' && request ? (
        <NoteDialog
          title={t('orders017.cancellation.declineTitle')}
          text={t('orders017.cancellation.declineText')}
          submitLabel={t('orders017.cancellation.declineSubmit')}
          noteLabel={t('orders017.cancellation.declineNote')}
          cmd={cmd}
          onCancel={close}
          testId="decline-cancellation-submit"
          onSubmit={(note) =>
            void cmd.send(
              `decline-cancellation:${request.requestId}`,
              (body, key) =>
                aftersales.declineCancellation(storeId, request.requestId, { ...body, note }, key),
              {},
              t('orders017.cancellation.declined'),
            )
          }
        />
      ) : null}
    </>
  );
}

function Actions({ children }: { children: ReactNode }) {
  const items = (Array.isArray(children) ? children : [children]).filter(Boolean);
  if (items.length === 0) return null;
  return <div className="mini-actions mini-actions--stack">{children}</div>;
}

/** Escalated to TeleCart, or the stock hold ended without a confirmed payment (OI-097, RD-U04). */
function AttentionCard({ order }: { order: SellerOrderRequest }) {
  const { t, i18n } = useTranslation();
  return (
    <section className="mini-stack" aria-label={t('orders017.attention')} data-testid="order-attention">
      {order.pendingCorrection ? (
        <CorrectionBanner correction={order.pendingCorrection} scope="order" />
      ) : null}
      {order.escalated ? (
        <Alert tone="warning" title={t('orders017.escalated.title')}>
          <p>{t('orders017.escalated.text')}</p>
        </Alert>
      ) : null}
      {order.stockReleasedAt ? (
        <Alert
          tone="danger"
          title={t('orders017.released.title', {
            time: formatDateTime(order.stockReleasedAt, i18n.language),
          })}
        >
          <p>{t('orders017.released.text')}</p>
          <p>{t('orders017.released.options')}</p>
        </Alert>
      ) : order.stockHoldDeadline &&
        order.status === 'CONFIRMED' &&
        order.payment &&
        PAYMENT_UNDECIDED.has(order.payment.status) ? (
        <p className="mini-muted">
          {t('orders017.released.holdUntil', {
            time: formatDateTime(order.stockHoldDeadline, i18n.language),
          })}
        </p>
      ) : null}
    </section>
  );
}

function CancellationCard({ request, children }: { request: CancellationRequest; children: ReactNode }) {
  const { t, i18n } = useTranslation();
  return (
    <section
      className="mini-card mini-form"
      aria-labelledby="cancellation-title"
      data-testid="seller-cancellation-request"
    >
      <div className="mini-quotes__head">
        <h2 id="cancellation-title" className="mini-section-title">
          {t('orders017.cancellation.title')}
        </h2>
        <StatusBadge tone={CANCELLATION_TONE[request.status]}>
          {t(`orders017.cancellation.status.${request.status}`)}
        </StatusBadge>
      </div>
      <dl className="mini-order-facts">
        <div>
          <dt>{t('orders017.reason')}</dt>
          <dd>{t(`orders017.cancellation.reason.${request.reasonCode}`)}</dd>
        </div>
        {request.note ? (
          <div>
            <dt>{t('orders017.customerNote')}</dt>
            <dd>{request.note}</dd>
          </div>
        ) : null}
        <div>
          <dt>{t('orders017.requestedAt')}</dt>
          <dd>{formatDateTime(request.createdAt, i18n.language)}</dd>
        </div>
        {request.decisionNote ? (
          <div>
            <dt>{t('orders017.yourNote')}</dt>
            <dd>{request.decisionNote}</dd>
          </div>
        ) : null}
      </dl>
      {request.status === 'SUBMITTED' ? <p>{t('orders017.cancellation.waiting')}</p> : null}
      {children}
    </section>
  );
}

function ApproveCancellationDialog({
  storeId,
  order,
  request,
  cmd,
  onCancel,
}: {
  storeId: string;
  order: SellerOrderRequest;
  request: CancellationRequest;
  cmd: OrderCommand;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const status = order.payment?.status;
  const paid = status === 'VERIFIED';
  const total = order.total ?? order.merchandiseTotal;
  return (
    <Dialog
      title={t('orders017.cancellation.approveTitle')}
      description={t('orders017.cancellation.approveText')}
      closeLabel={t('orders016c.actions.keep')}
      onClose={() => !cmd.busy && onCancel()}
      footer={
        <>
          <Button variant="secondary" disabled={cmd.busy} onClick={onCancel}>
            {t('orders016c.actions.keep')}
          </Button>
          <Button
            variant="danger"
            loading={cmd.busy}
            data-testid="approve-cancellation-submit"
            onClick={() =>
              void cmd.send(
                `approve-cancellation:${request.requestId}`,
                (body, key) => aftersales.approveCancellation(storeId, request.requestId, body, key),
                {},
                t('orders017.cancellation.approved'),
              )
            }
          >
            {t('orders017.cancellation.approveSubmit')}
          </Button>
        </>
      }
    >
      <div className="mini-form">
        <FormError error={cmd.error} />
        {paid ? (
          <p>
            <strong>{t('orders017.cancellation.refundOwed', { amount: formatMoney(total) })}</strong>
          </p>
        ) : status && PAYMENT_UNDECIDED.has(status) ? (
          <p className="mini-warning">{t('orders017.cancellation.decideFirst')}</p>
        ) : (
          <p>{t('orders017.cancellation.noRefund')}</p>
        )}
      </div>
    </Dialog>
  );
}

function ProblemsCard({ order, children }: { order: SellerOrderRequest; children: ReactNode }) {
  const { t } = useTranslation();
  const name = useLineName(order);
  const done = order.undeliveredInspection ?? [];
  return (
    <section
      className="mini-card mini-form"
      aria-labelledby="problems-title"
      data-testid="seller-order-problems"
    >
      <h2 id="problems-title" className="mini-section-title">
        {t('orders017.problems.title')}
      </h2>
      <MissingStockResult order={order} />
      {order.inspectionPending ? <p>{t('orders017.undelivered.pending')}</p> : null}
      {done.length > 0 ? (
        <>
          <p>{t('orders017.undelivered.recorded')}</p>
          <InspectionList items={done} name={name} />
        </>
      ) : null}
      {children}
    </section>
  );
}

function InspectionList({
  items,
  name,
}: {
  items: { lineId: string; sellableQuantity?: number; notSellableQuantity?: number }[];
  name: (lineId: string) => string;
}) {
  const { t } = useTranslation();
  return (
    <ul className="mini-order-lines">
      {items.map((i) => (
        <li key={i.lineId}>
          <span>{name(i.lineId)}</span>
          <span>
            {t('orders017.inspection.result', {
              sellable: i.sellableQuantity ?? 0,
              notSellable: i.notSellableQuantity ?? 0,
            })}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ReturnCard({
  order,
  request,
  children,
}: {
  order: SellerOrderRequest;
  request: ReturnRequest;
  children: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const name = useLineName(order);
  const time = (iso: string) => formatDateTime(iso, i18n.language);
  return (
    <section
      className="mini-card mini-form"
      aria-labelledby={`return-${request.returnId}`}
      data-testid="seller-return-request"
    >
      <div className="mini-quotes__head">
        <h2 id={`return-${request.returnId}`} className="mini-section-title">
          {t(`orders017.return.title_${request.kind}`)}
        </h2>
        <StatusBadge tone={RETURN_TONE[request.status]}>
          {t(`orders017.return.status.${request.status}`)}
        </StatusBadge>
      </div>
      <dl className="mini-order-facts">
        <div>
          <dt>{t('orders017.reason')}</dt>
          <dd>{t(`orders017.return.reason.${request.reasonCode}`)}</dd>
        </div>
        <div>
          <dt>{t('orders017.return.basis')}</dt>
          <dd>{t(`orders017.return.basisName.${request.basis}`)}</dd>
        </div>
        {request.note ? (
          <div>
            <dt>{t('orders017.customerNote')}</dt>
            <dd>{request.note}</dd>
          </div>
        ) : null}
        <div>
          <dt>{t('orders017.requestedAt')}</dt>
          <dd>{time(request.createdAt)}</dd>
        </div>
        {request.eligibleUntil ? (
          <div>
            <dt>{t('orders017.return.window')}</dt>
            <dd>{time(request.eligibleUntil)}</dd>
          </div>
        ) : null}
        {request.decisionNote ? (
          <div>
            <dt>{t('orders017.yourNote')}</dt>
            <dd>{request.decisionNote}</dd>
          </div>
        ) : null}
        {request.resolution ? (
          <div>
            <dt>{t('orders017.return.resolution')}</dt>
            <dd>{t(`orders017.return.resolutionName.${request.resolution}`)}</dd>
          </div>
        ) : null}
      </dl>
      <ul className="mini-order-lines" aria-label={t('orders017.return.items')}>
        {request.items.map((i) => (
          <li key={i.lineId}>
            <span>{name(i.lineId, i)}</span>
            <span>
              {t('orders017.return.requested', { count: i.quantity })}
              {i.receivedQuantity !== undefined
                ? ` · ${t('orders017.return.received', { count: i.receivedQuantity })}`
                : ''}
              {i.sellableQuantity !== undefined
                ? ` · ${t('orders017.inspection.result', {
                    sellable: i.sellableQuantity,
                    notSellable: i.notSellableQuantity ?? 0,
                  })}`
                : ''}
            </span>
          </li>
        ))}
      </ul>
      {request.kind === 'FAULT_CLAIM' ? (
        <p className="mini-muted">{t('orders0171.claim.sellerNote')}</p>
      ) : null}
      <ProposalList proposals={request.proposals ?? []} />
      {request.replacementOrder ? <ReplacementOrders items={[request.replacementOrder]} /> : null}
      {request.refundId ? (
        <p>
          <a href={`#refund-${request.refundId}`}>{t('orders017.return.refundLink')}</a>
        </p>
      ) : null}
      {children}
    </section>
  );
}

function ReturnPanel({
  storeId,
  order,
  request,
  cmd,
  open,
  show,
}: {
  storeId: string;
  order: SellerOrderRequest;
  request: ReturnRequest;
  cmd: OrderCommand;
  open: Panel | null;
  show: (panel: Panel | null) => void;
}) {
  const { t } = useTranslation();
  const name = useLineName(order);
  const allowed = new Set(request.allowedActions ?? []);
  const mine = open && 'id' in open && open.id === request.returnId ? open.kind : null;
  const close = () => show(null);
  if (mine === 'propose')
    return (
      <ProposeExchangeForm storeId={storeId} order={order} request={request} cmd={cmd} onCancel={close} />
    );
  if (mine === 'receipt')
    return <ReceiptForm storeId={storeId} order={order} cmd={cmd} onCancel={close} request={request} />;
  if (mine === 'inspection')
    return (
      <InspectionForm
        title={t('orders017.inspection.title')}
        intro={t('orders017.inspection.text')}
        lines={request.items.map((i) => ({
          lineId: i.lineId,
          name: name(i.lineId, i),
          total: i.receivedQuantity ?? 0,
        }))}
        cmd={cmd}
        onCancel={close}
        testId="return-inspection-form"
        onSubmit={(items) =>
          void cmd.send(
            `inspection:${request.returnId}`,
            (body, key) => aftersales.recordInspection(storeId, request.returnId, { ...body, items }, key),
            {},
            t('orders017.inspection.done'),
          )
        }
      />
    );
  return (
    <>
      <Actions>
        {allowed.has('APPROVE') ? (
          <Button
            block
            icon={CheckCircle2}
            loading={cmd.busy}
            data-testid="approve-return"
            onClick={() =>
              void cmd.send(
                `decide:${request.returnId}`,
                (body, key) =>
                  aftersales.decideReturn(storeId, request.returnId, { ...body, decision: 'APPROVE' }, key),
                {},
                t('orders017.return.approved'),
              )
            }
          >
            {t('orders017.return.approve')}
          </Button>
        ) : null}
        {allowed.has('DECLINE') ? (
          <Button
            block
            variant="secondary"
            icon={Ban}
            onClick={() => show({ kind: 'declineReturn', id: request.returnId })}
          >
            {t('orders017.return.decline')}
          </Button>
        ) : null}
        {allowed.has('RECORD_RECEIPT') ? (
          <Button block icon={PackageX} onClick={() => show({ kind: 'receipt', id: request.returnId })}>
            {t('orders017.receipt.action')}
          </Button>
        ) : null}
        {allowed.has('RECORD_INSPECTION') ? (
          <Button
            block
            icon={ClipboardCheck}
            onClick={() => show({ kind: 'inspection', id: request.returnId })}
          >
            {t('orders017.inspection.action')}
          </Button>
        ) : null}
        {allowed.has('PROPOSE_EXCHANGE') ? (
          <Button
            block
            icon={Repeat2}
            onClick={() => show({ kind: 'propose', id: request.returnId })}
            data-testid="propose-exchange"
          >
            {t('orders0171.propose.action')}
          </Button>
        ) : null}
        {allowed.has('RESOLVE') ? (
          <Button
            block
            variant={request.kind === 'RETURN' ? 'primary' : 'secondary'}
            icon={CheckCircle2}
            onClick={() => show({ kind: 'resolve', id: request.returnId })}
            data-testid="resolve-return"
          >
            {t(request.kind === 'RETURN' ? 'orders017.resolve.action' : 'orders0171.resolve.asRefund')}
          </Button>
        ) : null}
      </Actions>
      {mine === 'declineReturn' ? (
        <NoteDialog
          title={t('orders017.return.declineTitle')}
          text={t('orders017.return.declineText')}
          submitLabel={t('orders017.return.declineSubmit')}
          cmd={cmd}
          onCancel={close}
          testId="decline-return-submit"
          onSubmit={(note) =>
            void cmd.send(
              `decide:${request.returnId}`,
              (body, key) =>
                aftersales.decideReturn(
                  storeId,
                  request.returnId,
                  { ...body, decision: 'DECLINE', note },
                  key,
                ),
              {},
              t('orders017.return.declined'),
            )
          }
        />
      ) : null}
      {mine === 'resolve' ? (
        <Dialog
          title={t('orders017.resolve.title')}
          description={t(
            request.kind === 'RETURN'
              ? 'orders017.resolve.text'
              : request.kind === 'EXCHANGE'
                ? 'orders0171.resolve.textExchange'
                : 'orders0171.resolve.textClaim',
          )}
          closeLabel={t('orders016c.actions.keep')}
          onClose={() => !cmd.busy && close()}
          footer={
            <>
              <Button variant="secondary" disabled={cmd.busy} onClick={close}>
                {t('orders016c.actions.keep')}
              </Button>
              <Button
                loading={cmd.busy}
                data-testid="resolve-return-submit"
                onClick={() =>
                  void cmd.send(
                    `resolve:${request.returnId}`,
                    (body, key) => aftersales.resolveReturn(storeId, request.returnId, body, key),
                    {},
                    t('orders017.resolve.done'),
                  )
                }
              >
                {t('orders017.resolve.submit')}
              </Button>
            </>
          }
        >
          <FormError error={cmd.error} />
        </Dialog>
      ) : null}
    </>
  );
}

function RefundItem({ refund, children }: { refund: Refund; children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const time = (iso: string) => formatDateTime(iso, i18n.language);
  return (
    <article
      id={`refund-${refund.refundId}`}
      className="mini-form"
      data-testid="seller-refund"
      aria-label={t(`orders017.refund.reason.${refund.reason}`)}
    >
      <div className="mini-quotes__head">
        <strong className="mini-amount">{formatMoney(refund.amount)}</strong>
        <StatusBadge tone={REFUND_TONE[refund.status]}>
          {t(`orders017.refund.status.${refund.status}`)}
        </StatusBadge>
      </div>
      <p>{t(`orders017.refund.reason.${refund.reason}`)}</p>
      <dl className="mini-order-facts">
        {refund.merchandiseAmount ? (
          <div>
            <dt>{t('orders017.refund.merchandise')}</dt>
            <dd>{formatMoney(refund.merchandiseAmount)}</dd>
          </div>
        ) : null}
        {refund.deliveryFeeAmount ? (
          <div>
            <dt>{t('orders017.refund.deliveryFee')}</dt>
            <dd>{formatMoney(refund.deliveryFeeAmount)}</dd>
          </div>
        ) : null}
        {refund.status === 'REQUIRED' ? (
          <div>
            <dt>{t('orders017.refund.acknowledgeBy')}</dt>
            <dd>{time(refund.acknowledgeDueAt)}</dd>
          </div>
        ) : null}
        {refund.initiateDueAt && (refund.status === 'REQUIRED' || refund.status === 'ACKNOWLEDGED') ? (
          <div>
            <dt>{t('orders017.refund.initiateBy')}</dt>
            <dd>{time(refund.initiateDueAt)}</dd>
          </div>
        ) : null}
        {refund.method ? (
          <div>
            <dt>{t('orders017.refund.method')}</dt>
            <dd>{t(`orders017.refund.methodName.${refund.method}`)}</dd>
          </div>
        ) : null}
        {refund.refundedOn ? (
          <div>
            <dt>{t('orders017.refund.refundedOn')}</dt>
            <dd>{formatDate(`${refund.refundedOn}T05:00:00Z`, i18n.language)}</dd>
          </div>
        ) : null}
        {refund.reference ? (
          <div>
            <dt>{t('orders017.refund.reference')}</dt>
            <dd>{refund.reference}</dd>
          </div>
        ) : null}
        {refund.failureNote && refund.status === 'FAILED' ? (
          <div>
            <dt>{t('orders017.refund.failure')}</dt>
            <dd>{refund.failureNote}</dd>
          </div>
        ) : null}
      </dl>
      <CalendarNote refund={refund} />
      {refund.pendingCorrection ? (
        <CorrectionBanner correction={refund.pendingCorrection} scope="refund" />
      ) : null}
      {refund.overdue ? (
        <Alert tone="danger" title={t('orders017.refund.overdue')}>
          <p>{t('orders017.refund.provisional')}</p>
        </Alert>
      ) : refund.status === 'REQUIRED' || refund.status === 'ACKNOWLEDGED' ? (
        <p className="mini-muted">{t('orders017.refund.provisional')}</p>
      ) : null}
      {refund.status === 'COMPLETED' ? (
        <p className="mini-muted">{t('orders017.refund.sellerRecord')}</p>
      ) : null}
      {refund.disputeReason ? (
        <Alert tone="danger" title={t('orders017.refund.disputed')}>
          <p>{t(`orders017.refund.disputeReason.${refund.disputeReason}`)}</p>
          {refund.disputeNote ? <p>{refund.disputeNote}</p> : null}
        </Alert>
      ) : null}
      {refund.closureNote ? <p className="mini-muted">{refund.closureNote}</p> : null}
      {children}
    </article>
  );
}

function RefundPanel({
  storeId,
  refund,
  cmd,
  open,
  show,
}: {
  storeId: string;
  refund: Refund;
  cmd: OrderCommand;
  open: Panel | null;
  show: (panel: Panel | null) => void;
}) {
  const { t } = useTranslation();
  const allowed = new Set(refund.allowedActions ?? []);
  const mine = open && 'id' in open && open.id === refund.refundId ? open.kind : null;
  const close = () => show(null);
  const progress = (action: 'ACKNOWLEDGE' | 'INITIATE' | 'RETRY', success: string) =>
    void cmd.send(
      `progress:${refund.refundId}:${action}`,
      (body, key) => aftersales.advanceRefund(storeId, refund.refundId, { ...body, action }, key),
      {},
      success,
    );
  if (mine === 'refundComplete')
    return <RefundCompletionForm storeId={storeId} cmd={cmd} onCancel={close} refund={refund} />;
  if (mine === 'refundCorrection')
    return <RefundCorrectionForm storeId={storeId} cmd={cmd} onCancel={close} refund={refund} />;
  return (
    <>
      <Actions>
        {allowed.has('ACKNOWLEDGE') ? (
          <Button
            block
            variant="secondary"
            icon={CheckCircle2}
            loading={cmd.busy}
            onClick={() => progress('ACKNOWLEDGE', t('orders017.refund.acknowledged'))}
          >
            {t('orders017.refund.acknowledge')}
          </Button>
        ) : null}
        {allowed.has('INITIATE') ? (
          <Button
            block
            icon={Send}
            loading={cmd.busy}
            onClick={() => progress('INITIATE', t('orders017.refund.initiated'))}
          >
            {t('orders017.refund.initiate')}
          </Button>
        ) : null}
        {allowed.has('RECORD_COMPLETION') ? (
          <Button
            block
            icon={HandCoins}
            onClick={() => show({ kind: 'refundComplete', id: refund.refundId })}
            data-testid="refund-complete"
          >
            {t('orders017.refund.complete')}
          </Button>
        ) : null}
        {allowed.has('RETRY') ? (
          <Button
            block
            icon={RotateCcw}
            loading={cmd.busy}
            onClick={() => progress('RETRY', t('orders017.refund.retried'))}
          >
            {t('orders017.refund.retry')}
          </Button>
        ) : null}
        {allowed.has('RECORD_FAILURE') ? (
          <Button
            block
            variant="secondary"
            icon={XCircle}
            onClick={() => show({ kind: 'refundFailure', id: refund.refundId })}
          >
            {t('orders017.refund.failed')}
          </Button>
        ) : null}
        {allowed.has('PROPOSE_CORRECTION') ? (
          <Button
            block
            variant="secondary"
            icon={Scale}
            onClick={() => show({ kind: 'refundCorrection', id: refund.refundId })}
            data-testid="propose-refund-correction"
          >
            {t('orders0171.correction.action')}
          </Button>
        ) : null}
        {allowed.has('RESOLVE_DISPUTE') ? (
          <Button
            block
            variant="secondary"
            icon={CheckCircle2}
            onClick={() => show({ kind: 'refundDispute', id: refund.refundId })}
          >
            {t('orders017.refund.resolveDispute')}
          </Button>
        ) : null}
      </Actions>
      {mine === 'refundFailure' ? (
        <NoteDialog
          title={t('orders017.refund.failedTitle')}
          text={t('orders017.refund.failedText')}
          submitLabel={t('orders017.refund.failedSubmit')}
          cmd={cmd}
          onCancel={close}
          onSubmit={(note) =>
            void cmd.send(
              `progress:${refund.refundId}:RECORD_FAILURE`,
              (body, key) =>
                aftersales.advanceRefund(
                  storeId,
                  refund.refundId,
                  { ...body, action: 'RECORD_FAILURE', note },
                  key,
                ),
              {},
              t('orders017.refund.failedDone'),
            )
          }
        />
      ) : null}
      {mine === 'refundDispute' ? (
        <NoteDialog
          title={t('orders017.refund.resolveTitle')}
          text={t('orders017.refund.resolveText')}
          submitLabel={t('orders017.refund.resolveSubmit')}
          cmd={cmd}
          onCancel={close}
          onSubmit={(note) =>
            void cmd.send(
              `dispute:${refund.refundId}`,
              (body, key) => aftersales.resolveDispute(storeId, refund.refundId, { ...body, note }, key),
              {},
              t('orders017.refund.resolveDone'),
            )
          }
        />
      ) : null}
    </>
  );
}
