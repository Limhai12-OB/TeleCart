import { useId, useRef, useState, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import { ApiError, type components, type CustomerOrder } from '@telecart/api-client';
import { formatDate, useTranslation } from '@telecart/i18n';
import { Alert, Button, IconButton, StatusBadge, TextArea, type StatusTone } from '@telecart/ui';
import { hapticNotify } from '@telecart/telegram';
import { customerRequest } from '../api';
import { useCustomer } from '../customer/useCustomer';
import { money, pick } from './logic';
import { cambodiaTime } from './orderLogic';

type S = components['schemas'];
type Refund = S['Refund'];
type ReturnRequest = S['ReturnRequest'];
type CancelReason = S['CancellationRequestCreate']['reasonCode'];
type ReturnReason = S['ReturnRequestCreate']['reasonCode'];
type ReturnKind = S['ReturnRequestCreate']['kind'];
type DisputeReason = S['RefundDisputeRequest']['reasonCode'];

const NOTE_MAX = 500;
const CANCEL_REASONS: readonly CancelReason[] = [
  'CHANGED_MIND',
  'ORDERED_BY_MISTAKE',
  'FOUND_ELSEWHERE',
  'OTHER',
];
const DISPUTE_REASONS: readonly DisputeReason[] = ['NOT_RECEIVED', 'WRONG_AMOUNT', 'OTHER'];

/** Answers that mean the order moved on: explained, and the current order is loaded again. */
const RELOAD = new Set([
  'INVALID_STATE_TRANSITION',
  'CANCELLATION_NOT_ALLOWED_AFTER_HANDOVER',
  'CANCELLATION_REQUEST_EXISTS',
  'RETURN_REQUEST_EXISTS',
  'RETURN_NOT_ELIGIBLE',
]);
const KNOWN = new Set([...RELOAD, 'RETURN_QUANTITY_EXCEEDED', 'VALIDATION_FAILED', 'RATE_LIMITED']);

const RETURN_TONE: Record<S['ReturnStatus'], StatusTone> = {
  REQUESTED: 'info',
  APPROVED: 'info',
  DECLINED: 'neutral',
  GOODS_RECEIVED: 'info',
  INSPECTED: 'info',
  RESOLVED: 'success',
};
const REFUND_TONE: Record<S['RefundStatus'], StatusTone> = {
  REQUIRED: 'warning',
  ACKNOWLEDGED: 'warning',
  INITIATED: 'info',
  COMPLETED: 'success',
  FAILED: 'warning',
  DISPUTED: 'warning',
  ESCALATED: 'warning',
  CLOSED: 'neutral',
};

const enc = encodeURIComponent;
const orderPath = (slug: string, reference: string) =>
  `/customer/stores/${enc(slug)}/orders/${enc(reference)}`;

/** One action at a time; one Idempotency-Key per attempt, reused when the same input is sent again after no answer. */
function useAction(onUpdated: Props['onUpdated'], onStale: Props['onStale']) {
  const { t } = useTranslation();
  const { webApp } = useCustomer();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const running = useRef(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);

  const run = async (
    fingerprint: string,
    call: (key: string) => Promise<CustomerOrder>,
    success: string,
  ): Promise<boolean> => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setProblem(null);
    if (!attempt.current || attempt.current.fingerprint !== fingerprint)
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    try {
      const updated = await call(attempt.current.key);
      attempt.current = null;
      hapticNotify(webApp, 'success');
      onUpdated(updated, success);
      return true;
    } catch (e) {
      hapticNotify(webApp, 'error');
      const uncertain = !(e instanceof ApiError) || e.kind !== 'problem' || (e.status ?? 0) >= 500;
      if (uncertain) {
        setProblem(t('order017.problem.NETWORK'));
        return false;
      }
      attempt.current = null;
      const err = e as ApiError;
      const code =
        err.status === 401 ? 'AUTHENTICATION_REQUIRED' : KNOWN.has(err.code) ? err.code : 'GENERIC';
      if (RELOAD.has(code)) {
        onStale(t(`order017.problem.${code}`));
        return false;
      }
      setProblem(t(`order017.problem.${code}`));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { busy, problem, run, clear: () => setProblem(null) };
}

interface Props {
  order: CustomerOrder;
  slug: string;
  onUpdated: (order: CustomerOrder, message: string) => void;
  onStale: (message: string) => void;
}

/**
 * PROMPT-017 customer after-sales on the order screen (FR-RET-001..022; SM-08..SM-10): the payment
 * exception notice, cancellation requests, returns and exchanges within the server-computed window,
 * and refunds recorded by the seller. Nothing here is computed from the device clock; every action is
 * re-checked by the server.
 */
export function CustomerAftersales({ order, slug, onUpdated, onStale }: Props) {
  return (
    <>
      {order.stockReleasedAt ? <ReleasedNotice order={order} /> : null}
      <CancellationSection order={order} slug={slug} onUpdated={onUpdated} onStale={onStale} />
      <ReturnsSection order={order} slug={slug} onUpdated={onUpdated} onStale={onStale} />
      <RefundsSection order={order} slug={slug} onUpdated={onUpdated} onStale={onStale} />
    </>
  );
}

/** OI-097: the payment was not confirmed within 48 hours, so the items went back on sale. */
function ReleasedNotice({ order }: { order: CustomerOrder }) {
  const { t, i18n } = useTranslation();
  return (
    <Alert
      tone="warning"
      title={t('order017.released.title', { time: cambodiaTime(order.stockReleasedAt, i18n.language) })}
    >
      <p>{t('order017.released.text')}</p>
    </Alert>
  );
}

function Problem({ text }: { text: string | null }) {
  return <div aria-live="polite">{text ? <Alert tone="danger" title={text} /> : null}</div>;
}

function Radios<V extends string>({
  legend,
  options,
  value,
  onChange,
  error,
}: {
  legend: string;
  options: ReadonlyArray<{ value: V; label: string }>;
  value: V | null;
  onChange: (value: V) => void;
  error?: string;
}) {
  const group = useId();
  return (
    <fieldset className="mini-choices" aria-describedby={error ? `${group}-error` : undefined}>
      <legend className="tc-field__label">{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className="mini-choice">
          <input
            type="radio"
            name={group}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          <strong>{o.label}</strong>
        </label>
      ))}
      {error ? (
        <p id={`${group}-error`} className="tc-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

function Note({
  label,
  value,
  onChange,
  required,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string;
}) {
  const { t } = useTranslation();
  return (
    <TextArea
      label={label}
      hint={t('order017.noteHint')}
      optionalLabel={required ? undefined : t('order016.field.optional')}
      required={required}
      error={error}
      maxLength={NOTE_MAX}
      rows={3}
      value={value}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  );
}

function Card({
  id,
  title,
  children,
  testId,
}: {
  id: string;
  title: string;
  children: ReactNode;
  testId: string;
}) {
  return (
    <section className="mini-card mini-stack" aria-labelledby={id} data-testid={testId}>
      <h2 id={id} className="mini-section-title">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** FR-RET-001..006: ask the seller to cancel a confirmed order that has not been handed over. */
function CancellationSection({ order, slug, onUpdated, onStale }: Props) {
  const { t, i18n } = useTranslation();
  const action = useAction(onUpdated, onStale);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<CancelReason | null>(null);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const request = order.cancellationRequest;
  if (!request && !order.mayRequestCancellation) return null;
  const trimmed = note.trim();
  const noteBad = trimmed.length > NOTE_MAX || (reason === 'OTHER' && trimmed === '');

  const submit = () => {
    setSubmitted(true);
    if (!reason || noteBad) return;
    const body = { reasonCode: reason, ...(trimmed ? { note: trimmed } : {}) };
    void action
      .run(
        `cancel:${JSON.stringify(body)}`,
        (key) =>
          customerRequest<CustomerOrder>(
            'POST',
            `${orderPath(slug, order.reference)}/cancellation-requests`,
            body,
            key,
          ),
        t('order017.cancel.sent'),
      )
      .then((ok) => ok && setOpen(false));
  };

  return (
    <Card id="cancel-request-title" title={t('order017.cancel.title')} testId="customer-cancellation">
      {request ? (
        <>
          <div className="mini-order-row__top">
            <span>{t(`order017.cancel.reason.${request.reasonCode}`)}</span>
            <StatusBadge
              tone={
                request.status === 'SUBMITTED'
                  ? 'info'
                  : request.status === 'DECLINED'
                    ? 'neutral'
                    : 'success'
              }
            >
              {t(`order017.cancel.status.${request.status}`)}
            </StatusBadge>
          </div>
          <p className="mini-muted">
            {t('order017.cancel.sentAt', { time: cambodiaTime(request.createdAt, i18n.language) })}
          </p>
          <p>{t(`order017.cancel.statusText.${request.status}`)}</p>
          {request.status === 'DECLINED' && request.decisionNote ? (
            <p>{t('order017.cancel.sellerReason', { reason: request.decisionNote })}</p>
          ) : null}
        </>
      ) : null}
      {order.mayRequestCancellation && !open ? (
        <>
          <p className="mini-muted">{t('order017.cancel.intro')}</p>
          <Button variant="secondary" block onClick={() => setOpen(true)} data-testid="request-cancellation">
            {t('order017.cancel.action')}
          </Button>
        </>
      ) : null}
      {order.mayRequestCancellation && open ? (
        <form
          className="mini-form"
          aria-label={t('order017.cancel.formTitle')}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <p>{t('order017.cancel.formText')}</p>
          <Problem text={action.problem} />
          <Radios
            legend={t('order017.cancel.reasonLabel')}
            options={CANCEL_REASONS.map((r) => ({ value: r, label: t(`order017.cancel.reason.${r}`) }))}
            value={reason}
            onChange={setReason}
            error={submitted && !reason ? t('order017.chooseReason') : undefined}
          />
          <Note
            label={t('order017.note')}
            value={note}
            onChange={setNote}
            required={reason === 'OTHER'}
            error={submitted && noteBad ? t('order017.noteRequired') : undefined}
          />
          <Button type="submit" block loading={action.busy}>
            {t('order017.cancel.send')}
          </Button>
          <Button variant="ghost" block disabled={action.busy} onClick={() => setOpen(false)}>
            {t('order017.keep')}
          </Button>
        </form>
      ) : null}
    </Card>
  );
}

/** FR-RET-007..011 (RD-Q03): returns and exchanges within the window the server computed. */
function ReturnsSection({ order, slug, onUpdated, onStale }: Props) {
  const { t, i18n } = useTranslation();
  const eligibility = order.returnEligibility;
  const requests = order.returnRequests ?? [];
  const [open, setOpen] = useState(false);
  if (!eligibility && requests.length === 0) return null;
  return (
    <Card id="returns-title" title={t('order017.return.title')} testId="customer-returns">
      {eligibility?.eligible && eligibility.eligibleUntil ? (
        <p>
          <strong>
            {t('order017.return.until', { time: cambodiaTime(eligibility.eligibleUntil, i18n.language) })}
          </strong>
        </p>
      ) : null}
      {eligibility && !eligibility.eligible && eligibility.notEligibleReason ? (
        <p className="mini-muted">{t(`order017.return.notEligible.${eligibility.notEligibleReason}`)}</p>
      ) : null}
      {requests.map((r) => (
        <ReturnItem key={r.returnId} order={order} request={r} />
      ))}
      {eligibility?.eligible && !open ? (
        <Button variant="secondary" block onClick={() => setOpen(true)} data-testid="request-return">
          {t('order017.return.action')}
        </Button>
      ) : null}
      {eligibility?.eligible && open ? (
        <ReturnForm
          order={order}
          slug={slug}
          eligibility={eligibility}
          onUpdated={(o, m) => {
            setOpen(false);
            onUpdated(o, m);
          }}
          onStale={onStale}
          onCancel={() => setOpen(false)}
        />
      ) : null}
      <p className="mini-muted">{t('order017.return.legal')}</p>
    </Card>
  );
}

function ReturnForm({
  order,
  slug,
  eligibility,
  onUpdated,
  onStale,
  onCancel,
}: Props & { eligibility: S['ReturnEligibility']; onCancel: () => void }) {
  const { t, i18n } = useTranslation();
  const action = useAction(onUpdated, onStale);
  const kinds = eligibility.kinds ?? ['RETURN'];
  const reasons = eligibility.reasonCodes ?? [];
  const lines = (eligibility.lines ?? []).filter((l) => l.returnableQuantity > 0);
  const [kind, setKind] = useState<ReturnKind | null>(kinds.length === 1 ? (kinds[0] ?? null) : null);
  const [reason, setReason] = useState<ReturnReason | null>(null);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const items = lines
    .filter((l) => (qty[l.lineId] ?? 0) > 0)
    .map((l) => ({ lineId: l.lineId, quantity: qty[l.lineId] ?? 0 }));
  const noteBad = note.trim().length > NOTE_MAX;
  const name = (lineId: string) => {
    const line = order.lines.find((l) => l.lineId === lineId);
    if (!line) return t('order017.item');
    const variant = pick(line.variantLabel, i18n.language);
    return variant
      ? `${pick(line.productName, i18n.language)} — ${variant}`
      : pick(line.productName, i18n.language);
  };

  const submit = () => {
    setSubmitted(true);
    if (!kind || !reason || items.length === 0 || noteBad) return;
    const body = { kind, reasonCode: reason, ...(note.trim() ? { note: note.trim() } : {}), items };
    void action.run(
      `return:${JSON.stringify(body)}`,
      (key) =>
        customerRequest<CustomerOrder>(
          'POST',
          `${orderPath(slug, order.reference)}/return-requests`,
          body,
          key,
        ),
      t('order017.return.sent'),
    );
  };

  return (
    <form
      className="mini-form"
      aria-label={t('order017.return.formTitle')}
      noValidate
      data-testid="return-form"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <p className="mini-muted">{t('order017.return.formText')}</p>
      <Problem text={action.problem} />
      {kinds.length > 1 ? (
        <Radios
          legend={t('order017.return.kind')}
          options={kinds.map((k) => ({ value: k, label: t(`order017.return.kindName.${k}`) }))}
          value={kind}
          onChange={setKind}
          error={submitted && !kind ? t('order017.return.chooseKind') : undefined}
        />
      ) : null}
      <Radios
        legend={t('order017.reasonLabel')}
        options={reasons.map((r) => ({ value: r, label: t(`order017.return.reason.${r}`) }))}
        value={reason}
        onChange={setReason}
        error={submitted && !reason ? t('order017.chooseReason') : undefined}
      />
      <fieldset className="mini-choices">
        <legend className="tc-field__label">{t('order017.return.items')}</legend>
        {lines.map((l) => {
          const n = qty[l.lineId] ?? 0;
          const label = name(l.lineId);
          return (
            <div key={l.lineId} className="mini-order-row__top">
              <span>
                {label}
                <span className="mini-muted">
                  {' '}
                  · {t('order017.return.upTo', { count: l.returnableQuantity })}
                </span>
              </span>
              <div
                className="mini-stepper"
                role="group"
                aria-label={t('order017.return.quantityOf', { name: label })}
              >
                <IconButton
                  icon={Minus}
                  label={t('order017.return.decrease', { name: label })}
                  disabled={n <= 0 || action.busy}
                  onClick={() => setQty((q) => ({ ...q, [l.lineId]: n - 1 }))}
                />
                <output aria-live="polite">{n}</output>
                <IconButton
                  icon={Plus}
                  label={t('order017.return.increase', { name: label })}
                  disabled={n >= l.returnableQuantity || action.busy}
                  onClick={() => setQty((q) => ({ ...q, [l.lineId]: n + 1 }))}
                />
              </div>
            </div>
          );
        })}
        {submitted && items.length === 0 ? (
          <p className="tc-field__error" role="alert">
            {t('order017.return.chooseItems')}
          </p>
        ) : null}
      </fieldset>
      <Note
        label={t('order017.note')}
        value={note}
        onChange={setNote}
        error={submitted && noteBad ? t('order017.noteRequired') : undefined}
      />
      <p className="mini-muted">{t('order017.return.noPhotos')}</p>
      <Button type="submit" block loading={action.busy}>
        {t('order017.return.send')}
      </Button>
      <Button variant="ghost" block disabled={action.busy} onClick={onCancel}>
        {t('order017.keep')}
      </Button>
    </form>
  );
}

function ReturnItem({ order, request }: { order: CustomerOrder; request: ReturnRequest }) {
  const { t, i18n } = useTranslation();
  const name = (lineId: string) => {
    const line = order.lines.find((l) => l.lineId === lineId);
    return line ? pick(line.productName, i18n.language) : t('order017.item');
  };
  return (
    <article
      className="mini-stack"
      aria-label={t(`order017.return.kindName.${request.kind}`)}
      data-testid="customer-return"
    >
      <div className="mini-order-row__top">
        <strong>{t(`order017.return.kindName.${request.kind}`)}</strong>
        <StatusBadge tone={RETURN_TONE[request.status]}>
          {t(`order017.return.status.${request.status}`)}
        </StatusBadge>
      </div>
      <p className="mini-muted">
        {t(`order017.return.reason.${request.reasonCode}`)} · {cambodiaTime(request.createdAt, i18n.language)}
      </p>
      <p>{t(`order017.return.statusText.${request.status}`)}</p>
      {request.decisionNote && request.status === 'DECLINED' ? (
        <p>{t('order017.cancel.sellerReason', { reason: request.decisionNote })}</p>
      ) : null}
      <ul className="mini-quote__list">
        {request.items.map((i) => (
          <li key={i.lineId}>
            <span>{name(i.lineId)}</span>
            <span>
              {t('order017.return.asked', { count: i.quantity })}
              {i.receivedQuantity !== undefined
                ? ` · ${t('order017.return.received', { count: i.receivedQuantity })}`
                : ''}
              {i.sellableQuantity !== undefined
                ? ` · ${t('order017.return.inspected', { sellable: i.sellableQuantity, notSellable: i.notSellableQuantity ?? 0 })}`
                : ''}
            </span>
          </li>
        ))}
      </ul>
      {request.exchangeSettlementPending ? (
        <p className="mini-muted">{t('order017.return.exchangePending')}</p>
      ) : null}
      {request.resolution ? <p>{t(`order017.return.resolution.${request.resolution}`)}</p> : null}
      {request.refundId ? (
        <p>
          <a href={`#refund-${request.refundId}`}>{t('order017.return.refundLink')}</a>
        </p>
      ) : null}
    </article>
  );
}

/** FR-RET-012..014, 020: refunds the seller owes and records; never a bank confirmation. */
function RefundsSection({ order, slug, onUpdated, onStale }: Props) {
  const { t } = useTranslation();
  const refunds = order.refunds ?? [];
  if (refunds.length === 0) return null;
  return (
    <Card id="refunds-title" title={t('order017.refund.title')} testId="customer-refunds">
      <p className="mini-muted">{t('order017.refund.intro')}</p>
      {refunds.map((r) => (
        <RefundItem
          key={r.refundId}
          order={order}
          slug={slug}
          refund={r}
          onUpdated={onUpdated}
          onStale={onStale}
        />
      ))}
    </Card>
  );
}

function RefundItem({ order, slug, refund, onUpdated, onStale }: Props & { refund: Refund }) {
  const { t, i18n } = useTranslation();
  const action = useAction(onUpdated, onStale);
  const allowed = new Set(refund.allowedActions ?? []);
  const [disputing, setDisputing] = useState(false);
  const [reason, setReason] = useState<DisputeReason | null>(null);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const trimmed = note.trim();
  const noteBad = trimmed.length > NOTE_MAX || (reason === 'OTHER' && trimmed === '');
  const base = `${orderPath(slug, order.reference)}/refunds/${enc(refund.refundId)}`;

  const dispute = () => {
    setSubmitted(true);
    if (!reason || noteBad) return;
    const body = { reasonCode: reason, ...(trimmed ? { note: trimmed } : {}) };
    void action
      .run(
        `dispute:${refund.refundId}:${JSON.stringify(body)}`,
        (key) => customerRequest<CustomerOrder>('POST', `${base}/disputes`, body, key),
        t('order017.refund.disputeSent'),
      )
      .then((ok) => ok && setDisputing(false));
  };

  return (
    <article
      id={`refund-${refund.refundId}`}
      className="mini-stack"
      data-testid="customer-refund"
      aria-label={t(`order017.refund.reason.${refund.reason}`)}
    >
      <div className="mini-order-row__top">
        <strong>{money(refund.amount)}</strong>
        <StatusBadge tone={REFUND_TONE[refund.status]}>
          {t(`order017.refund.status.${refund.status}`)}
        </StatusBadge>
      </div>
      <p className="mini-muted">{t(`order017.refund.reason.${refund.reason}`)}</p>
      <dl className="mini-details">
        {refund.method ? (
          <div>
            <dt>{t('order017.refund.method')}</dt>
            <dd>{t(`order017.refund.methodName.${refund.method}`)}</dd>
          </div>
        ) : null}
        {refund.refundedOn ? (
          <div>
            <dt>{t('order017.refund.refundedOn')}</dt>
            <dd>{formatDate(`${refund.refundedOn}T05:00:00Z`, i18n.language)}</dd>
          </div>
        ) : null}
        {refund.reference ? (
          <div>
            <dt>{t('order017.refund.reference')}</dt>
            <dd>{refund.reference}</dd>
          </div>
        ) : null}
      </dl>
      <p>{t(`order017.refund.statusText.${refund.status}`)}</p>
      {refund.status === 'COMPLETED' || refund.sellerReported ? (
        <p className="mini-muted">{t('order017.refund.sellerRecord')}</p>
      ) : null}
      <Problem text={action.problem} />
      {allowed.has('ACKNOWLEDGE_RECEIPT') && !disputing ? (
        <Button
          block
          loading={action.busy}
          onClick={() =>
            void action.run(
              `ack:${refund.refundId}`,
              (key) => customerRequest<CustomerOrder>('POST', `${base}/acknowledgement`, {}, key),
              t('order017.refund.acknowledged'),
            )
          }
        >
          {t('order017.refund.acknowledge')}
        </Button>
      ) : null}
      {allowed.has('DISPUTE') && !disputing ? (
        <Button block variant="secondary" disabled={action.busy} onClick={() => setDisputing(true)}>
          {t('order017.refund.dispute')}
        </Button>
      ) : null}
      {allowed.has('DISPUTE') && disputing ? (
        <form
          className="mini-form"
          aria-label={t('order017.refund.disputeTitle')}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            dispute();
          }}
        >
          <p>{t('order017.refund.disputeText')}</p>
          <Radios
            legend={t('order017.reasonLabel')}
            options={DISPUTE_REASONS.map((r) => ({
              value: r,
              label: t(`order017.refund.disputeReason.${r}`),
            }))}
            value={reason}
            onChange={setReason}
            error={submitted && !reason ? t('order017.chooseReason') : undefined}
          />
          <Note
            label={t('order017.note')}
            value={note}
            onChange={setNote}
            required={reason === 'OTHER'}
            error={submitted && noteBad ? t('order017.noteRequired') : undefined}
          />
          <Button type="submit" block loading={action.busy}>
            {t('order017.refund.disputeSend')}
          </Button>
          <Button variant="ghost" block disabled={action.busy} onClick={() => setDisputing(false)}>
            {t('order017.keep')}
          </Button>
        </form>
      ) : null}
    </article>
  );
}
