import { useState } from 'react';
import { Alert, Button, Dialog, TextField } from '@telecart/ui';
import { formatDateTime, useTranslation } from '@telecart/i18n';
import type { DeliveryFailureRequest, SellerOrderRequest } from '@telecart/api-client';
import { ActionForm, AmountField, Choice, FormError, NoteField } from './commandForms';
import { noteProblem } from './commandLogic';
import { CashDifference, NoteDialog } from './PaymentForms';
import { parseAmount, type Currency } from './money';
import type { OrderCommand } from './useOrderCommand';

interface FormProps {
  order: SellerOrderRequest;
  cmd: OrderCommand;
  onCancel: () => void;
}

const CODE_PATTERN = /^\d{6}$/;
const OVERRIDE_MIN = 5;
type FailureReason = DeliveryFailureRequest['reasonCode'];
const FAILURE_REASONS: readonly FailureReason[] = ['FAILED_DELIVERY', 'CUSTOMER_REFUSED'];
const PAID = new Set(['VERIFIED', 'CASH_COLLECTED']);

/**
 * Record a pickup collection (FR-FUL-009, FR-FUL-011, FR-PAY-018; RD-T03). The seller types the
 * customer's 6-digit code (never shown to the seller), or, when the customer cannot show it, writes a
 * reason that is audited. For cash at pickup the cash received is recorded at the same time.
 */
export function CollectionForm({ order, cmd, onCancel }: FormProps) {
  const { t, i18n } = useTranslation();
  const lockedUntil = order.fulfillmentProgress?.pickupCodeLockedUntil;
  const [openedAt] = useState(() => Date.now());
  const locked = lockedUntil && Date.parse(lockedUntil) > openedAt ? lockedUntil : null;
  const [override, setOverride] = useState(Boolean(locked));
  const [code, setCode] = useState('');
  const [reason, setReason] = useState('');
  const payment = order.payment;
  const cashDue = payment?.method === 'CASH_ON_PICKUP' && payment.status === 'CASH_DUE';
  const currency = (payment?.amountDue.currency ?? 'USD') as Currency;
  const [cash, setCash] = useState(cashDue && payment ? payment.amountDue.amount : '');
  const [submitted, setSubmitted] = useState(false);
  const codeOk = CODE_PATTERN.test(code);
  const reasonBad = noteProblem(reason, true, OVERRIDE_MIN);
  const parsedCash = cashDue ? parseAmount(cash, currency) : null;

  const submit = () => {
    setSubmitted(true);
    if (override ? reasonBad : !codeOk) return;
    if (cashDue && parsedCash === null) return;
    void cmd.run(
      'fulfillment/collection',
      {
        ...(override ? { overrideReason: reason.trim() } : { pickupCode: code }),
        ...(cashDue && parsedCash !== null ? { cashAmountReceived: parsedCash } : {}),
      },
      t('orders016c.collection.done'),
    );
  };

  return (
    <ActionForm
      title={t('orders016c.collection.title')}
      intro={<p>{t('orders016c.collection.text')}</p>}
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders016c.collection.submit')}
      onSubmit={submit}
      onCancel={onCancel}
      testId="record-collection-form"
    >
      {locked ? (
        <Alert
          tone="warning"
          title={t('orders016c.fulfillment.locked', { time: formatDateTime(locked, i18n.language) })}
        />
      ) : null}
      {override ? (
        <NoteField
          label={t('orders016c.collection.reason')}
          hint={t('orders016c.collection.reasonHint')}
          value={reason}
          onChange={setReason}
          required
          error={
            cmd.fields.overrideReason ??
            (submitted && reasonBad ? t('orders016c.collection.reasonRequired') : undefined)
          }
        />
      ) : (
        <TextField
          label={t('orders016c.collection.code')}
          hint={t('orders016c.collection.codeHint')}
          error={
            cmd.fields.pickupCode ??
            (submitted && !codeOk ? t('orders016c.collection.codeInvalid') : undefined)
          }
          variant="code"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          maxLength={6}
          required
          data-testid="pickup-code-input"
          value={code}
          onChange={(e) => setCode(e.currentTarget.value.replace(/\D/g, '').slice(0, 6))}
        />
      )}
      {locked && override ? null : (
        <Button
          variant="ghost"
          size="sm"
          disabled={cmd.busy}
          aria-pressed={override}
          onClick={() => {
            setOverride((v) => !v);
            setSubmitted(false);
          }}
        >
          {t(override ? 'orders016c.collection.useCode' : 'orders016c.collection.noCode')}
        </Button>
      )}
      {cashDue && payment ? (
        <>
          <AmountField
            label={t('orders016c.collection.cash', { currency })}
            currency={currency}
            value={cash}
            onChange={setCash}
            error={
              cmd.fields.cashAmountReceived ??
              (submitted && parsedCash === null ? t(`orders016c.amountInvalid_${currency}`) : undefined)
            }
          />
          <CashDifference parsed={parsedCash} due={payment.amountDue} />
        </>
      ) : null}
    </ActionForm>
  );
}

