import { useId, useRef, useState, type FormEvent } from 'react';
import { Ban, CheckCircle2, Truck } from 'lucide-react';
import { Alert, Button, Dialog, TextArea, TextField } from '@telecart/ui';
import { formatMoney, useTranslation } from '@telecart/i18n';
import { ApiError, type OrderRejectionReason, type SellerOrderRequest } from '@telecart/api-client';
import { hapticNotify } from '@telecart/telegram';
import { api } from '../api';
import { useSellerSession } from '../sessionContext';
import { errorMessage, fieldErrors } from '../lib';
import { MAX_QUOTE_VERSION, addAmounts, parseFee, type Currency } from './money';

type Action = 'confirm' | 'quote' | 'reject';

/** Answers that mean the order is no longer what the seller saw: explain and show the current order. */
const RELOAD_CODES = new Set([
  'ORDER_CHANGED',
  'INVALID_STATE_TRANSITION',
  'QUOTE_EXPIRED',
  'QUOTE_REVISION_LIMIT',
  'CONFIRMATION_DEADLINE_PASSED',
  'QUOTE_REQUIRED',
  'QUOTE_NOT_APPLICABLE',
]);

const ORDER_ACTIONS = ['CONFIRM', 'QUOTE', 'REVISE_QUOTE', 'REJECT'] as const;

const REASONS: readonly OrderRejectionReason[] = ['OUT_OF_STOCK', 'CANNOT_DELIVER_TO_AREA', 'OTHER'];
const ESTIMATE_MAX = 120;
const NOTE_MAX = 500;

/** The request may have been applied (no answer, or a server failure): a retry must reuse its key. */
function uncertain(e: unknown): boolean {
  return !(e instanceof ApiError) || e.kind !== 'problem' || (e.status ?? 0) >= 500;
}

/**
 * PROMPT-016B seller order actions (FR-ORDER-005, FR-ORDER-006, FR-ORDER-020; RD-O04, RD-P02, RD-Q01).
 * Only the actions the server lists in allowedActions are offered; the server re-checks each one.
 * Every action sends the order version the seller saw (a stale view is refused with ORDER_CHANGED)
 * and one idempotency key per attempt, reused after a lost answer and renewed once the input changes
 * or the server answered.
 */
