import { useState } from 'react';
import { Alert, TextField } from '@telecart/ui';
import { formatMoney, useTranslation } from '@telecart/i18n';
import type { SellerOrderRequest } from '@telecart/api-client';
import { useLineName } from './useLineName';
import { ActionForm, AmountField, Choice, NoteField } from './commandForms';
import { noteProblem } from './commandLogic';
import { parseAmount, sameAmount, type Currency } from './money';
import type { OrderCommand } from './useOrderCommand';
import {
  aftersales,
  type CashAdjustmentKind,
  type Refund,
  type RefundMethod,
  type ReturnRequest,
} from './aftersalesApi';
import { REFERENCE_MAX, cambodiaToday, parseQuantity } from './aftersalesLogic';
import { cashCorrectionNeedsApproval, missingStockFeedback } from './exchangeLogic';

interface Base {
  storeId: string;
  order: SellerOrderRequest;
  cmd: OrderCommand;
  onCancel: () => void;
}

function QuantityField({
  label,
  hint,
  value,
  onChange,
  error,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <TextField
      label={label}
      hint={hint}
      error={error}
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      required
      value={value}
      onChange={(e) => onChange(e.currentTarget.value.replace(/\D/g, '').slice(0, 6))}
    />
  );
}

/**
 * Cancel because the stock is missing (FR-INV-023). The missing units are taken out of stock after the
 * reservation is released; a refund is owed when the payment was verified.
 */
export function MissingStockForm({ storeId, order, cmd, onCancel }: Base) {
  const { t } = useTranslation();
  const name = useLineName(order);
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(order.lines.map((l) => [l.lineId, '0'])),
  );
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const parsed = order.lines.map((l) => ({ line: l, n: parseQuantity(values[l.lineId] ?? '', l.quantity) }));
  const invalid = parsed.some((p) => p.n === null);
  const none = !invalid && parsed.every((p) => p.n === 0);
  const noteBad = noteProblem(note, true);

  const submit = () => {
    setSubmitted(true);
    if (invalid || none || noteBad) return;
    const lines = parsed
      .filter((p) => (p.n ?? 0) > 0)
      .map((p) => ({ lineId: p.line.lineId, missingQuantity: p.n ?? 0 }));
    void cmd.send(
      'missing-stock',
      (body, key) =>
        aftersales.missingStock(storeId, order.orderId, { ...body, lines, note: note.trim() }, key),
      {},
      (updated) =>
        (missingStockFeedback(updated)?.unapplied ?? 0) > 0
          ? t('orders0171.missing.donePartial')
          : t('orders017.missing.done'),
    );
  };

  return (
    <ActionForm
      title={t('orders017.missing.title')}
      intro={
        <>
          <p>{t('orders017.missing.text')}</p>
          <p>{t('orders017.missing.refund')}</p>
        </>
      }
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders017.missing.submit')}
      submitVariant="danger"
      onSubmit={submit}
      onCancel={onCancel}
      testId="missing-stock-form"
    >
      {parsed.map(({ line, n }) => (
        <QuantityField
          key={line.lineId}
          label={t('orders017.missing.line', { name: name(line.lineId) })}
          hint={t('orders017.missing.lineHint', { count: line.quantity })}
          value={values[line.lineId] ?? ''}
          onChange={(v) => setValues((s) => ({ ...s, [line.lineId]: v }))}
          error={submitted && n === null ? t('orders017.quantityRange', { max: line.quantity }) : undefined}
        />
      ))}
      {submitted && none ? (
        <p className="tc-field__error" role="alert">
          {t('orders017.missing.none')}
        </p>
      ) : null}
      <NoteField
        value={note}
        onChange={setNote}
        required
        error={cmd.fields.note ?? (submitted && noteBad ? t('orders016c.note.required') : undefined)}
      />
    </ActionForm>
  );
}

export interface InspectionLine {
  lineId: string;
  name: string;
  /** Units to sort: received units of a return, or the whole line of undelivered goods. */
  total: number;
}

/**
 * Sort goods that came back (FR-INV-021, FR-INV-024): for every line, sellable plus not sellable equals
 * the units to sort. Only sellable units go back to stock; not sellable units are recorded only.
 */
