import type { StatusTone } from '@telecart/ui';
import type { components } from '@telecart/api-client';

/** PROMPT-017 seller after-sales helpers (SM-08, SM-09, SM-10). */
type S = components['schemas'];

export const CANCELLATION_TONE: Record<S['CancellationRequestStatus'], StatusTone> = {
  SUBMITTED: 'warning',
  APPROVED: 'info',
  DECLINED: 'neutral',
  EXECUTED: 'success',
  WITHDRAWN_BY_SYSTEM: 'neutral',
};

export const RETURN_TONE: Record<S['ReturnStatus'], StatusTone> = {
  REQUESTED: 'warning',
  APPROVED: 'info',
  DECLINED: 'neutral',
  GOODS_RECEIVED: 'info',
  INSPECTED: 'info',
  RESOLVED: 'success',
};

export const REFUND_TONE: Record<S['RefundStatus'], StatusTone> = {
  REQUIRED: 'warning',
  ACKNOWLEDGED: 'warning',
  INITIATED: 'info',
  COMPLETED: 'success',
  FAILED: 'danger',
  DISPUTED: 'danger',
  ESCALATED: 'danger',
  CLOSED: 'neutral',
};

/** A whole, non-negative quantity typed by the seller; null when it is not one or is above max. */
export function parseQuantity(text: string, max: number): number | null {
  const value = text.trim();
  if (!/^\d{1,6}$/.test(value)) return null;
  const n = Number(value);
  return n <= max ? n : null;
}

/** Today's calendar date in Cambodia (yyyy-mm-dd): the latest refund date the seller may enter. */
export function cambodiaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Phnom_Penh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export const REFERENCE_MAX = 64;