export function OrderActions({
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
  const { expire, webApp } = useSellerSession();
  const allowed = new Set(order.allowedActions ?? []);
  const [open, setOpen] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const running = useRef(false);
  const keys = useRef<Partial<Record<Action, { fingerprint: string; key: string }>>>({});

  const keyFor = (action: Action, body: unknown): string => {
    const fingerprint = JSON.stringify(body);
    const saved = keys.current[action];
    if (saved && saved.fingerprint === fingerprint) return saved.key;
    const key = crypto.randomUUID();
    keys.current[action] = { fingerprint, key };
    return key;
  };

  const show = (action: Action | null) => {
    setError(null);
    setFields({});
    setOpen(action);
  };

  const run = async (
    action: Action,
    body: object,
    call: (key: string) => Promise<SellerOrderRequest>,
    success: string,
  ) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const updated = await call(keyFor(action, body));
      keys.current[action] = undefined;
      hapticNotify(webApp, 'success');
      setOpen(null);
      onUpdated(updated, success);
    } catch (e) {
      hapticNotify(webApp, 'error');
      if (e instanceof ApiError && e.status === 401) {
        expire();
        return;
      }
      if (uncertain(e)) {
        // Keep the key: pressing the button again with the same input applies the action once.
        setError(t('orders016b.error.NETWORK'));
        return;
      }
      keys.current[action] = undefined;
      const code = (e as ApiError).code;
      if (RELOAD_CODES.has(code)) {
        setOpen(null);
        onStale(t(`orders016b.error.${code}`));
        return;
      }
      setFields(fieldErrors(e));
      setError(errorMessage(t, e));
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  // PROMPT-016C payment and fulfillment actions live in their own cards (OrderProgress).
  if (!ORDER_ACTIONS.some((a) => allowed.has(a))) return null;
  const latest = order.quotes?.[order.quotes.length - 1];
  return (
    <section className="mini-card mini-form" aria-labelledby="actions-title">
      <h2 id="actions-title" className="mini-section-title">
        {t('orders016b.actionsTitle')}
      </h2>
      {open === 'quote' ? (
        <QuoteForm
          order={order}
          revise={allowed.has('REVISE_QUOTE')}
          latestVersion={latest?.version ?? 0}
          busy={busy}
          error={error}
          fields={fields}
          onCancel={() => show(null)}
          onEdit={() => setError(null)}
          onSubmit={(deliveryFee, estimate) => {
            const body = {
              expectedVersion: order.version,
              deliveryFee,
              ...(estimate ? { estimate } : {}),
            };
            void run(
              'quote',
              body,
              (key) => api.seller.quoteOrder(storeId, order.orderId, body, key),
              t(allowed.has('REVISE_QUOTE') ? 'orders016b.quote.revised' : 'orders016b.quote.done'),
            );
          }}
        />
      ) : (
        <div className="mini-actions mini-actions--stack">
          {allowed.has('CONFIRM') ? (
            <Button block icon={CheckCircle2} onClick={() => show('confirm')}>
              {t('orders016b.confirm.action')}
            </Button>
          ) : null}
          {allowed.has('QUOTE') || allowed.has('REVISE_QUOTE') ? (
            <Button
              block
              variant={allowed.has('REVISE_QUOTE') ? 'secondary' : 'primary'}
              icon={Truck}
              onClick={() => show('quote')}
            >
              {t(allowed.has('REVISE_QUOTE') ? 'orders016b.quote.revise' : 'orders016b.quote.action')}
            </Button>
          ) : null}
          {allowed.has('REJECT') ? (
            <Button block variant="secondary" icon={Ban} onClick={() => show('reject')}>
              {t('orders016b.reject.action')}
            </Button>
          ) : null}
        </div>
      )}

      {open === 'confirm' ? (
        <Dialog
          title={t('orders016b.confirm.title')}
          description={t('orders016b.confirm.text', {
            total: formatMoney(order.total ?? order.merchandiseTotal),
          })}
          closeLabel={t('orders016b.confirm.keep')}
          onClose={() => !busy && show(null)}
          footer={
            <>
              <Button variant="secondary" disabled={busy} onClick={() => show(null)}>
                {t('orders016b.confirm.keep')}
              </Button>
              <Button
                loading={busy}
                onClick={() => {
                  const body = { expectedVersion: order.version };
                  void run(
                    'confirm',
                    body,
                    (key) => api.seller.confirmOrder(storeId, order.orderId, body, key),
                    t('orders016b.confirm.done'),
                  );
                }}
              >
                {t('orders016b.confirm.submit')}
              </Button>
            </>
          }
        >
          <div aria-live="polite">
            {error ? (
              <Alert tone="danger" title={t('orders016b.problemTitle')}>
                <p>{error}</p>
              </Alert>
            ) : null}
          </div>
        </Dialog>
      ) : null}

      {open === 'reject' ? (
        <RejectDialog
          busy={busy}
          error={error}
          fields={fields}
          onClose={() => !busy && show(null)}
          onEdit={() => setError(null)}
          onSubmit={(reason, note) => {
            const body = { expectedVersion: order.version, reason, ...(note ? { note } : {}) };
            void run(
              'reject',
              body,
              (key) => api.seller.rejectOrder(storeId, order.orderId, body, key),
              t('orders016b.reject.done'),
            );
          }}
        />
      ) : null}
    </section>
  );
}

function QuoteForm({
  order,
  revise,
  latestVersion,
  busy,
  error,
  fields,
  onCancel,
  onEdit,
  onSubmit,
}: {
  order: SellerOrderRequest;
  revise: boolean;
  latestVersion: number;
  busy: boolean;
  error: string | null;
  fields: Record<string, string>;
  onCancel: () => void;
  onEdit: () => void;
  onSubmit: (deliveryFee: string, estimate: string) => void;
}) {
  const { t } = useTranslation();
  const currency = order.merchandiseTotal.currency as Currency;
  const [fee, setFee] = useState('');
  const [estimate, setEstimate] = useState('');
  const [checked, setChecked] = useState(false);
  const parsed = parseFee(fee, currency);
  const feeError =
    fields.deliveryFee ??
    (checked && parsed === null ? t(`orders016b.quote.feeInvalid_${currency}`) : undefined);
  const estimateError =
    fields.estimate ??
    (estimate.trim().length > ESTIMATE_MAX ? t('orders016b.quote.estimateHint') : undefined);
  const nextVersion = latestVersion + 1;
  const remaining = MAX_QUOTE_VERSION - nextVersion;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setChecked(true);
    if (busy || parsed === null || estimate.trim().length > ESTIMATE_MAX) return;
    onSubmit(parsed, estimate.trim());
  };

  return (
    <form className="mini-form" onSubmit={submit} noValidate aria-labelledby="quote-title">
      <h3 id="quote-title" className="mini-subtitle">
        {t(revise ? 'orders016b.quote.reviseTitle' : 'orders016b.quote.title')}
      </h3>
      <div aria-live="polite">
        {error ? (
          <Alert tone="danger" title={t('orders016b.problemTitle')}>
            <p>{error}</p>
          </Alert>
        ) : null}
      </div>
      <TextField
        label={t('orders016b.quote.fee', { currency })}
        hint={t(`orders016b.quote.feeHint_${currency}`)}
        error={feeError}
        inputMode={currency === 'KHR' ? 'numeric' : 'decimal'}
        autoComplete="off"
        required
        value={fee}
        onChange={(e) => {
          setFee(e.currentTarget.value);
          onEdit();
        }}
      />
      <TextField
        label={t('orders016b.quote.estimate')}
        optionalLabel={t('orders016b.quote.optional')}
        hint={t('orders016b.quote.estimateHint')}
        error={estimateError}
        maxLength={ESTIMATE_MAX}
        value={estimate}
        onChange={(e) => {
          setEstimate(e.currentTarget.value);
          onEdit();
        }}
      />
      <p className="mini-quote-preview" aria-live="polite">
        {parsed === null
          ? t('orders016b.quote.previewEmpty')
          : t('orders016b.quote.preview', {
              products: formatMoney(order.merchandiseTotal),
              fee: formatMoney({ amount: parsed, currency }),
              total: formatMoney({
                amount: addAmounts(order.merchandiseTotal.amount, parsed, currency),
                currency,
              }),
            })}
      </p>
      <p className="mini-muted">{t('orders016b.quote.expiry')}</p>
      <p className="mini-muted">
        {!revise
          ? t('orders016b.quote.firstNote')
          : remaining > 0
            ? t('orders016b.quote.reviseNote', { count: remaining, version: latestVersion })
            : t('orders016b.quote.reviseLast', { version: latestVersion })}
      </p>
      <div className="mini-actions mini-actions--stack">
        <Button type="submit" block loading={busy}>
          {t('orders016b.quote.submit')}
        </Button>
        <Button variant="ghost" block disabled={busy} onClick={onCancel}>
          {t('orders016b.quote.cancel')}
        </Button>
      </div>
    </form>
  );
}