export function InspectionForm({
  title,
  intro,
  lines,
  cmd,
  onCancel,
  onSubmit,
  testId,
}: {
  title: string;
  intro: string;
  lines: InspectionLine[];
  cmd: OrderCommand;
  onCancel: () => void;
  onSubmit: (items: { lineId: string; sellableQuantity: number; notSellableQuantity: number }[]) => void;
  testId: string;
}) {
  const { t } = useTranslation();
  const [sellable, setSellable] = useState<Record<string, string>>(
    Object.fromEntries(lines.map((l) => [l.lineId, String(l.total)])),
  );
  const [notSellable, setNotSellable] = useState<Record<string, string>>(
    Object.fromEntries(lines.map((l) => [l.lineId, '0'])),
  );
  const [submitted, setSubmitted] = useState(false);
  const rows = lines.map((l) => {
    const s = parseQuantity(sellable[l.lineId] ?? '', l.total);
    const n = parseQuantity(notSellable[l.lineId] ?? '', l.total);
    return { line: l, s, n, ok: s !== null && n !== null && s + n === l.total };
  });

  const submit = () => {
    setSubmitted(true);
    if (rows.some((r) => !r.ok)) return;
    onSubmit(
      rows.map((r) => ({
        lineId: r.line.lineId,
        sellableQuantity: r.s ?? 0,
        notSellableQuantity: r.n ?? 0,
      })),
    );
  };

  return (
    <ActionForm
      title={title}
      intro={
        <>
          <p>{intro}</p>
          <p>{t('orders017.inspection.stockRule')}</p>
        </>
      }
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders017.inspection.submit')}
      onSubmit={submit}
      onCancel={onCancel}
      testId={testId}
    >
      {rows.map(({ line, ok }) => (
        <fieldset key={line.lineId} className="mini-choice">
          <legend className="tc-field__label">
            {t('orders017.inspection.line', { name: line.name, count: line.total })}
          </legend>
          <QuantityField
            label={t('orders017.inspection.sellable')}
            value={sellable[line.lineId] ?? ''}
            onChange={(v) => setSellable((s) => ({ ...s, [line.lineId]: v }))}
          />
          <QuantityField
            label={t('orders017.inspection.notSellable')}
            value={notSellable[line.lineId] ?? ''}
            onChange={(v) => setNotSellable((s) => ({ ...s, [line.lineId]: v }))}
            error={submitted && !ok ? t('orders017.inspection.sum', { count: line.total }) : undefined}
          />
        </fieldset>
      ))}
    </ActionForm>
  );
}

/** Record the goods the customer sent back (SM-09 Approved → Goods received). */
export function ReceiptForm({ storeId, order, cmd, onCancel, request }: Base & { request: ReturnRequest }) {
  const { t } = useTranslation();
  const name = useLineName(order);
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(request.items.map((i) => [i.lineId, String(i.quantity)])),
  );
  const [submitted, setSubmitted] = useState(false);
  const rows = request.items.map((i) => ({ item: i, n: parseQuantity(values[i.lineId] ?? '', i.quantity) }));

  const submit = () => {
    setSubmitted(true);
    if (rows.some((r) => r.n === null)) return;
    const items = rows.map((r) => ({ lineId: r.item.lineId, receivedQuantity: r.n ?? 0 }));
    void cmd.send(
      `receipt:${request.returnId}`,
      (body, key) => aftersales.recordReceipt(storeId, request.returnId, { ...body, items }, key),
      {},
      t('orders017.receipt.done'),
    );
  };

  return (
    <ActionForm
      title={t('orders017.receipt.title')}
      intro={<p>{t('orders017.receipt.text')}</p>}
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders017.receipt.submit')}
      onSubmit={submit}
      onCancel={onCancel}
      testId="return-receipt-form"
    >
      {rows.map(({ item, n }) => (
        <QuantityField
          key={item.lineId}
          label={t('orders017.receipt.line', { name: name(item.lineId, item) })}
          hint={t('orders017.receipt.lineHint', { count: item.quantity })}
          value={values[item.lineId] ?? ''}
          onChange={(v) => setValues((s) => ({ ...s, [item.lineId]: v }))}
          error={submitted && n === null ? t('orders017.quantityRange', { max: item.quantity }) : undefined}
        />
      ))}
    </ActionForm>
  );
}

