import type { FulfillmentStatus, PaymentMethod, PaymentStatus } from '@telecart/api-client';
import type { TelegramWebApp } from '@telecart/telegram';

/** PROMPT-016C helpers for the customer's payment, delivery or pickup progress and Telegram messages. */

type Tone = 'info' | 'neutral' | 'warning' | 'success' | 'danger';

export const PAYMENT_TONE: Record<PaymentStatus, Tone> = {
  UNPAID: 'neutral',
  AWAITING_PAYMENT: 'warning',
  PENDING_VERIFICATION: 'info',
  VERIFICATION_FAILED: 'danger',
  MISMATCH_RECONCILIATION: 'info',
  RECONCILIATION_REQUIRED: 'info',
  RECONCILIATION_ESCALATED: 'info',
  VERIFIED: 'success',
  CASH_DUE: 'info',
  CASH_COLLECTED: 'success',
  REFUND_PENDING: 'warning',
  PARTIALLY_REFUNDED: 'warning',
  REFUNDED: 'neutral',
  EXPIRED: 'neutral',
  VOID: 'neutral',
  NOT_REQUIRED: 'success',
};

export const FULFILLMENT_TONE: Record<FulfillmentStatus, Tone> = {
  NOT_STARTED: 'neutral',
  PREPARING: 'info',
  DISPATCHED: 'info',
  OUT_FOR_DELIVERY: 'info',
  DELIVERED: 'success',
  DELIVERY_FAILED: 'warning',
  RETURNED_TO_SELLER: 'neutral',
  READY_FOR_PICKUP: 'success',
  COLLECTED: 'success',
  CANCELLED: 'neutral',
};

export const isCashPayment = (method: PaymentMethod) =>
  method === 'CASH_ON_DELIVERY' || method === 'CASH_ON_PICKUP';

/** Whole hours and minutes until the deadline, rounded up to the minute; null once it has passed. */
export function timeLeft(deadline: string, now: number): { hours: number; minutes: number } | null {
  const ms = Date.parse(deadline) - now;
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const total = Math.ceil(ms / 60_000);
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

/** List chips: only states that tell the customer something. */
export const showPaymentChip = (status: PaymentStatus | undefined): status is PaymentStatus =>
  Boolean(status && status !== 'UNPAID' && status !== 'VOID');
export const showFulfillmentChip = (status: FulfillmentStatus | undefined): status is FulfillmentStatus =>
  Boolean(status && status !== 'NOT_STARTED' && status !== 'CANCELLED');

type WriteAccessCallback = (allowed: boolean) => void;
interface WriteAccessWebApp {
  requestWriteAccess?: (callback?: WriteAccessCallback) => void;
  isVersionAtLeast?: (version: string) => boolean;
}

/**
 * Telegram's own write-access prompt (Bot API 6.9+, RD-T01), or null when this client lacks it: then
 * the app never asks. `requestWriteAccess` is not part of the shared TelegramWebApp type, so it is
 * read here from the launched WebApp object (or window.Telegram.WebApp).
 */
export function writeAccess(
  webApp: TelegramWebApp | null,
  source: unknown = globalThis,
): ((callback: WriteAccessCallback) => void) | null {
  const fromWindow = (source as { Telegram?: { WebApp?: unknown } }).Telegram?.WebApp;
  const app = (webApp ?? fromWindow ?? null) as WriteAccessWebApp | null;
  if (!app || typeof app.requestWriteAccess !== 'function') return null;
  if (typeof app.isVersionAtLeast === 'function') {
    try {
      if (!app.isVersionAtLeast('6.9')) return null;
    } catch {
      return null;
    }
  }
  return (callback) => app.requestWriteAccess?.(callback);
}
