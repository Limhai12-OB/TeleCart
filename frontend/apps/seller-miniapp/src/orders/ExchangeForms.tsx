import { useState } from 'react';
import { Link } from 'react-router';
import { Plus, Search, Trash2 } from 'lucide-react';
import { Alert, Button, IconButton, ListSkeleton, StatusBadge, TextField } from '@telecart/ui';
import { formatDateTime, formatMoney, useTranslation } from '@telecart/i18n';
import type { components, InventoryBalance, SellerOrderRequest } from '@telecart/api-client';
import { api } from '../api';
import { useLoad } from '../lib';
import { LoadFailed } from '../shared';
import { localized, optionName, useLang } from '../catalog/logic';
import { ActionForm, AmountField, Choice, NoteField } from './commandForms';
import { noteProblem } from './commandLogic';
import { useLineName } from './useLineName';
import type { OrderCommand, SentBody } from './useOrderCommand';
import { aftersales, type Refund, type ReturnRequest } from './aftersalesApi';
import { FULFILLMENT_TONE, PAYMENT_TONE } from './commandLogic';
import type { Currency } from './money';
import {
  CORRECTION_TONE,
  MAX_PROPOSAL_LINES,
  PROPOSAL_TONE,
  checkProposal,
  checkRefundCorrection,
  deliveryFeeAllowed,
  missingStockFeedback,
  receivedUnits,
  replacementMethods,
  unconfiguredCalendarYear,
  type CorrectionSummary,
  type ExchangeProposal,
  type FulfillmentMethod,
  type ProposalLine,
} from './exchangeLogic';

type S = components['schemas'];

/** Product and option name of an inventory row, in the seller's language. */
function skuName(row: Pick<InventoryBalance, 'productName' | 'attributeValues'>, lang: 'en' | 'km') {
  const product = localized(row.productName, lang);
  const option = optionName(row.attributeValues, lang);
  return option ? `${product} — ${option}` : product;
}

interface Chosen extends ProposalLine {
  name: string;
}

/**
 * PROPOSE_EXCHANGE (RD-V02, RD-V04, RD-V05): replacement products of this store with their current
 * availability (shown, not reserved), up to the units received back, the method and a delivery fee
 * only for a change-of-mind delivery exchange. The customer has 2 hours to accept.
 */
