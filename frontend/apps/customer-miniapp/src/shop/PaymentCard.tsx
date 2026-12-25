import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Wallet } from 'lucide-react';
import {
  ApiError,
  type CustomerOrder,
  type OrderPayment,
  type PaymentInstructions,
} from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { Alert, Button, CopyField, LoadingIndicator, StatusBadge, TextField } from '@telecart/ui';
import { hapticNotify } from '@telecart/telegram';
import { api } from '../api';
import { useCustomer } from '../customer/useCustomer';
import { money } from './logic';
import { cambodiaTime } from './orderLogic';
import { isZero } from './exchangeLogic';
import { PAYMENT_TONE, isCashPayment, timeLeft } from './progressLogic';

const REFERENCE_MAX = 64;
/** States in which the customer still needs the seller's payment details. */
const INSTRUCTION_STATES = new Set(['AWAITING_PAYMENT', 'PENDING_VERIFICATION', 'VERIFICATION_FAILED']);
const RECONCILIATION = new Set(['RECONCILIATION_REQUIRED', 'RECONCILIATION_ESCALATED']);
const REPORT_PROBLEMS = new Set(['INVALID_STATE_TRANSITION', 'VALIDATION_FAILED']);

function reportProblem(e: unknown): { code: string; uncertain: boolean } {
  if (e instanceof ApiError) {
    if (e.kind === 'network' || e.kind === 'aborted') return { code: 'NETWORK', uncertain: true };
    if ((e.status ?? 0) >= 500) return { code: 'NETWORK', uncertain: true };
    if (e.status === 401) return { code: 'AUTHENTICATION_REQUIRED', uncertain: false };
    if (REPORT_PROBLEMS.has(e.code)) return { code: e.code, uncertain: false };
    return { code: 'GENERIC', uncertain: false };
  }
  return { code: 'NETWORK', uncertain: true };
}

/**
 * CM-09 payment (FR-PAY-007..010; RD-T02): the exact amount, the deadline in Cambodia time, the
 * seller's payment details from the order's instruction snapshot, and "I have paid" (a report, never
 * proof). Cash orders only show what to pay and when. The customer pays the seller directly.
 */
