import { useId, useState } from 'react';
import { Alert, Button, Checkbox, Dialog, Select, TextField } from '@telecart/ui';
import { formatMoney, useTranslation } from '@telecart/i18n';
import type { PaymentEvidenceRejectionRequest, SellerOrderRequest } from '@telecart/api-client';
import { ActionForm, AmountField, Choice, FormError, NoteField } from './commandForms';
import { noteProblem } from './commandLogic';
import { parseAmount, sameAmount, type Currency } from './money';
import type { OrderCommand } from './useOrderCommand';

const REFERENCE_MAX = 64;
type RejectReason = PaymentEvidenceRejectionRequest['reasonCode'];
const REJECT_REASONS: readonly RejectReason[] = [
  'NOT_RECEIVED',
  'INCORRECT_RECIPIENT',
  'DUPLICATE_REFERENCE',
];
const CURRENCIES: readonly Currency[] = ['USD', 'KHR'];

interface FormProps {
  order: SellerOrderRequest;
  cmd: OrderCommand;
  onCancel: () => void;
}

function due(order: SellerOrderRequest) {
  const amount = order.payment?.amountDue ?? order.total ?? order.merchandiseTotal;
  return { amount, currency: amount.currency as Currency };
}

const CHECKS = ['fundsInOwnAccount', 'amountMatches', 'currencyMatches', 'recipientMatches'] as const;
type Check = (typeof CHECKS)[number];

/**
 * Manual payment verification (FR-PAY-011, FR-PAY-013, FR-PAY-014; RD-T02). The seller checks their
 * own account; TeleCart never verifies a payment automatically. Every checklist item is required. A
 * reference already used in this store needs an explicit, audited acknowledgement.
 */
