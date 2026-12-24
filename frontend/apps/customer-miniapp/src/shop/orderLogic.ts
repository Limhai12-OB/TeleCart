import { formatDateTime } from '@telecart/i18n';
import {
  ApiError,
  type CheckoutSubmission,
  type FulfillmentMethod,
  type OrderStatus,
} from '@telecart/api-client';

/**
 * PROMPT-016A helpers for checkout and order requests: the submission key that makes a retried request
 * return the order already created, the unsent checkout draft, and status and time wording.
 */

const KEY_PREFIX = 'telecart.checkout.submission.';
const DRAFT_PREFIX = 'telecart.checkout.draft.';

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * One key per exact request body. Sending the same body again (after a lost answer, a double tap or
 * reopening the Mini App during the request) reuses its key, so the server returns the first order.
 * A different body gets a new key; the server would refuse an old key with a new body.
 */
export function submissionKey(
  slug: string,
  body: CheckoutSubmission,
  newKey: () => string = () => crypto.randomUUID(),
): string {
  const fingerprint = JSON.stringify(body);
  const store = storage();
  const saved = store?.getItem(KEY_PREFIX + slug);
  if (saved) {
    try {
      const parsed = JSON.parse(saved) as { fingerprint: string; key: string };
      if (parsed.fingerprint === fingerprint && /^[0-9a-f-]{36}$/.test(parsed.key)) return parsed.key;
    } catch {
      // ignore a damaged entry
    }
  }
  const key = newKey();
  store?.setItem(KEY_PREFIX + slug, JSON.stringify({ fingerprint, key }));
  return key;
}

export function forgetSubmission(slug: string): void {
  storage()?.removeItem(KEY_PREFIX + slug);
}

/** What the customer typed, kept for this Telegram session only (not after the order is sent). */
export interface CheckoutDraft {
  method?: FulfillmentMethod;
  paymentMethod?: string;
  contactName?: string;
  contactPhone?: string;
  deliveryAddress?: string;
  deliveryInstructions?: string;
  preferredDeliveryService?: string;
  note?: string;
}

export function loadDraft(slug: string): CheckoutDraft {
  try {
    const raw = storage()?.getItem(DRAFT_PREFIX + slug);
    return raw ? (JSON.parse(raw) as CheckoutDraft) : {};
  } catch {
    return {};
  }
}

export function saveDraft(slug: string, draft: CheckoutDraft): void {
  storage()?.setItem(DRAFT_PREFIX + slug, JSON.stringify(draft));
}

export function forgetDraft(slug: string): void {
  storage()?.removeItem(DRAFT_PREFIX + slug);
}

export const isDelivery = (method: FulfillmentMethod | undefined) =>
  method === 'DELIVERY_BY_APP' || method === 'DELIVERY_BY_STORE';

/** Status badge tone (PROMPT-016B adds the quote, confirmed and rejected states). */
export function statusTone(status: OrderStatus): 'info' | 'neutral' | 'warning' | 'success' {
  if (status === 'PENDING_CONFIRMATION') return 'info';
  if (status === 'AWAITING_ACCEPTANCE' || status === 'EXPIRED') return 'warning';
  if (status === 'CONFIRMED' || status === 'COMPLETED') return 'success';
  return 'neutral';
}

/** Status label key: a request ended by the customer's own quote decline reads "Declined by you". */
export function statusKey(status: OrderStatus, endReason?: string): string {
  return endReason === 'QUOTE_DECLINED' ? 'order016b.declinedByYou' : `order016.status.${status}`;
}

/** The quote the customer can answer: the latest one, if it is still open (RD-P02). */
export function openQuote<Q extends { status: string; version: number }>(quotes: Q[] | undefined): Q | null {
  const latest = quotes?.[quotes.length - 1];
  return latest && latest.status === 'OPEN' ? latest : null;
}

/** Quote decision problems the order screen explains; these also reload the order. */
const QUOTE_CODES = ['QUOTE_SUPERSEDED', 'QUOTE_EXPIRED', 'INVALID_STATE_TRANSITION'] as const;

export function quoteProblem(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.kind === 'network' || e.kind === 'aborted') return 'NETWORK';
    if (e.status === 401) return 'AUTHENTICATION_REQUIRED';
    if ((QUOTE_CODES as readonly string[]).includes(e.code)) return e.code;
  }
  return 'GENERIC';
}

export const QUOTE_RELOAD = new Set<string>(QUOTE_CODES);

/** Deadlines are server times, shown in Cambodia time with the zone named (FR-ORDER-007). */
export function cambodiaTime(iso: string | undefined, language: string): string {
  // The shared formatter (Cambodia time, 24-hour, Khmer month names without relying on the
  // browser's Khmer locale data, which some engines lack): "25 Dec 2026, 10:00".
  return iso ? formatDateTime(iso, language) : '';
}

/** Problems the checkout explains in its own words. */
const CHECKOUT_CODES = [
  'CART_CHANGED',
  'PRICE_CHANGED',
  'POLICY_VERSION_CHANGED',
  'FULFILLMENT_METHOD_UNAVAILABLE',
  'PAYMENT_METHOD_UNAVAILABLE',
  'INSUFFICIENT_STOCK',
  'PRODUCT_NOT_PURCHASABLE',
  'CART_EMPTY',
  'STORE_PAUSED',
  'STORE_NOT_ACCEPTING_ORDERS',
  'RATE_LIMITED',
  'VALIDATION_FAILED',
  'INVALID_STATE_TRANSITION',
  'NOT_FOUND',
  // PROMPT-016B: too many open requests in this store; nothing was created.
  'PENDING_ORDER_LIMIT',
] as const;

export function orderProblem(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.kind === 'network' || e.kind === 'aborted') return 'NETWORK';
    if (e.status === 401) return 'AUTHENTICATION_REQUIRED';
    if ((CHECKOUT_CODES as readonly string[]).includes(e.code)) return e.code;
  }
  return 'GENERIC';
}

/** Changes after the review: the customer reviews the new details before anything is sent. */
export const REVIEW_AGAIN = new Set([
  'CART_CHANGED',
  'PRICE_CHANGED',
  'POLICY_VERSION_CHANGED',
  'FULFILLMENT_METHOD_UNAVAILABLE',
  'PAYMENT_METHOD_UNAVAILABLE',
]);