export function PaymentCard({
  order,
  slug,
  onUpdated,
  onStale,
}: {
  order: CustomerOrder;
  slug: string;
  onUpdated: (order: CustomerOrder, message: string) => void;
  onStale: (message: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const payment = order.payment;
  if (!payment || payment.status === 'UNPAID' || payment.status === 'VOID') return null;
  const cash = isCashPayment(payment.method);
  return (
    <section
      className="mini-card mini-summary"
      aria-labelledby="payment-title"
      data-testid="customer-payment"
    >
      <div className="mini-card-head">
        <h2 id="payment-title" className="mini-section-title">
          {t('order016c.pay.title')}
        </h2>
        <StatusBadge tone={PAYMENT_TONE[payment.status]}>
          {t(`order016c.paymentStatus.${payment.status}`)}
        </StatusBadge>
      </div>
      {payment.status === 'NOT_REQUIRED' ? (
        <p data-testid="customer-payment-not-required">{t('order0171.payment.notRequired')}</p>
      ) : cash ? (
        <CashPayment payment={payment} />
      ) : (
        <OnlinePayment
          order={order}
          payment={payment}
          slug={slug}
          onUpdated={onUpdated}
          onStale={onStale}
          language={i18n.language}
        />
      )}
    </section>
  );
}

function CashPayment({ payment }: { payment: OrderPayment }) {
  const { t } = useTranslation();
  if (payment.status === 'CASH_DUE')
    return (
      <p className="mini-pay-amount">
        <strong>
          {t(
            payment.method === 'CASH_ON_PICKUP' ? 'order016c.pay.cashPickup' : 'order016c.pay.cashDelivery',
            {
              amount: money(payment.amountDue),
            },
          )}
        </strong>
      </p>
    );
  const owed = payment.cashExcessOwed && !isZero(payment.cashExcessOwed) ? payment.cashExcessOwed : null;
  // Finding B: excess cash the seller still owes back is shown, and the payment is never called settled.
  const excess = owed ? (
    <p className="mini-note" role="status" data-testid="customer-cash-excess-owed">
      {t('order0171.payment.excessOwed', { amount: money(owed) })}
    </p>
  ) : null;
  if (payment.status === 'CASH_COLLECTED')
    return (
      <>
        {owed ? null : <p>{t('order016c.pay.cashPaid')}</p>}
        {excess}
      </>
    );
  return (
    <>
      <Outcome payment={payment} />
      {excess}
    </>
  );
}

/** Results after the payment window: refunds owed, refunds recorded, expiry. No timing is promised. */
function Outcome({ payment }: { payment: OrderPayment }) {
  const { t } = useTranslation();
  if (payment.refundObligation || payment.status === 'REFUND_PENDING') {
    const amount = payment.refundObligation?.amount ?? payment.amountDue;
    return (
      <Alert tone="warning" title={t('order016c.pay.refund', { amount: money(amount) })}>
        <p>{t('order016c.pay.refundText')}</p>
      </Alert>
    );
  }
  switch (payment.status) {
    case 'VERIFIED':
      return <p>{t('order016c.pay.verified')}</p>;
    case 'MISMATCH_RECONCILIATION':
      return <p>{t('order016c.pay.mismatch')}</p>;
    case 'REFUNDED':
      return <p>{t('order016c.pay.refunded')}</p>;
    case 'PARTIALLY_REFUNDED':
      return <p>{t('order016c.pay.partlyRefunded')}</p>;
    case 'EXPIRED':
      return <p>{t('order016c.pay.expired')}</p>;
    default:
      return RECONCILIATION.has(payment.status) ? <p>{t('order016c.pay.reconciliation')}</p> : null;
  }
}

function OnlinePayment({
  order,
  payment,
  slug,
  onUpdated,
  onStale,
  language,
}: {
  order: CustomerOrder;
  payment: OrderPayment;
  slug: string;
  onUpdated: (order: CustomerOrder, message: string) => void;
  onStale: (message: string) => void;
  language: string;
}) {
  const { t } = useTranslation();
  const due = INSTRUCTION_STATES.has(payment.status);
  if (!due) return <Outcome payment={payment} />;
  return (
    <>
      <dl>
        <div className="mini-summary__total">
          <dt>{t('order016c.pay.amount')}</dt>
          <dd>{money(payment.amountDue)}</dd>
        </div>
      </dl>
      {payment.deadline ? (
        <>
          <p>
            <strong>{t('order016c.pay.deadline', { time: cambodiaTime(payment.deadline, language) })}</strong>
          </p>
          <Countdown deadline={payment.deadline} />
        </>
      ) : null}
      {payment.status === 'PENDING_VERIFICATION' ? (
        <div className="mini-note" role="status">
          <div>
            <p>
              <strong>{t('order016c.pay.waiting')}</strong>
            </p>
            {payment.reportedAt ? (
              <p className="mini-muted">
                {t('order016c.pay.reportedAt', { time: cambodiaTime(payment.reportedAt, language) })}
              </p>
            ) : null}
            {payment.reportedReference ? (
              <p className="mini-muted">
                {t('order016c.pay.reportedReference', { reference: payment.reportedReference })}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
      {payment.status === 'VERIFICATION_FAILED' ? (
        <Alert
          tone="warning"
          title={t('order016c.pay.failed', {
            reason: t(`order016c.pay.reason.${payment.rejectionReason ?? 'NOT_RECEIVED'}`),
          })}
        >
          <p>{t('order016c.pay.failedNext')}</p>
        </Alert>
      ) : null}
      <p className="mini-muted">
        <Wallet size={16} aria-hidden="true" /> {t('order016c.pay.direct')}
      </p>
      <Instructions slug={slug} reference={order.reference} />
      {order.mayReportPayment ? (
        <ReportPayment order={order} slug={slug} onUpdated={onUpdated} onStale={onStale} />
      ) : null}
    </>
  );
}

/** Time left, recomputed on the device; the server's deadline never moves because of it. */
function Countdown({ deadline }: { deadline: string }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const left = timeLeft(deadline, now);
  if (left === null) return <p className="mini-muted">{t('order016c.pay.passed')}</p>;
  return (
    <p className="mini-muted">
      {t('order016c.pay.left', {
        time:
          left.hours > 0
            ? t('order016c.pay.hours', { hours: left.hours, minutes: left.minutes })
            : t('order016c.pay.minutes', { minutes: left.minutes }),
      })}{' '}
      {t('order016c.pay.leftNote')}
    </p>
  );
}

/** The instruction snapshot of this order (FR-PAY-029), with the KHQR image when there is one. */
function Instructions({ slug, reference }: { slug: string; reference: string }) {
  const { t } = useTranslation();
  const [data, setData] = useState<PaymentInstructions | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [image, setImage] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    let active = true;
    api.orders
      .paymentInstructions(slug, reference)
      .then((d) => {
        if (!active) return;
        setData(d);
        setState('ready');
      })
      .catch(() => active && setState('error'));
    return () => {
      active = false;
    };
  }, [slug, reference, attempt]);

  const wantsImage = data?.khqrImageAvailable === true;
  useEffect(() => {
    if (!wantsImage) return undefined;
    let active = true;
    let url: string | null = null;
    api.orders
      .paymentKhqrImage(slug, reference)
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setImage(url);
      })
      .catch(() => active && setImageFailed(true));
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
      setImage(null);
    };
  }, [wantsImage, slug, reference]);

  if (state === 'loading' && !data) return <LoadingIndicator label={t('order016c.pay.loading')} />;
  if (state === 'error' || !data)
    return (
      <Alert
        tone="warning"
        title={t('order016c.pay.error')}
        action={
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => {
              setState('loading');
              setAttempt((n) => n + 1);
            }}
          >
            {t('order016c.pay.retry')}
          </Button>
        }
      />
    );
  return (
    <div className="mini-pay-instructions" data-testid="payment-instructions">
      <h3 className="mini-subtitle">{t('order016c.pay.instructionsTitle')}</h3>
      {wantsImage ? (
        image ? (
          <figure className="mini-khqr">
            <img src={image} alt={t('order016c.pay.khqrAlt', { name: data.accountName })} />
            <figcaption>{t('order016c.pay.khqrHint', { amount: money(data.amount) })}</figcaption>
          </figure>
        ) : imageFailed ? (
          <p className="mini-muted">{t('order016c.pay.khqrError')}</p>
        ) : (
          <LoadingIndicator label={t('order016c.pay.loading')} />
        )
      ) : null}
      <dl className="mini-details">
        <div>
          <dt>{t('order016c.pay.accountName')}</dt>
          <dd>{data.accountName}</dd>
        </div>
        {data.bankName ? (
          <div>
            <dt>{t('order016c.pay.bankName')}</dt>
            <dd>{data.bankName}</dd>
          </div>
        ) : null}
        {!data.accountNumber && data.accountNumberMasked ? (
          <div>
            <dt>{t('order016c.pay.accountNumber')}</dt>
            <dd>{data.accountNumberMasked}</dd>
          </div>
        ) : null}
      </dl>
      {data.accountNumber ? (
        <CopyField
          label={t('order016c.pay.accountNumber')}
          value={data.accountNumber}
          copyLabel={t('order016c.pay.copy')}
          copiedLabel={t('order016c.pay.copied')}
        />
      ) : null}
      <CopyField
        label={t('order016c.pay.reference')}
        value={data.reference}
        copyLabel={t('order016c.pay.copy')}
        copiedLabel={t('order016c.pay.copied')}
      />
      <p className="mini-muted">{t('order016c.pay.referenceHint')}</p>
    </div>
  );
}