const METHODS: readonly RefundMethod[] = ['BANK_TRANSFER', 'KHQR', 'CASH', 'OTHER'];

/**
 * Record that the seller paid the refund (SM-10 Initiated → Completed). The amount must equal the
 * obligation exactly; the record is the seller's own statement, not a bank confirmation.
 */
export function RefundCompletionForm({
  storeId,
  cmd,
  onCancel,
  refund,
}: Omit<Base, 'order'> & { refund: Refund }) {
  const { t } = useTranslation();
  const currency = refund.amount.currency as Currency;
  const [amount, setAmount] = useState(refund.amount.amount);
  const [method, setMethod] = useState<RefundMethod | null>(null);
  const [today] = useState(() => cambodiaToday());
  const [refundedOn, setRefundedOn] = useState(today);
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const parsed = parseAmount(amount, currency);
  const differs = parsed !== null && !sameAmount(parsed, refund.amount.amount, currency);
  const dateBad = !/^\d{4}-\d{2}-\d{2}$/.test(refundedOn) || refundedOn > today;
  const referenceBad = reference.trim().length > REFERENCE_MAX;
  const noteBad = noteProblem(note, false);

  const submit = () => {
    setSubmitted(true);
    if (parsed === null || differs || !method || dateBad || referenceBad || noteBad) return;
    void cmd.send(
      `complete:${refund.refundId}`,
      (body, key) =>
        aftersales.completeRefund(
          storeId,
          refund.refundId,
          {
            ...body,
            amount: parsed,
            method,
            refundedOn,
            ...(reference.trim() ? { reference: reference.trim() } : {}),
            ...(note.trim() ? { note: note.trim() } : {}),
          },
          key,
        ),
      {},
      t('orders017.refund.completeDone'),
    );
  };

  return (
    <ActionForm
      title={t('orders017.refund.completeTitle')}
      intro={
        <>
          <p>{t('orders017.refund.completeText', { amount: formatMoney(refund.amount) })}</p>
          <p>{t('orders017.refund.noMoney')}</p>
        </>
      }
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders017.refund.completeSubmit')}
      onSubmit={submit}
      onCancel={onCancel}
      testId="refund-completion-form"
    >
      <AmountField
        label={t('orders017.refund.amount', { currency })}
        currency={currency}
        value={amount}
        onChange={setAmount}
        error={
          cmd.fields.amount ??
          (submitted && parsed === null
            ? t(`orders016c.amountInvalid_${currency}`)
            : submitted && differs
              ? t('orders017.refund.amountMustEqual', { amount: formatMoney(refund.amount) })
              : undefined)
        }
      />
      <Choice
        legend={t('orders017.refund.method')}
        options={METHODS.map((m) => ({ value: m, label: t(`orders017.refund.methodName.${m}`) }))}
        value={method}
        onChange={setMethod}
        error={submitted && !method ? t('orders017.refund.chooseMethod') : undefined}
      />
      <TextField
        label={t('orders017.refund.refundedOn')}
        hint={t('orders017.refund.refundedOnHint')}
        type="date"
        max={today}
        required
        value={refundedOn}
        onChange={(e) => setRefundedOn(e.currentTarget.value)}
        error={
          cmd.fields.refundedOn ?? (submitted && dateBad ? t('orders017.refund.dateInvalid') : undefined)
        }
      />
      <TextField
        label={t('orders017.refund.reference')}
        optionalLabel={t('orders016c.actions.optional')}
        hint={t('orders017.refund.referenceHint')}
        maxLength={REFERENCE_MAX}
        autoComplete="off"
        value={reference}
        onChange={(e) => setReference(e.currentTarget.value)}
        error={
          cmd.fields.reference ??
          (submitted && referenceBad ? t('orders017.refund.referenceHint') : undefined)
        }
      />
      <NoteField
        value={note}
        onChange={setNote}
        error={submitted && noteBad ? t('orders016c.note.required') : undefined}
      />
    </ActionForm>
  );
}

const CASH_KINDS: readonly CashAdjustmentKind[] = [
  'ADDITIONAL_COLLECTED',
  'EXCESS_RETURNED',
  'EXCESS_OWED',
  'CORRECTION',
  'CUSTOMER_REFUSED',
];

/**
 * Resolve a difference between the cash received and the order total (OI-095, RD-U02). There is no
 * waiver: the seller records what happened, and an unresolved refusal goes to TeleCart.
 */
