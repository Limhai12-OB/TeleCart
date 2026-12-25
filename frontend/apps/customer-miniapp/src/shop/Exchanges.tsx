import { useState } from 'react';
import { Link } from 'react-router';
import { Minus, Plus } from 'lucide-react';
import type { components, CustomerOrder, PaymentMethod } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { Button, IconButton, StatusBadge } from '@telecart/ui';
import { customerRequest } from '../api';
import { money, pick, shopPath } from './logic';
import { cambodiaTime } from './orderLogic';
import { FULFILLMENT_TONE, PAYMENT_TONE } from './progressLogic';
import { Note, Problem, Radios } from './aftersalesShared';
import { useAftersalesAction } from './useAftersalesAction';
import {
  PROPOSAL_TONE,
  acceptanceBody,
  checkFaultClaim,
  claimLines,
  faultClaimReasons,
  isZero,
  needsPaymentMethod,
  type ExchangeProposal,
  type FaultReason,
} from './exchangeLogic';

type S = components['schemas'];

interface Props {
  order: CustomerOrder;
  slug: string;
  onUpdated: (order: CustomerOrder, message: string) => void;
  onStale: (message: string) => void;
}

const enc = encodeURIComponent;
const requestPath = (slug: string, reference: string, returnId: string) =>
  `/customer/stores/${enc(slug)}/orders/${enc(reference)}/return-requests/${enc(returnId)}`;

/**
 * An exchange proposal from the seller (RD-V02, RD-V04, RD-V05): the replacement items, the credit for
 * the returned goods, the price difference and delivery fee, and the expiry in Cambodia time. Accepting
 * creates the replacement order; nothing is reserved before.
 */
