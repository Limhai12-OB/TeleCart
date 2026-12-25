import type { StatusTone } from '@telecart/ui';
import type { components, SellerOrderRequest } from '@telecart/api-client';
import { amountDistance, compareAmounts, isZeroAmount, parseAmount, parseFee, type Currency } from './money';

/**
 * PROMPT-017.1 seller helpers: exchange proposals (RD-V02, RD-V04, RD-V05), financial corrections
 * (RD-V07), missing-stock feedback (finding A), excess cash still owed (finding B) and the refund
 * calendar note (RD-V06). The server re-checks everything; these only guide the seller.
 */
type S = components['schemas'];
export type ExchangeProposal = S['ExchangeProposal'];
export type ProposalStatus = ExchangeProposal['status'];
export type FulfillmentMethod = ExchangeProposal['fulfillmentMethod'];
export type CorrectionSummary = S['CorrectionSummary'];
export type ReturnRequest = S['ReturnRequest'];
export type Money = S['Money'];

export const PROPOSAL_TONE: Record<ProposalStatus, StatusTone> = {
  OPEN: 'info',
  ACCEPTED: 'success',
  DECLINED: 'neutral',
  EXPIRED: 'warning',
  WITHDRAWN: 'neutral',
  CANCELLED: 'neutral',
  COMPLETED: 'success',
};

export const CORRECTION_TONE: Record<CorrectionSummary['status'], StatusTone> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'neutral',
  STALE: 'neutral',
};

/** At most this many replacement lines in one proposal (contract: 1..10). */
export const MAX_PROPOSAL_LINES = 10;

/** Units the replacement may contain: the units received back for this request (one-for-one). */
export function receivedUnits(request: ReturnRequest): number {
  return request.items.reduce((sum, i) => sum + (i.receivedQuantity ?? 0), 0);
}

/** An open or accepted proposal blocks a new one and the refund resolution (EXCHANGE_IN_PROGRESS). */
export function activeProposal(request: ReturnRequest): ExchangeProposal | undefined {
  return (request.proposals ?? []).find((p) => p.status === 'OPEN' || p.status === 'ACCEPTED');
}

/** Replacement methods: store pickup, or the original delivery method when the original was delivered. */
export function replacementMethods(order: Pick<SellerOrderRequest, 'fulfillment'>): FulfillmentMethod[] {
  const original = order.fulfillment.method;
  return original === 'PICKUP' ? ['PICKUP'] : ['PICKUP', original];
}

/**
 * RD-V05: faulty-product claims and standard-rule exchanges never charge a replacement delivery fee;
 * a change-of-mind exchange (basis VOLUNTARY) may state one, only for delivery.
 */
export function deliveryFeeAllowed(
  request: Pick<ReturnRequest, 'kind' | 'basis'>,
  method: FulfillmentMethod | null,
): boolean {
  return (
    request.kind === 'EXCHANGE' && request.basis === 'VOLUNTARY' && method !== null && method !== 'PICKUP'
  );
}

export interface ProposalLine {
  skuId: string;
  /** Typed quantity text. */
  quantity: string;
  /** Units available now (shown, not reserved). */
  available: number;
}

export interface ProposalInput {
  lines: ProposalLine[];
  maxUnits: number;
  method: FulfillmentMethod | null;
  fee: string;
  feeAllowed: boolean;
  currency: Currency;
  note: string;
}

export interface ProposalCheck {
  /** Problems by field: items, quantity per skuId, method, fee, note. */
  errors: {
    items?: 'NONE' | 'TOO_MANY_LINES' | 'TOO_MANY_UNITS';
    lines: Record<string, 'INVALID' | 'UNAVAILABLE'>;
    method?: 'REQUIRED';
    fee?: 'INVALID';
    note?: 'TOO_LONG';
  };
  /** The body to send (without expectedVersion) when there is no problem. */
  body: Omit<S['ExchangeProposalCreate'], 'expectedVersion'> | null;
  totalUnits: number;
}

const NOTE_MAX = 500;