function RejectDialog({
  busy,
  error,
  fields,
  onClose,
  onEdit,
  onSubmit,
}: {
  busy: boolean;
  error: string | null;
  fields: Record<string, string>;
  onClose: () => void;
  onEdit: () => void;
  onSubmit: (reason: OrderRejectionReason, note: string) => void;
}) {
  const { t } = useTranslation();
  const group = useId();
  const [reason, setReason] = useState<OrderRejectionReason | null>(null);
  const [note, setNote] = useState('');
  const [checked, setChecked] = useState(false);
  const trimmed = note.trim();
  const noteMissing = reason === 'OTHER' && (trimmed === '' || trimmed.length > NOTE_MAX);
  const reasonError = checked && !reason ? t('orders016b.reject.chooseReason') : undefined;
  const noteError = fields.note ?? (checked && noteMissing ? t('orders016b.reject.noteRequired') : undefined);

  const submit = () => {
    setChecked(true);
    if (busy || !reason || noteMissing) return;
    onSubmit(reason, reason === 'OTHER' ? trimmed : '');
  };

  return (
    <Dialog
      title={t('orders016b.reject.title')}
      description={t('orders016b.reject.text')}
      closeLabel={t('orders016b.reject.keep')}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            {t('orders016b.reject.keep')}
          </Button>
          <Button variant="danger" loading={busy} onClick={submit}>
            {t('orders016b.reject.submit')}
          </Button>
        </>
      }
    >
      <div className="mini-form">
        <div aria-live="polite">
          {error ? (
            <Alert tone="danger" title={t('orders016b.problemTitle')}>
              <p>{error}</p>
            </Alert>
          ) : null}
        </div>
        <fieldset className="mini-choice" aria-describedby={reasonError ? `${group}-error` : undefined}>
          <legend className="tc-field__label">{t('orders016b.reject.reason')}</legend>
          {REASONS.map((r) => (
            <label key={r} className="tc-checkbox mini-option">
              <input
                type="radio"
                name={group}
                value={r}
                checked={reason === r}
                onChange={() => {
                  setReason(r);
                  onEdit();
                }}
              />
              <strong>{t(`orders016b.reject.${r}`)}</strong>
            </label>
          ))}
          {reasonError ? (
            <p id={`${group}-error`} className="tc-field__error" role="alert">
              {reasonError}
            </p>
          ) : null}
        </fieldset>
        {reason === 'OTHER' ? (
          <TextArea
            label={t('orders016b.reject.note')}
            hint={t('orders016b.reject.noteHint')}
            error={noteError}
            required
            maxLength={NOTE_MAX}
            rows={3}
            value={note}
            onChange={(e) => {
              setNote(e.currentTarget.value);
              onEdit();
            }}
          />
        ) : null}
      </div>
    </Dialog>
  );
}