export function ProposalCard({
  order,
  slug,
  returnId,
  proposal: p,
  onUpdated,
  onStale,
}: Props & { returnId: string; proposal: ExchangeProposal }) {
  const { t, i18n } = useTranslation();
  const action = useAftersalesAction(onUpdated, onStale);
  const allowed = new Set(p.allowedActions ?? []);
  const methods = p.paymentMethods ?? [];
  const pays = needsPaymentMethod(p);
  const [method, setMethod] = useState<PaymentMethod | null>(
    methods.length === 1 ? (methods[0] ?? null) : null,
  );
  const [declining, setDeclining] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const base = `${requestPath(slug, order.reference, returnId)}/proposals/${enc(p.proposalId)}`;
  const open = p.status === 'OPEN';

  const accept = () => {
    setSubmitted(true);
    const checked = acceptanceBody(p, method);
    if ('problem' in checked) return;
    void action.run(
      `accept:${p.proposalId}:${JSON.stringify(checked.body)}`,
      (key) => customerRequest<CustomerOrder>('POST', `${base}/acceptance`, checked.body, key),
      t('order0171.proposal.accepted'),
    );
  };
  const decline = () =>
    void action
      .run(
        `decline:${p.proposalId}`,
        (key) => customerRequest<CustomerOrder>('POST', `${base}/decline`, {}, key),
        t('order0171.proposal.declined'),
      )
      .then((ok) => ok && setDeclining(false));

  return (
    <article
      className="mini-stack mini-proposal"
      aria-label={t('order0171.proposal.title', { number: p.number })}
      data-testid="customer-exchange-proposal"
    >
      <div className="mini-order-row__top">
        <strong>{t('order0171.proposal.title', { number: p.number })}</strong>
        <StatusBadge tone={PROPOSAL_TONE[p.status]}>{t(`order0171.proposal.status.${p.status}`)}</StatusBadge>
      </div>
      {open ? (
        <p>
          <strong>
            {t('order0171.proposal.expires', { time: cambodiaTime(p.expiresAt, i18n.language) })}
          </strong>
        </p>
      ) : null}
      <ul className="mini-quote__list" aria-label={t('order0171.proposal.items')}>
        {p.items.map((i) => {
          const variant = pick(i.variantLabel, i18n.language);
          return (
            <li key={i.skuId}>
              <span>
                {pick(i.productName, i18n.language)}
                {variant ? ` — ${variant}` : ''}
                <span className="mini-muted">
                  {' '}
                  · {t('order016.checkout.qtyEach', { count: i.quantity, price: money(i.unitPrice) })}
                </span>
              </span>
              <span>{money(i.lineTotal)}</span>
            </li>
          );
        })}
      </ul>
      <dl className="mini-details" data-testid="customer-proposal-money">
        <div>
          <dt>{t('order0171.proposal.replacement')}</dt>
          <dd>{money(p.replacementValue)}</dd>
        </div>
        <div>
          <dt>{t('order0171.proposal.credit')}</dt>
          <dd>− {money(p.creditValue)}</dd>
        </div>
        <div>
          <dt>{t('order0171.proposal.deliveryFee')}</dt>
          <dd>{isZero(p.deliveryFee) ? t('order0171.proposal.free') : money(p.deliveryFee)}</dd>
        </div>
        <div className="mini-summary__total">
          <dt>{t('order0171.proposal.youPay')}</dt>
          <dd>{pays ? money(p.additionalPayment) : t('order0171.proposal.nothingToPay')}</dd>
        </div>
        {!isZero(p.refundDifference) ? (
          <div>
            <dt>{t('order0171.proposal.difference')}</dt>
            <dd>{money(p.refundDifference)}</dd>
          </div>
        ) : null}
        <div>
          <dt>{t('order0171.proposal.method')}</dt>
          <dd>{t(`order016.method.${p.fulfillmentMethod}`)}</dd>
        </div>
      </dl>
      <p className="mini-muted">{t('order0171.proposal.creditNote')}</p>
      {!isZero(p.refundDifference) ? (
        <p className="mini-muted">{t('order0171.proposal.differenceNote')}</p>
      ) : null}
      {p.note ? <p>{t('order0171.proposal.sellerNote', { note: p.note })}</p> : null}
      {p.status === 'ACCEPTED' || p.status === 'COMPLETED' ? (
        <p>{t(`order0171.proposal.statusText.${p.status}`)}</p>
      ) : null}
      {p.status === 'EXPIRED' || p.status === 'CANCELLED' || p.status === 'DECLINED' ? (
        <p className="mini-muted">{t(`order0171.proposal.statusText.${p.status}`)}</p>
      ) : null}
      <Problem text={action.problem} />
      {open && allowed.has('ACCEPT') && !declining ? (
        <form
          className="mini-form"
          aria-label={t('order0171.proposal.acceptTitle')}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            accept();
          }}
        >
          {pays ? (
            <Radios
              legend={t('order0171.proposal.payWith', { amount: money(p.additionalPayment) })}
              options={methods.map((m) => ({ value: m, label: t(`order016.payment.${m}`) }))}
              value={method}
              onChange={setMethod}
              error={submitted && !method ? t('order0171.proposal.chooseMethod') : undefined}
            />
          ) : null}
          <p className="mini-muted">{t('order0171.proposal.acceptText')}</p>
          <Button type="submit" block loading={action.busy} data-testid="accept-exchange">
            {t('order0171.proposal.accept')}
          </Button>
        </form>
      ) : null}
      {open && allowed.has('DECLINE') && !declining ? (
        <Button variant="secondary" block disabled={action.busy} onClick={() => setDeclining(true)}>
          {t('order0171.proposal.decline')}
        </Button>
      ) : null}
      {open && allowed.has('DECLINE') && declining ? (
        <div className="mini-form" role="group" aria-label={t('order0171.proposal.declineTitle')}>
          <p>{t('order0171.proposal.declineText')}</p>
          <Button
            variant="danger"
            block
            loading={action.busy}
            onClick={decline}
            data-testid="decline-exchange"
          >
            {t('order0171.proposal.declineConfirm')}
          </Button>
          <Button variant="ghost" block disabled={action.busy} onClick={() => setDeclining(false)}>
            {t('order017.keep')}
          </Button>
        </div>
      ) : null}
    </article>
  );
}