export function VerifyPaymentForm({
  order,
  cmd,
  onCancel,
  onMismatch,
}: FormProps & { onMismatch?: () => void }) {
  const { t } = useTranslation();
  const { amount: amountDue, currency } = due(order);
  const reported = order.payment?.reportedReference ?? '';
  const [amount, setAmount] = useState('');
  const [checks, setChecks] = useState<Record<Check, boolean>>({
    fundsInOwnAccount: false,
    amountMatches: false,
    currencyMatches: false,
    recipientMatches: false,
  });
  const [reference, setReference] = useState(reported);
  const [note, setNote] = useState('');
  const [ack, setAck] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const duplicates = order.duplicateReferenceOrders ?? [];
  // Once the server said the reference was already used, the acknowledgement stays asked for.
  const [conflict, setConflict] = useState(false);
  if (cmd.code === 'DUPLICATE_PAYMENT_REFERENCE' && !conflict) setConflict(true);
  const needsAck =
    conflict || (duplicates.length > 0 && reference.trim() !== '' && reference.trim() === reported.trim());
  const parsed = parseAmount(amount, currency);
  const allChecked = CHECKS.every((c) => checks[c]);
  const referenceTooLong = reference.trim().length > REFERENCE_MAX;
  const noteBad = noteProblem(note, false);
  const amountError =
    cmd.fields.amountReceived ??
    (submitted && parsed === null ? t(`orders016c.amountInvalid_${currency}`) : undefined);

  const submit = () => {
    setSubmitted(true);
    if (parsed === null || !allChecked || referenceTooLong || noteBad || (needsAck && !ack)) return;
    void cmd.run(
      'payment/verification',
      {
        amountReceived: parsed,
        checklist: checks,
        ...(reference.trim() ? { transactionReference: reference.trim() } : {}),
        ...(needsAck && ack ? { acknowledgeDuplicateReference: true } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      },
      t('orders016c.verify.done'),
    );
  };

  return (
    <ActionForm
      title={t('orders016c.verify.title')}
      intro={<p>{t('orders016c.verify.intro')}</p>}
      busy={cmd.busy}
      error={cmd.error}
      errorExtra={
        cmd.code === 'PAYMENT_AMOUNT_MISMATCH' && onMismatch ? (
          <Button variant="secondary" size="sm" onClick={onMismatch}>
            {t('orders016c.actions.mismatch')}
          </Button>
        ) : null
      }
      submitLabel={t('orders016c.verify.submit')}
      onSubmit={submit}
      onCancel={onCancel}
      testId="verify-payment-form"
    >
      <p>
        <strong>{t('orders016c.verify.amountDue', { amount: formatMoney(amountDue) })}</strong>
      </p>
      <AmountField
        label={t('orders016c.verify.amount', { currency })}
        currency={currency}
        value={amount}
        onChange={setAmount}
        error={amountError}
      />
      {parsed !== null && !sameAmount(parsed, amountDue.amount, currency) ? (
        <p className="mini-warning" role="status">
          {t('orders016c.verify.amountDiffers', { amount: formatMoney(amountDue) })}
        </p>
      ) : null}
      <fieldset className="mini-choice">
        <legend className="tc-field__label">{t('orders016c.verify.checklist')}</legend>
        {CHECKS.map((c) => (
          <Checkbox
            key={c}
            label={t(`orders016c.verify.${c}`, { currency })}
            checked={checks[c]}
            onChange={(e) => {
              const checked = e.currentTarget.checked;
              setChecks((prev) => ({ ...prev, [c]: checked }));
            }}
          />
        ))}
        {submitted && !allChecked ? (
          <p className="tc-field__error" role="alert">
            {t('orders016c.verify.checklistRequired')}
          </p>
        ) : null}
      </fieldset>
      <TextField
        label={t('orders016c.verify.reference')}
        optionalLabel={t('orders016c.actions.optional')}
        hint={t('orders016c.verify.referenceHint')}
        error={cmd.fields.transactionReference}
        maxLength={REFERENCE_MAX}
        autoComplete="off"
        value={reference}
        onChange={(e) => setReference(e.currentTarget.value)}
      />
      {needsAck ? (
        <Alert tone="warning" title={t('orders016c.verify.duplicateTitle')}>
          <p>
            {duplicates.length > 0
              ? t('orders016c.verify.duplicateText', { orders: duplicates.join(', ') })
              : t('orders016c.verify.duplicateConflict')}
          </p>
          <Checkbox
            label={t('orders016c.verify.duplicateAck')}
            checked={ack}
            onChange={(e) => setAck(e.currentTarget.checked)}
          />
          {submitted && !ack ? (
            <p className="tc-field__error" role="alert">
              {t('orders016c.verify.duplicateRequired')}
            </p>
          ) : null}
        </Alert>
      ) : null}
      <NoteField
        value={note}
        onChange={setNote}
        error={cmd.fields.note ?? (submitted && noteBad ? t('orders016c.note.required') : undefined)}
      />
    </ActionForm>
  );
}

/** Payment not received / wrong account / reference already used (FR-PAY-012). */
export function RejectPaymentForm({ cmd, onCancel }: FormProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<RejectReason | null>(null);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const noteBad = noteProblem(note, false);
  const submit = () => {
    setSubmitted(true);
    if (!reason || noteBad) return;
    void cmd.run(
      'payment/evidence-rejection',
      { reasonCode: reason, ...(note.trim() ? { note: note.trim() } : {}) },
      t('orders016c.reject.done'),
    );
  };
  return (
    <ActionForm
      title={t('orders016c.reject.title')}
      intro={<p>{t('orders016c.reject.text')}</p>}
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders016c.reject.submit')}
      onSubmit={submit}
      onCancel={onCancel}
    >
      <Choice
        legend={t('orders016c.reject.reason')}
        options={REJECT_REASONS.map((r) => ({ value: r, label: t(`orders016c.payment.reason.${r}`) }))}
        value={reason}
        onChange={setReason}
        error={submitted && !reason ? t('orders016c.reject.chooseReason') : undefined}
      />
      <NoteField
        value={note}
        onChange={setNote}
        error={cmd.fields.note ?? (submitted && noteBad ? t('orders016c.note.required') : undefined)}
      />
    </ActionForm>
  );
}

function CurrencySelect({
  value,
  onChange,
  label,
}: {
  value: Currency;
  onChange: (c: Currency) => void;
  label: string;
}) {
  return (
    <Select
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as Currency)}
      options={CURRENCIES.map((c) => ({ value: c, label: c }))}
    />
  );
}

