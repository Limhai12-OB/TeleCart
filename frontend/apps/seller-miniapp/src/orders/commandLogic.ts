import type { StatusTone } from '@telecart/ui';
import type { FulfillmentStatus, PaymentStatus } from '@telecart/api-client';

/** PROMPT-016C seller order helpers shared by the payment and fulfillment forms. */
export const NOTE_MAX = 500;

export const PAYMENT_TONE: Record<PaymentStatus, StatusTone> = {
  UNPAID: 'neutral',
  AWAITING_PAYMENT: 'info',
  PENDING_VERIFICATION: 'warning',
  VERIFICATION_FAILED: 'danger',
  MISMATCH_RECONCILIATION: 'danger',
  RECONCILIATION_REQUIRED: 'warning',
  RECONCILIATION_ESCALATED: 'danger',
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

export const FULFILLMENT_TONE: Record<FulfillmentStatus, StatusTone> = {
  NOT_STARTED: 'neutral',
  PREPARING: 'info',
  DISPATCHED: 'info',
  OUT_FOR_DELIVERY: 'info',
  DELIVERED: 'success',
  DELIVERY_FAILED: 'danger',
  RETURNED_TO_SELLER: 'warning',
  READY_FOR_PICKUP: 'info',
  COLLECTED: 'success',
  CANCELLED: 'neutral',
};

/** A note is valid when it has text and fits; optional notes may be empty. */
export function noteProblem(note: string, required: boolean, min = 1): boolean {
  const trimmed = note.trim();
  if (trimmed.length > NOTE_MAX) return true;
  if (!required && trimmed === '') return false;
  return trimmed.length < min;
}