export function CashAdjustmentForm({ storeId, order, cmd, onCancel }: Base) {
  const { t } = useTranslation();
  const payment = order.payment;
  const currency = (payment?.amountDue.currency ?? 'USD') as Currency;
  const shortfall = payment?.cashOutstanding;
  const excess = payment?.cashExcess;
  const kinds = CASH_KINDS.filter((k) => {
    if (k === 'ADDITIONAL_COLLECTED') return Boolean(shortfall);
    if (k === 'EXCESS_RETURNED' || k === 'EXCESS_OWED') return Boolean(excess);
    if (k === 'CUSTOMER_REFUSED') return Boolean(shortfall || excess);
    return true;
  });
  const [kind, setKind] = useState<CashAdjustmentKind | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const needsAmount = kind === 'ADDITIONAL_COLLECTED' || kind === 'EXCESS_RETURNED' || kind === 'CORRECTION';
  const needsNote = kind === 'CORRECTION' || kind === 'CUSTOMER_REFUSED';
  const parsed = needsAmount ? parseAmount(amount, currency) : null;
  const noteBad = noteProblem(note, needsNote);

  const submit = () => {
    setSubmitted(true);
    if (!kind || (needsAmount && parsed === null) || noteBad) return;
    void cmd.send(
      'cash-adjustment',
      (body, key) =>
        aftersales.cashAdjustment(
          storeId,
          order.orderId,
          {
            ...body,
            kind,
            ...(needsAmount && parsed !== null ? { amount: parsed } : {}),
            ...(note.trim() ? { note: note.trim() } : {}),
          },
          key,
        ),
      {},
      (updated) =>
        updated.pendingCorrection?.status === 'PENDING'
          ? t('orders0171.cash.pendingDone')
          : t('orders017.cash.done'),
    );
  };

  return (
    <ActionForm
      title={t('orders017.cash.title')}
      intro={
        <>
          {shortfall ? <p>{t('orders017.cash.shortfall', { amount: formatMoney(shortfall) })}</p> : null}
          {excess ? <p>{t('orders017.cash.excess', { amount: formatMoney(excess) })}</p> : null}
          <p>{t('orders017.cash.noWaiver')}</p>
        </>
      }
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders017.cash.submit')}
      onSubmit={submit}
      onCancel={onCancel}
      testId="cash-adjustment-form"
    >
      <Choice
        legend={t('orders017.cash.kind')}
        options={kinds.map((k) => ({ value: k, label: t(`orders017.cash.kindName.${k}`) }))}
        value={kind}
        onChange={(k) => {
          setKind(k);
          setSubmitted(false);
        }}
        error={submitted && !kind ? t('orders017.cash.chooseKind') : undefined}
      />
      {kind ? <p className="mini-muted">{t(`orders017.cash.kindHelp.${kind}`)}</p> : null}
      {kind === 'CORRECTION' ? (
        <Alert
          tone={cashCorrectionNeedsApproval(order, parsed) ? 'warning' : 'info'}
          title={
            cashCorrectionNeedsApproval(order, parsed)
              ? t('orders0171.cash.approvalTitle')
              : t('orders0171.cash.directTitle')
          }
        >
          <p data-testid="cash-correction-approval">{t('orders0171.cash.approvalRule')}</p>
        </Alert>
      ) : null}
      {kind === 'EXCESS_OWED' && excess ? (
        <Alert tone="warning" title={t('orders017.cash.owedTitle', { amount: formatMoney(excess) })} />
      ) : null}
      {needsAmount ? (
        <AmountField
          label={t(kind === 'CORRECTION' ? 'orders017.cash.correctedTotal' : 'orders017.cash.amount', {
            currency,
          })}
          currency={currency}
          value={amount}
          onChange={setAmount}
          error={
            cmd.fields.amount ??
            (submitted && parsed === null ? t(`orders016c.amountInvalid_${currency}`) : undefined)
          }
        />
      ) : null}
      {kind ? (
        <NoteField
          value={note}
          onChange={setNote}
          required={needsNote}
          error={cmd.fields.note ?? (submitted && noteBad ? t('orders016c.note.required') : undefined)}
        />
      ) : null}
    </ActionForm>
  );
}