export function ProposeExchangeForm({
  storeId,
  order,
  request,
  cmd,
  onCancel,
}: {
  storeId: string;
  order: SellerOrderRequest;
  request: ReturnRequest;
  cmd: OrderCommand;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const currency = (order.total ?? order.merchandiseTotal).currency as Currency;
  const maxUnits = receivedUnits(request);
  const methods = replacementMethods(order);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const inventory = useLoad(
    () => api.seller.inventory(storeId, { ...(query ? { q: query } : {}), limit: 50 }),
    `exchange-inventory:${storeId}:${query}`,
  );
  const [lines, setLines] = useState<Chosen[]>([]);
  const [method, setMethod] = useState<FulfillmentMethod | null>(methods.length === 1 ? 'PICKUP' : null);
  const [fee, setFee] = useState('');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const feeAllowed = deliveryFeeAllowed(request, method);
  const check = checkProposal({ lines, maxUnits, method, fee, feeAllowed, currency, note });
  const e = check.errors;

  const add = (row: InventoryBalance) =>
    setLines((list) =>
      list.some((l) => l.skuId === row.skuId) || list.length >= MAX_PROPOSAL_LINES
        ? list
        : [...list, { skuId: row.skuId, quantity: '1', available: row.available, name: skuName(row, lang) }],
    );

  const submit = () => {
    setSubmitted(true);
    if (!check.body) return;
    void cmd.send(
      `propose:${request.returnId}`,
      (body, key) =>
        aftersales.proposeExchange(
          storeId,
          request.returnId,
          body as SentBody & S['ExchangeProposalCreate'],
          key,
        ),
      check.body,
      t('orders0171.propose.done'),
    );
  };

  const rows = (inventory.data?.items ?? []).filter(
    (r) => r.productStatus === undefined || r.productStatus === 'ACTIVE',
  );
  return (
    <ActionForm
      title={t('orders0171.propose.title')}
      intro={
        <>
          <p>{t('orders0171.propose.text', { count: maxUnits })}</p>
          <p>{t('orders0171.propose.window')}</p>
        </>
      }
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders0171.propose.submit')}
      onSubmit={submit}
      onCancel={onCancel}
      testId="propose-exchange-form"
    >
      <fieldset className="mini-choice">
        <legend className="tc-field__label">{t('orders0171.propose.pick')}</legend>
        <div className="mini-exchange-search">
          <TextField
            label={t('orders0171.propose.search')}
            type="search"
            autoComplete="off"
            value={search}
            onChange={(ev) => setSearch(ev.currentTarget.value)}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter') {
                ev.preventDefault();
                setQuery(search.trim());
              }
            }}
          />
          <Button variant="secondary" icon={Search} onClick={() => setQuery(search.trim())}>
            {t('orders0171.propose.searchSubmit')}
          </Button>
        </div>
        {inventory.failed ? (
          <LoadFailed onRetry={inventory.reload} />
        ) : !inventory.data ? (
          <ListSkeleton label={t('orders0171.propose.loading')} rows={2} />
        ) : rows.length === 0 ? (
          <p className="mini-muted">{t('orders0171.propose.noProducts')}</p>
        ) : (
          <ul
            className="mini-order-lines"
            aria-label={t('orders0171.propose.catalog')}
            data-testid="exchange-catalog"
          >
            {rows.map((r) => {
              const name = skuName(r, lang);
              const chosen = lines.some((l) => l.skuId === r.skuId);
              return (
                <li key={r.skuId}>
                  <span>
                    {name}
                    <small className="mini-muted">
                      {' '}
                      · {t('orders0171.propose.available', { count: r.available })}
                    </small>
                  </span>
                  <IconButton
                    icon={Plus}
                    label={t('orders0171.propose.add', { name })}
                    disabled={chosen || r.available < 1 || lines.length >= MAX_PROPOSAL_LINES || cmd.busy}
                    onClick={() => add(r)}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </fieldset>
      {lines.length > 0 ? (
        <fieldset className="mini-choice" data-testid="exchange-chosen">
          <legend className="tc-field__label">{t('orders0171.propose.chosen')}</legend>
          {lines.map((l) => (
            <div key={l.skuId} className="mini-exchange-line">
              <TextField
                label={t('orders0171.propose.quantity', { name: l.name })}
                hint={t('orders0171.propose.available', { count: l.available })}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                required
                value={l.quantity}
                onChange={(ev) => {
                  const value = ev.currentTarget.value.replace(/\D/g, '').slice(0, 4);
                  setLines((list) => list.map((x) => (x.skuId === l.skuId ? { ...x, quantity: value } : x)));
                }}
                error={
                  submitted && e.lines[l.skuId]
                    ? t(`orders0171.propose.line_${e.lines[l.skuId]}`, { count: l.available })
                    : undefined
                }
              />
              <IconButton
                icon={Trash2}
                label={t('orders0171.propose.remove', { name: l.name })}
                disabled={cmd.busy}
                onClick={() => setLines((list) => list.filter((x) => x.skuId !== l.skuId))}
              />
            </div>
          ))}
        </fieldset>
      ) : null}
      {submitted && e.items ? (
        <p className="tc-field__error" role="alert">
          {t(`orders0171.propose.items_${e.items}`, { count: maxUnits, max: MAX_PROPOSAL_LINES })}
        </p>
      ) : null}
      <Choice
        legend={t('orders0171.propose.method')}
        options={methods.map((m) => ({ value: m, label: t(`orders016.method.${m}`) }))}
        value={method}
        onChange={(m) => {
          setMethod(m);
          if (m === 'PICKUP') setFee('');
        }}
        error={submitted && e.method ? t('orders0171.propose.chooseMethod') : undefined}
      />
      {feeAllowed ? (
        <AmountField
          label={t('orders0171.propose.fee', { currency })}
          currency={currency}
          value={fee}
          onChange={setFee}
          error={
            cmd.fields.deliveryFee ??
            (submitted && e.fee ? t(`orders016c.amountInvalid_${currency}`) : undefined)
          }
        />
      ) : method && method !== 'PICKUP' ? (
        <p className="mini-muted" data-testid="exchange-free-delivery">
          {t('orders0171.propose.freeDelivery')}
        </p>
      ) : null}
      {feeAllowed ? <p className="mini-muted">{t('orders0171.propose.feeHelp')}</p> : null}
      <NoteField
        value={note}
        onChange={setNote}
        hint={t('orders0171.propose.noteHint')}
        error={submitted && e.note ? t('orders016c.note.required') : undefined}
      />
    </ActionForm>
  );
}

/** Proposal history of one request: the newest first, with the money and the 2-hour expiry. */
export function ProposalList({ proposals }: { proposals: ExchangeProposal[] }) {
  const { t, i18n } = useTranslation();
  const lang = useLang();
  if (proposals.length === 0) return null;
  const time = (iso: string) => formatDateTime(iso, i18n.language);
  return (
    <ol className="mini-quotes" aria-label={t('orders0171.proposal.list')}>
      {[...proposals]
        .sort((a, b) => b.number - a.number)
        .map((p) => (
          <li key={p.proposalId} className="mini-proposal" data-testid="seller-exchange-proposal">
            <div className="mini-quotes__head">
              <strong>{t('orders0171.proposal.number', { number: p.number })}</strong>
              <StatusBadge tone={PROPOSAL_TONE[p.status]}>
                {t(`orders0171.proposal.status.${p.status}`)}
              </StatusBadge>
            </div>
            <ul className="mini-order-lines" aria-label={t('orders0171.proposal.items')}>
              {p.items.map((i) => {
                const variant = localized(i.variantLabel, lang);
                const product = localized(i.productName, lang);
                return (
                  <li key={i.skuId}>
                    <span>{variant ? `${product} — ${variant}` : product}</span>
                    <span>
                      {i.quantity} × {formatMoney(i.unitPrice)} = {formatMoney(i.lineTotal)}
                    </span>
                  </li>
                );
              })}
            </ul>
            <ProposalMoney proposal={p} />
            <dl className="mini-order-facts">
              <div>
                <dt>{t('orders0171.proposal.method')}</dt>
                <dd>{t(`orders016.method.${p.fulfillmentMethod}`)}</dd>
              </div>
              <div>
                <dt>{t('orders0171.proposal.issued')}</dt>
                <dd>{time(p.issuedAt)}</dd>
              </div>
              <div>
                <dt>{t('orders0171.proposal.expires')}</dt>
                <dd>{time(p.expiresAt)}</dd>
              </div>
              {p.decidedAt ? (
                <div>
                  <dt>{t('orders0171.proposal.decided')}</dt>
                  <dd>{time(p.decidedAt)}</dd>
                </div>
              ) : null}
              {p.note ? (
                <div>
                  <dt>{t('orders017.yourNote')}</dt>
                  <dd>{p.note}</dd>
                </div>
              ) : null}
            </dl>
            {p.status === 'OPEN' ? <p className="mini-muted">{t('orders0171.proposal.waiting')}</p> : null}
            {p.status === 'CANCELLED' ? (
              <p className="mini-muted">{t('orders0171.proposal.cancelledText')}</p>
            ) : null}
          </li>
        ))}
    </ol>
  );
}

/** Credit, replacement value, delivery fee and what the customer pays or gets back. */
export function ProposalMoney({ proposal: p }: { proposal: ExchangeProposal }) {
  const { t } = useTranslation();
  return (
    <dl className="mini-order-facts" data-testid="proposal-money">
      <div>
        <dt>{t('orders0171.proposal.credit')}</dt>
        <dd>{formatMoney(p.creditValue)}</dd>
      </div>
      <div>
        <dt>{t('orders0171.proposal.replacement')}</dt>
        <dd>{formatMoney(p.replacementValue)}</dd>
      </div>
      <div>
        <dt>{t('orders0171.proposal.deliveryFee')}</dt>
        <dd>{formatMoney(p.deliveryFee)}</dd>
      </div>
      <div>
        <dt>{t('orders0171.proposal.additional')}</dt>
        <dd>
          <strong>{formatMoney(p.additionalPayment)}</strong>
        </dd>
      </div>
      <div>
        <dt>{t('orders0171.proposal.difference')}</dt>
        <dd>{formatMoney(p.refundDifference)}</dd>
      </div>
    </dl>
  );
}

/** The replacement orders of an original order (RD-V02): each links to its own order screen. */
export function ReplacementOrders({ items }: { items: S['ReplacementOrderSummary'][] }) {
  const { t } = useTranslation();
  if (items.length === 0) return null;
  return (
    <ul
      className="mini-links mini-replacements"
      aria-label={t('orders0171.replacement.list')}
      data-testid="seller-replacement-orders"
    >
      {items.map((r) => (
        <li key={r.orderId}>
          <Link to={`/orders/${r.orderId}`}>
            <span>{t('orders0171.replacement.link', { reference: r.orderReference })}</span>
            <span className="mini-chips">
              <StatusBadge tone="info">{t(`orders016.status.${r.status}`)}</StatusBadge>
              {r.paymentStatus ? (
                <StatusBadge tone={PAYMENT_TONE[r.paymentStatus]}>
                  {t(`orders016c.paymentStatus.${r.paymentStatus}`)}
                </StatusBadge>
              ) : null}
              {r.fulfillmentStatus && r.fulfillmentStatus !== 'NOT_STARTED' ? (
                <StatusBadge tone={FULFILLMENT_TONE[r.fulfillmentStatus]}>
                  {t(`orders016c.fulfillmentStatus.${r.fulfillmentStatus}`)}
                </StatusBadge>
              ) : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * PROPOSE_CORRECTION (RD-V07): reduce or remove a refund obligation. Nothing changes until a TeleCart
 * administrator approves; meanwhile the refund cannot be started or recorded as paid.
 */
export function RefundCorrectionForm({
  storeId,
  refund,
  cmd,
  onCancel,
}: {
  storeId: string;
  refund: Refund;
  cmd: OrderCommand;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const currency = refund.amount.currency as Currency;
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const checked = checkRefundCorrection(amount, refund.amount);
  const reasonBad = noteProblem(reason, true);

  const submit = () => {
    setSubmitted(true);
    if ('problem' in checked || reasonBad) return;
    void cmd.send(
      `correction:${refund.refundId}`,
      (body, key) =>
        aftersales.proposeRefundCorrection(
          storeId,
          refund.refundId,
          body as SentBody & S['RefundCorrectionCreate'],
          key,
        ),
      { proposedAmount: checked.amount, reason: reason.trim() },
      t('orders0171.correction.sent'),
    );
  };

  return (
    <ActionForm
      title={t('orders0171.correction.title')}
      intro={
        <>
          <p>{t('orders0171.correction.text', { amount: formatMoney(refund.amount) })}</p>
          <p>{t('orders0171.correction.approval')}</p>
        </>
      }
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders0171.correction.submit')}
      onSubmit={submit}
      onCancel={onCancel}
      testId="refund-correction-form"
    >
      <AmountField
        label={t('orders0171.correction.amount', { currency })}
        currency={currency}
        value={amount}
        onChange={setAmount}
        error={
          cmd.fields.proposedAmount ??
          (submitted && 'problem' in checked
            ? checked.problem === 'INVALID'
              ? t(`orders016c.amountInvalid_${currency}`)
              : t('orders0171.correction.notLower', { amount: formatMoney(refund.amount) })
            : undefined)
        }
      />
      <NoteField
        label={t('orders0171.correction.reason')}
        hint={t('orders0171.correction.reasonHint')}
        value={reason}
        onChange={setReason}
        required
        error={cmd.fields.reason ?? (submitted && reasonBad ? t('orders016c.note.required') : undefined)}
      />
    </ActionForm>
  );
}

/** A correction waiting for (or decided by) an administrator; completion is blocked while pending. */
export function CorrectionBanner({
  correction,
  scope,
}: {
  correction: CorrectionSummary;
  scope: 'order' | 'refund';
}) {
  const { t, i18n } = useTranslation();
  const pending = correction.status === 'PENDING';
  return (
    <Alert
      tone={pending ? 'warning' : 'info'}
      title={
        pending
          ? t('orders0171.correction.pendingTitle')
          : t(`orders0171.correction.status.${correction.status}`)
      }
    >
      <div data-testid={scope === 'order' ? 'pending-correction' : 'refund-pending-correction'}>
        <dl className="mini-order-facts">
          <div>
            <dt>{t(`orders0171.correction.kind.${correction.kind}`)}</dt>
            <dd>
              {formatMoney(correction.originalAmount)} → {formatMoney(correction.proposedAmount)}
            </dd>
          </div>
          <div>
            <dt>{t('orders0171.correction.reason')}</dt>
            <dd>{correction.reason}</dd>
          </div>
          <div>
            <dt>{t('orders0171.correction.requestedAt')}</dt>
            <dd>{formatDateTime(correction.requestedAt, i18n.language)}</dd>
          </div>
          {correction.decisionNote ? (
            <div>
              <dt>{t('orders0171.correction.decisionNote')}</dt>
              <dd>{correction.decisionNote}</dd>
            </div>
          ) : null}
        </dl>
        <StatusBadge tone={CORRECTION_TONE[correction.status]}>
          {t(`orders0171.correction.status.${correction.status}`)}
        </StatusBadge>
        {pending ? (
          <p>
            {t(scope === 'order' ? 'orders0171.correction.blocked' : 'orders0171.correction.refundBlocked')}
          </p>
        ) : null}
      </div>
    </Alert>
  );
}

/**
 * Finding A: what the missing-stock cancellation took out of stock. Units still reserved by other
 * orders could not be removed; this is never shown as a plain success.
 */
export function MissingStockResult({ order }: { order: SellerOrderRequest }) {
  const { t } = useTranslation();
  const name = useLineName(order);
  const feedback = missingStockFeedback(order);
  if (!feedback) return null;
  const list = (
    <ul className="mini-order-lines" aria-label={t('orders0171.missing.list')}>
      {feedback.rows.map((r) => (
        <li key={r.lineId}>
          <span>{name(r.lineId)}</span>
          <span>
            {t('orders0171.missing.row', {
              requested: r.requestedQuantity,
              applied: r.appliedQuantity,
              unapplied: r.unappliedQuantity,
            })}
            {r.unappliedQuantity > 0 && r.reason ? ` · ${t(`orders0171.missing.reason.${r.reason}`)}` : ''}
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <div data-testid="missing-stock-result">
      {feedback.unapplied > 0 ? (
        <Alert tone="warning" title={t('orders0171.missing.partialTitle', { count: feedback.unapplied })}>
          <p>{t('orders0171.missing.partialText')}</p>
          {list}
        </Alert>
      ) : (
        <>
          <p>{t('orders0171.missing.allApplied')}</p>
          {list}
        </>
      )}
    </div>
  );
}

/** RD-V06: the refund target counted weekends only because that year's holidays were not configured. */
export function CalendarNote({ refund }: { refund: Refund }) {
  const { t } = useTranslation();
  const year = unconfiguredCalendarYear(refund);
  if (!year || !(refund.status === 'REQUIRED' || refund.status === 'ACKNOWLEDGED')) return null;
  return (
    <p className="mini-muted" data-testid="refund-calendar-note">
      {t('orders0171.refund.calendarNote', { year })}
    </p>
  );
}