/** Money arrived but the amount or currency differs (RD-F01); completion is blocked until resolved. */
export function MismatchForm({ order, cmd, onCancel }: FormProps) {
  const { t } = useTranslation();
  const { currency: orderCurrency } = due(order);
  const [kind, setKind] = useState<'AMOUNT' | 'CURRENCY' | null>(null);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(orderCurrency);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const parsed = parseAmount(amount, currency);
  const noteBad = noteProblem(note, true);
  const submit = () => {
    setSubmitted(true);
    if (!kind || parsed === null || noteBad) return;
    void cmd.run(
      'payment/mismatch',
      { kind, amountReceived: parsed, currencyReceived: currency, note: note.trim() },
      t('orders016c.mismatch.done'),
    );
  };
  return (
    <ActionForm
      title={t('orders016c.mismatch.title')}
      intro={<p>{t('orders016c.mismatch.text')}</p>}
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders016c.mismatch.submit')}
      onSubmit={submit}
      onCancel={onCancel}
    >
      <Choice
        legend={t('orders016c.mismatch.kind')}
        options={(['AMOUNT', 'CURRENCY'] as const).map((k) => ({
          value: k,
          label: t(`orders016c.payment.kind.${k}`),
        }))}
        value={kind}
        onChange={(k) => {
          setKind(k);
          if (k === 'CURRENCY' && currency === orderCurrency)
            setCurrency(orderCurrency === 'USD' ? 'KHR' : 'USD');
        }}
        error={submitted && !kind ? t('orders016b.reject.chooseReason') : undefined}
      />
      <CurrencySelect label={t('orders016c.mismatch.currency')} value={currency} onChange={setCurrency} />
      <AmountField
        label={`${t('orders016c.mismatch.amount')} (${currency})`}
        currency={currency}
        value={amount}
        onChange={setAmount}
        error={
          cmd.fields.amountReceived ??
          (submitted && parsed === null ? t(`orders016c.amountInvalid_${currency}`) : undefined)
        }
      />
      <NoteField
        value={note}
        onChange={setNote}
        required
        error={cmd.fields.note ?? (submitted && noteBad ? t('orders016c.mismatch.noteRequired') : undefined)}
      />
    </ActionForm>
  );
}

/** Money that arrived after the order expired: the order stays expired and a refund is owed (RD-F02). */
export function LatePaymentForm({ order, cmd, onCancel }: FormProps) {
  const { t } = useTranslation();
  const { currency: orderCurrency } = due(order);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(orderCurrency);
  const [reference, setReference] = useState(order.payment?.reportedReference ?? '');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const parsed = parseAmount(amount, currency);
  const noteBad = noteProblem(note, true);
  const submit = () => {
    setSubmitted(true);
    if (parsed === null || noteBad || reference.trim().length > REFERENCE_MAX) return;
    void cmd.run(
      'payment/late-payment',
      {
        amountReceived: parsed,
        currencyReceived: currency,
        ...(reference.trim() ? { transactionReference: reference.trim() } : {}),
        note: note.trim(),
      },
      t('orders016c.late.done'),
    );
  };
  return (
    <ActionForm
      title={t('orders016c.late.title')}
      intro={<p>{t('orders016c.late.text')}</p>}
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders016c.late.submit')}
      onSubmit={submit}
      onCancel={onCancel}
    >
      <CurrencySelect label={t('orders016c.late.currency')} value={currency} onChange={setCurrency} />
      <AmountField
        label={`${t('orders016c.late.amount')} (${currency})`}
        currency={currency}
        value={amount}
        onChange={setAmount}
        error={
          cmd.fields.amountReceived ??
          (submitted && parsed === null ? t(`orders016c.amountInvalid_${currency}`) : undefined)
        }
      />
      <TextField
        label={t('orders016c.late.reference')}
        optionalLabel={t('orders016c.actions.optional')}
        hint={t('orders016c.verify.referenceHint')}
        maxLength={REFERENCE_MAX}
        autoComplete="off"
        value={reference}
        onChange={(e) => setReference(e.currentTarget.value)}
      />
      <NoteField
        value={note}
        onChange={setNote}
        required
        error={cmd.fields.note ?? (submitted && noteBad ? t('orders016c.late.noteRequired') : undefined)}
      />
    </ActionForm>
  );
}