/**
 * "I have paid" (RD-T02): an optional transaction reference, sent with one Idempotency-Key per
 * attempt. The same reference sent again after a lost answer reuses the key, so the report is
 * recorded once; a new reference, or a definite answer, starts a new attempt.
 */
function ReportPayment({
  order,
  slug,
  onUpdated,
  onStale,
}: {
  order: CustomerOrder;
  slug: string;
  onUpdated: (order: CustomerOrder, message: string) => void;
  onStale: (message: string) => void;
}) {
  const { t } = useTranslation();
  const { webApp } = useCustomer();
  const [open, setOpen] = useState(false);
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const running = useRef(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const problemRef = useRef<HTMLDivElement>(null);
  const tooLong = reference.trim().length > REFERENCE_MAX;

  const send = async () => {
    if (running.current || tooLong) return;
    running.current = true;
    setBusy(true);
    setProblem(null);
    const fingerprint = reference.trim();
    if (!attempt.current || attempt.current.fingerprint !== fingerprint)
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    try {
      const updated = await api.orders.reportPayment(
        slug,
        order.reference,
        fingerprint ? { transactionReference: fingerprint } : {},
        attempt.current.key,
      );
      attempt.current = null;
      hapticNotify(webApp, 'success');
      setOpen(false);
      onUpdated(updated, t('order016c.pay.done'));
    } catch (e) {
      hapticNotify(webApp, 'error');
      const { code, uncertain } = reportProblem(e);
      if (!uncertain) attempt.current = null;
      if (code === 'INVALID_STATE_TRANSITION') {
        setOpen(false);
        onStale(t('order016c.pay.problem.INVALID_STATE_TRANSITION'));
        return;
      }
      setProblem(t(`order016c.pay.problem.${code}`));
      requestAnimationFrame(() => problemRef.current?.focus());
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  if (!open)
    return (
      <Button block onClick={() => setOpen(true)} data-testid="report-payment">
        {t('order016c.pay.report')}
      </Button>
    );
  return (
    <form
      className="mini-form mini-report"
      aria-labelledby="report-title"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <h3 id="report-title" className="mini-subtitle">
        {t('order016c.pay.reportTitle')}
      </h3>
      <p className="mini-muted">{t('order016c.pay.reportText')}</p>
      <div ref={problemRef} tabIndex={-1} className="mini-focus-target" aria-live="polite">
        {problem ? <Alert tone="danger" title={problem} /> : null}
      </div>
      <TextField
        label={t('order016c.pay.transactionReference')}
        hint={t('order016c.pay.transactionHint')}
        error={tooLong ? t('order016c.pay.transactionTooLong') : undefined}
        autoComplete="off"
        maxLength={REFERENCE_MAX}
        value={reference}
        onChange={(e) => setReference(e.currentTarget.value)}
      />
      <Button type="submit" block loading={busy}>
        {t('order016c.pay.send')}
      </Button>
      <Button variant="ghost" block disabled={busy} onClick={() => setOpen(false)}>
        {t('order016c.pay.cancel')}
      </Button>
    </form>
  );
}