/** The replacement order of an exchange, linked both ways (RD-V02). */
export function ReplacementLink({ slug, summary }: { slug: string; summary: S['ReplacementOrderSummary'] }) {
  const { t } = useTranslation();
  return (
    <Link
      className="mini-link-row"
      to={shopPath(slug, `/orders/${summary.orderReference}`)}
      data-testid="customer-replacement-link"
    >
      <span>{t('order0171.replacement.link', { reference: summary.orderReference })}</span>
      <span className="mini-chips">
        {summary.paymentStatus ? (
          <StatusBadge tone={PAYMENT_TONE[summary.paymentStatus]}>
            {t(`order016c.paymentStatus.${summary.paymentStatus}`)}
          </StatusBadge>
        ) : null}
        {summary.fulfillmentStatus && summary.fulfillmentStatus !== 'NOT_STARTED' ? (
          <StatusBadge tone={FULFILLMENT_TONE[summary.fulfillmentStatus]}>
            {t(`order016c.fulfillmentStatus.${summary.fulfillmentStatus}`)}
          </StatusBadge>
        ) : null}
      </span>
    </Link>
  );
}

/**
 * RD-V03 late faulty-product claim: a fault reason, a required written description (text only; photos
 * are not accepted, OI-076) and the units. The seller decides; a decline is reviewed by TeleCart.
 */
export function FaultClaimForm({
  order,
  slug,
  onUpdated,
  onStale,
  onCancel,
}: Props & { onCancel: () => void }) {
  const { t, i18n } = useTranslation();
  const action = useAftersalesAction(onUpdated, onStale);
  const reasons = faultClaimReasons(order);
  const lines = claimLines(order);
  const [reason, setReason] = useState<FaultReason | null>(null);
  const [note, setNote] = useState('');
  const [qty, setQty] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const check = checkFaultClaim({ reason, note, quantities: qty });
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
    if (!check.body) return;
    const body = check.body;
    void action.run(
      `claim:${JSON.stringify(body)}`,
      (key) =>
        customerRequest<CustomerOrder>(
          'POST',
          `/customer/stores/${enc(slug)}/orders/${enc(order.reference)}/return-requests`,
          body,
          key,
        ),
      t('order0171.claim.sent'),
    );
  };

  return (
    <form
      className="mini-form"
      aria-label={t('order0171.claim.formTitle')}
      noValidate
      data-testid="fault-claim-form"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <p className="mini-muted">{t('order0171.claim.formText')}</p>
      <Problem text={action.problem} />
      <Radios
        legend={t('order0171.claim.reason')}
        options={reasons.map((r) => ({ value: r, label: t(`order017.return.reason.${r}`) }))}
        value={reason}
        onChange={setReason}
        error={submitted && check.errors.reason ? t('order017.chooseReason') : undefined}
      />
      <fieldset className="mini-choices">
        <legend className="tc-field__label">{t('order0171.claim.items')}</legend>
        {lines.map((l) => {
          const n = qty[l.lineId] ?? 0;
          const label = name(l.lineId);
          return (
            <div key={l.lineId} className="mini-order-row__top">
              <span>
                {label}
                <span className="mini-muted"> · {t('order017.return.upTo', { count: l.max })}</span>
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
                  disabled={n >= l.max || action.busy}
                  onClick={() => setQty((q) => ({ ...q, [l.lineId]: n + 1 }))}
                />
              </div>
            </div>
          );
        })}
        {submitted && check.errors.items ? (
          <p className="tc-field__error" role="alert">
            {t('order017.return.chooseItems')}
          </p>
        ) : null}
      </fieldset>
      <Note
        label={t('order0171.claim.description')}
        value={note}
        onChange={setNote}
        required
        error={submitted && check.errors.note ? t('order0171.claim.descriptionRequired') : undefined}
      />
      <p className="mini-muted">{t('order0171.claim.textOnly')}</p>
      <Button type="submit" block loading={action.busy} data-testid="send-fault-claim">
        {t('order0171.claim.send')}
      </Button>
      <Button variant="ghost" block disabled={action.busy} onClick={onCancel}>
        {t('order017.keep')}
      </Button>
    </form>
  );
}