/** Cash received (FR-PAY-018). A different amount is recorded and blocks completion. */
export function CashForm({ order, cmd, onCancel }: FormProps) {
  const { t } = useTranslation();
  const { amount: amountDue, currency } = due(order);
  const [amount, setAmount] = useState(amountDue.amount);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const parsed = parseAmount(amount, currency);
  const noteBad = noteProblem(note, false);
  const submit = () => {
    setSubmitted(true);
    if (parsed === null || noteBad) return;
    void cmd.run(
      'payment/cash-collection',
      { amountReceived: parsed, ...(note.trim() ? { note: note.trim() } : {}) },
      t('orders016c.cash.done'),
    );
  };
  return (
    <ActionForm
      title={t('orders016c.cash.title')}
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders016c.cash.submit')}
      onSubmit={submit}
      onCancel={onCancel}
      testId="record-cash-form"
    >
      <p>
        <strong>{t('orders016c.cash.amountDue', { amount: formatMoney(amountDue) })}</strong>
      </p>
      <AmountField
        label={t('orders016c.cash.amount', { currency })}
        currency={currency}
        value={amount}
        onChange={setAmount}
        error={
          cmd.fields.amountReceived ??
          (submitted && parsed === null ? t(`orders016c.amountInvalid_${currency}`) : undefined)
        }
      />
      <CashDifference parsed={parsed} due={amountDue} />
      <NoteField
        value={note}
        onChange={setNote}
        error={cmd.fields.note ?? (submitted && noteBad ? t('orders016c.note.required') : undefined)}
      />
    </ActionForm>
  );
}

/** Warns when the cash entered differs from the amount due. */
export function CashDifference({
  parsed,
  due: amountDue,
}: {
  parsed: string | null;
  due: { amount: string; currency: string };
}) {
  const { t } = useTranslation();
  if (parsed === null || sameAmount(parsed, amountDue.amount, amountDue.currency as Currency)) return null;
  return (
    <p className="mini-warning" role="status">
      {t('orders016c.cash.differs', {
        amount: formatMoney(amountDue as { amount: string; currency: Currency }),
      })}
    </p>
  );
}

/** Confirm dialog with a required note (cancel for mismatch, not collected, returned). */
export function NoteDialog({
  title,
  text,
  submitLabel,
  noteLabel,
  cmd,
  onCancel,
  onSubmit,
  testId,
}: {
  title: string;
  text: string;
  submitLabel: string;
  noteLabel?: string;
  cmd: OrderCommand;
  onCancel: () => void;
  onSubmit: (note: string) => void;
  testId?: string;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const noteBad = noteProblem(note, true);
  return (
    <Dialog
      title={title}
      description={text}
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
            data-testid={testId}
            onClick={() => {
              setSubmitted(true);
              if (noteBad || cmd.busy) return;
              onSubmit(note.trim());
            }}
          >
            {submitLabel}
          </Button>
        </>
      }
    >
      <div className="mini-form" id={id}>
        <FormError error={cmd.error} />
        <NoteField
          label={noteLabel}
          value={note}
          onChange={setNote}
          required
          error={cmd.fields.note ?? (submitted && noteBad ? t('orders016c.note.required') : undefined)}
        />
      </div>
    </Dialog>
  );
}

export function CancelMismatchDialog({ cmd, onCancel }: FormProps) {
  const { t } = useTranslation();
  return (
    <NoteDialog
      title={t('orders016c.cancelMismatch.title')}
      text={t('orders016c.cancelMismatch.text')}
      submitLabel={t('orders016c.cancelMismatch.submit')}
      cmd={cmd}
      onCancel={onCancel}
      onSubmit={(note) =>
        void cmd.run('payment/mismatch-cancellation', { note }, t('orders016c.cancelMismatch.done'))
      }
    />
  );
}
