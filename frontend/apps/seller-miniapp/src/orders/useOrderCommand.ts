import { useRef, useState } from 'react';
import { useTranslation } from '@telecart/i18n';
import {
  ApiError,
  type SellerOrderCommand,
  type SellerOrderRequest,
  type ApiClient,
} from '@telecart/api-client';
import { hapticNotify } from '@telecart/telegram';
import { api } from '../api';
import { useSellerSession } from '../sessionContext';
import { errorMessage, fieldErrors } from '../lib';

type CommandBody = Parameters<ApiClient['seller']['orderCommand']>[3];
/** Every body carries the order version the seller saw. */
export type SentBody = { expectedVersion: number } & Record<string, unknown>;

/**
 * Answers that mean the order is no longer what the seller saw: explain, close the form and show the
 * current order (the server re-checks state, payment gate and ownership on every action).
 */
const RELOAD_CODES = new Set([
  'ORDER_CHANGED',
  'INVALID_STATE_TRANSITION',
  'PAYMENT_NOT_VERIFIED',
  'PICKUP_CODE_LOCKED',
  'CANCELLATION_REQUEST_PENDING',
  'CASH_ALREADY_RECORDED',
]);

/** PROMPT-017 answers that mean the order moved on: explained with the current order shown. */
const RELOAD_017 = new Set([
  'STOCK_RELEASED',
  'CANCELLATION_NOT_ALLOWED_AFTER_HANDOVER',
  'CANCELLATION_REQUEST_EXISTS',
  'RETURN_REQUEST_EXISTS',
  'ESCALATION_CHANGED',
]);

/**
 * PROMPT-017 answers a form explains in place: the payment must be decided first, a quantity or amount
 * is outside its limit, or the seller's standing does not allow the action (RD-U05).
 */
const FORM_017 = new Set([
  'PAYMENT_DECISION_REQUIRED',
  'MISSING_QUANTITY_EXCEEDED',
  'RETURN_QUANTITY_EXCEEDED',
  'RETURN_NOT_ELIGIBLE',
  'EXCHANGE_SETTLEMENT_PENDING',
  'REFUND_EXCEEDS_REFUNDABLE',
  'REFUND_AMOUNT_MISMATCH',
  'NO_CASH_DIFFERENCE',
  'SELLER_LOCKED_DOWN',
  'SELLER_RESTRICTED',
  'STORE_SUSPENDED',
]);

/** PROMPT-017.1 answers a form explains in place (exchange proposals, corrections). */
const FORM_0171 = new Set([
  'CURRENCY_MISMATCH',
  'REPLACEMENT_UNAVAILABLE',
  'EXCHANGE_QUANTITY_EXCEEDED',
  'CORRECTION_PENDING',
]);

/** PROMPT-017.1 answers that mean the request moved on: explained with the current order shown. */
const RELOAD_0171 = new Set(['EXCHANGE_IN_PROGRESS']);

/** Answers a form explains in place, so the seller can correct the input. */
const FORM_CODES = new Set([
  'PAYMENT_AMOUNT_MISMATCH',
  'PAYMENT_MISMATCH_UNRESOLVED',
  'PAYMENT_AMOUNT_MATCHES',
  'DUPLICATE_PAYMENT_REFERENCE',
  'PICKUP_CODE_INVALID',
  'COLLECTION_DEADLINE_NOT_REACHED',
]);

/** The request may have been applied (no answer, or a server failure): a retry must reuse its key. */
function uncertain(e: unknown): boolean {
  return !(e instanceof ApiError) || e.kind !== 'problem' || (e.status ?? 0) >= 500;
}

export interface CommandState {
  busy: boolean;
  error: string | null;
  /** Problem code of the last definite refusal shown in the form (for follow-up offers). */
  code: string | null;
  fields: Record<string, string>;
}

/**
 * PROMPT-016C seller payment and fulfillment actions (SM-05, SM-06). One action at a time; a second
 * press while one is on its way does nothing. Each attempt has one Idempotency-Key, reused when the
 * same input is sent again after a lost answer and renewed once the server answered or the input
 * changed. Every body carries the order version the seller saw.
 */
export function useOrderCommand({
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
  const [state, setState] = useState<CommandState>({ busy: false, error: null, code: null, fields: {} });
  const running = useRef(false);
  const keys = useRef<Partial<Record<string, { fingerprint: string; key: string }>>>({});

  const keyFor = (command: string, body: unknown): string => {
    const fingerprint = JSON.stringify(body);
    const saved = keys.current[command];
    if (saved && saved.fingerprint === fingerprint) return saved.key;
    const key = crypto.randomUUID();
    keys.current[command] = { fingerprint, key };
    return key;
  };

  const clear = () => setState({ busy: false, error: null, code: null, fields: {} });

  /**
   * Sends one action through `call` (PROMPT-017 after-sales operations have their own paths); `name`
   * keys the idempotency key, so a retry of the same input on the same target reuses it.
   */
  const send = async (
    name: string,
    call: (body: SentBody, key: string) => Promise<SellerOrderRequest>,
    extra: Record<string, unknown>,
    success: string | ((updated: SellerOrderRequest) => string),
  ): Promise<boolean> => {
    if (running.current) return false;
    running.current = true;
    setState({ busy: true, error: null, code: null, fields: {} });
    const body: SentBody = { expectedVersion: order.version, ...extra };
    try {
      const updated = await call(body, keyFor(name, body));
      keys.current[name] = undefined;
      hapticNotify(webApp, 'success');
      setState({ busy: false, error: null, code: null, fields: {} });
      onUpdated(updated, typeof success === 'function' ? success(updated) : success);
      return true;
    } catch (e) {
      hapticNotify(webApp, 'error');
      if (e instanceof ApiError && e.status === 401) {
        setState({ busy: false, error: null, code: null, fields: {} });
        expire();
        return false;
      }
      if (uncertain(e)) {
        // Keep the key: pressing the button again with the same input applies the action once.
        setState({ busy: false, error: t('orders016c.error.NETWORK'), code: 'NETWORK', fields: {} });
        return false;
      }
      keys.current[name] = undefined;
      const code = (e as ApiError).code;
      if (RELOAD_CODES.has(code) || RELOAD_017.has(code) || RELOAD_0171.has(code)) {
        setState({ busy: false, error: null, code: null, fields: {} });
        onStale(
          t(
            RELOAD_0171.has(code)
              ? `orders0171.error.${code}`
              : RELOAD_017.has(code)
                ? `orders017.error.${code}`
                : `orders016c.error.${code}`,
          ),
        );
        return false;
      }
      setState({
        busy: false,
        error: FORM_0171.has(code)
          ? t(`orders0171.error.${code}`)
          : FORM_017.has(code)
            ? t(`orders017.error.${code}`)
            : FORM_CODES.has(code)
              ? t(`orders016c.error.${code}`)
              : errorMessage(t, e),
        code,
        fields: fieldErrors(e),
      });
      return false;
    } finally {
      running.current = false;
    }
  };

  /** Sends one PROMPT-016C order action; resolves true when the order changed. */
  const run = (command: SellerOrderCommand, extra: Record<string, unknown>, success: string) =>
    send(
      command,
      (body, key) => api.seller.orderCommand(storeId, order.orderId, command, body as CommandBody, key),
      extra,
      success,
    );

  return { ...state, run, send, clear };
}

export type OrderCommand = ReturnType<typeof useOrderCommand>;