/** Validates the proposal form exactly as far as the client can (the server is authoritative). */
export function checkProposal(input: ProposalInput): ProposalCheck {
  const errors: ProposalCheck['errors'] = { lines: {} };
  let totalUnits = 0;
  const items: { skuId: string; quantity: number }[] = [];
  for (const line of input.lines) {
    const text = line.quantity.trim();
    const n = /^\d{1,4}$/.test(text) ? Number(text) : NaN;
    if (!Number.isInteger(n) || n < 1) {
      errors.lines[line.skuId] = 'INVALID';
      continue;
    }
    if (n > line.available) errors.lines[line.skuId] = 'UNAVAILABLE';
    totalUnits += n;
    items.push({ skuId: line.skuId, quantity: n });
  }
  if (input.lines.length === 0) errors.items = 'NONE';
  else if (input.lines.length > MAX_PROPOSAL_LINES) errors.items = 'TOO_MANY_LINES';
  else if (totalUnits > input.maxUnits) errors.items = 'TOO_MANY_UNITS';
  if (!input.method) errors.method = 'REQUIRED';
  let fee: string | undefined;
  if (input.feeAllowed && input.fee.trim() !== '') {
    const parsed = parseFee(input.fee, input.currency);
    if (parsed === null) errors.fee = 'INVALID';
    else fee = parsed;
  }
  const note = input.note.trim();
  if (note.length > NOTE_MAX) errors.note = 'TOO_LONG';
  const ok =
    !errors.items && Object.keys(errors.lines).length === 0 && !errors.method && !errors.fee && !errors.note;
  return {
    errors,
    totalUnits,
    body:
      ok && input.method
        ? {
            items,
            fulfillmentMethod: input.method,
            ...(fee !== undefined ? { deliveryFee: fee } : {}),
            ...(note ? { note } : {}),
          }
        : null,
  };
}

export type CorrectionProblem = 'INVALID' | 'NOT_LOWER';

/**
 * RD-V07 refund correction: the proposed amount is a valid amount from 0 up to, but not including,
 * the obligation. Returns the normalized amount or the problem.
 */
export function checkRefundCorrection(
  text: string,
  obligation: Money,
): { amount: string } | { problem: CorrectionProblem } {
  const currency = obligation.currency as Currency;
  const amount = parseAmount(text, currency);
  if (amount === null) return { problem: 'INVALID' };
  if (compareAmounts(amount, obligation.amount, currency) >= 0) return { problem: 'NOT_LOWER' };
  return { amount };
}

/**
 * RD-V07 cash correction: true when the new total needs an administrator (it reduces the established
 * difference on a confirmed order, or the order is completed). A correction that increases or keeps
 * the difference on a confirmed order applies directly. The server decides; this only explains.
 */
export function cashCorrectionNeedsApproval(
  order: Pick<SellerOrderRequest, 'status' | 'payment'>,
  newAmount: string | null,
): boolean {
  if (order.status === 'COMPLETED') return true;
  const payment = order.payment;
  if (!payment || newAmount === null) return false;
  const currency = payment.amountDue.currency as Currency;
  const old = payment.cashReceived?.amount;
  if (old === undefined) return false;
  const due = payment.amountDue.amount;
  return (
    compareAmounts(amountDistance(newAmount, due, currency), amountDistance(old, due, currency), currency) < 0
  );
}

export interface MissingStockFeedback {
  rows: S['MissingStockCorrectionResult'][];
  /** Units that could not be taken out of stock (reserved by other orders). */
  unapplied: number;
}

/** Finding A: what the missing-stock cancellation actually removed from stock. */
export function missingStockFeedback(
  order: Pick<SellerOrderRequest, 'missingStockCorrections'>,
): MissingStockFeedback | null {
  const rows = order.missingStockCorrections ?? [];
  if (rows.length === 0) return null;
  return { rows, unapplied: rows.reduce((sum, r) => sum + r.unappliedQuantity, 0) };
}

/** Finding B: excess cash the seller still owes back (open CASH_EXCESS obligations), or null. */
export function excessCashOwed(payment: SellerOrderRequest['payment']): Money | null {
  const owed = payment?.cashExcessOwed;
  if (!owed) return null;
  return isZeroAmount(owed.amount, owed.currency as Currency) ? null : owed;
}

/**
 * RD-V06: the year (Cambodia time) of a refund target computed with weekends only, because that
 * year's public holidays were not configured; null when the calendar was configured or unknown.
 */
export function unconfiguredCalendarYear(
  refund: Pick<S['Refund'], 'calendarYearConfigured' | 'initiateDueAt'>,
): string | null {
  if (refund.calendarYearConfigured !== false || !refund.initiateDueAt) return null;
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh', year: 'numeric' }).format(
    new Date(refund.initiateDueAt),
  );
}