export function DeliveryFailureForm({ cmd, onCancel }: FormProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<FailureReason | null>(null);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const noteBad = noteProblem(note, false);
  const submit = () => {
    setSubmitted(true);
    if (!reason || noteBad) return;
    void cmd.run(
      'fulfillment/delivery-failure',
      { reasonCode: reason, ...(note.trim() ? { note: note.trim() } : {}) },
      t('orders016c.failure.done'),
    );
  };
  return (
    <ActionForm
      title={t('orders016c.failure.title')}
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders016c.failure.submit')}
      onSubmit={submit}
      onCancel={onCancel}
    >
      <Choice
        legend={t('orders016c.failure.reason')}
        options={FAILURE_REASONS.map((r) => ({ value: r, label: t(`orders016c.failure.${r}`) }))}
        value={reason}
        onChange={setReason}
        error={submitted && !reason ? t('orders016c.failure.chooseReason') : undefined}
      />
      <NoteField
        value={note}
        onChange={setNote}
        error={cmd.fields.note ?? (submitted && noteBad ? t('orders016c.note.required') : undefined)}
      />
    </ActionForm>
  );
}

export function RedeliveryForm({ cmd, onCancel }: FormProps) {
  const { t } = useTranslation();
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const noteBad = noteProblem(note, true);
  const submit = () => {
    setSubmitted(true);
    if (noteBad) return;
    void cmd.run(
      'fulfillment/redelivery-attempts',
      { customerAgreementNote: note.trim() },
      t('orders016c.redelivery.done'),
    );
  };
  return (
    <ActionForm
      title={t('orders016c.redelivery.title')}
      intro={<p>{t('orders016c.redelivery.text')}</p>}
      busy={cmd.busy}
      error={cmd.error}
      submitLabel={t('orders016c.redelivery.submit')}
      onSubmit={submit}
      onCancel={onCancel}
    >
      <NoteField
        label={t('orders016c.redelivery.note')}
        value={note}
        onChange={setNote}
        required
        error={
          cmd.fields.customerAgreementNote ??
          (submitted && noteBad ? t('orders016c.redelivery.noteRequired') : undefined)
        }
      />
    </ActionForm>
  );
}

/** Dispatch deducts stock now (FR-FUL-006): the seller confirms first. */
export function DispatchDialog({ cmd, onCancel }: FormProps) {
  const { t } = useTranslation();
  return (
    <Dialog
      title={t('orders016c.dispatch.title')}
      description={t('orders016c.dispatch.text')}
      closeLabel={t('orders016c.actions.keep')}
      onClose={() => !cmd.busy && onCancel()}
      footer={
        <>
          <Button variant="secondary" disabled={cmd.busy} onClick={onCancel}>
            {t('orders016c.actions.keep')}
          </Button>
          <Button
            loading={cmd.busy}
            data-testid="dispatch-confirm"
            onClick={() => void cmd.run('fulfillment/dispatch', {}, t('orders016c.dispatch.done'))}
          >
            {t('orders016c.dispatch.submit')}
          </Button>
        </>
      }
    >
      <FormError error={cmd.error} />
    </Dialog>
  );
}

export function UncollectedDialog({ cmd, onCancel }: FormProps) {
  const { t } = useTranslation();
  return (
    <NoteDialog
      title={t('orders016c.uncollected.title')}
      text={t('orders016c.uncollected.text')}
      noteLabel={t('orders016c.uncollected.noteLabel')}
      submitLabel={t('orders016c.uncollected.submit')}
      cmd={cmd}
      onCancel={onCancel}
      onSubmit={(note) =>
        void cmd.run('fulfillment/uncollected-cancellation', { note }, t('orders016c.uncollected.done'))
      }
    />
  );
}

export function ReturnedDialog({ order, cmd, onCancel }: FormProps) {
  const { t } = useTranslation();
  const paid = order.payment ? PAID.has(order.payment.status) : false;
  return (
    <NoteDialog
      title={t('orders016c.returned.title')}
      text={`${t('orders016c.returned.text')}${paid ? ` ${t('orders016c.returned.paidText')}` : ''}`}
      submitLabel={t('orders016c.returned.submit')}
      cmd={cmd}
      onCancel={onCancel}
      onSubmit={(note) =>
        void cmd.run('fulfillment/return-to-seller', { note }, t('orders016c.returned.done'))
      }
    />
  );
}
