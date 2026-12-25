import type { components, CustomerOrder, PaymentMethod } from '@telecart/api-client';

/**
 * PROMPT-017.1 customer helpers: exchange proposals (RD-V02, RD-V04, RD-V05) and late faulty-product
 * claims (RD-V03). The server re-checks every answer; nothing here uses the device clock.
 */
type S = components['schemas'];
export type ExchangeProposal = S['ExchangeProposal'];
export type FaultReason = NonNullable<
  NonNullable<S['ReturnEligibility']['faultClaim']>['reasonCodes']
>[number];
type Tone = 'info' | 'neutral' | 'warning' | 'success' | 'danger';

export const PROPOSAL_TONE: Record<ExchangeProposal['status'], Tone> = {
  OPEN: 'warning',
  ACCEPTED: 'success',
  DECLINED: 'neutral',
  EXPIRED: 'neutral',
  WITHDRAWN: 'neutral',
  CANCELLED: 'neutral',
  COMPLETED: 'success',
};

const NOTE_MAX = 500;

/** True when an amount is exactly zero ("0", "0.00"). */
export function isZero(money: { amount: string } | undefined | null): boolean {
  return !money || /^0+(\.0+)?$/.test(money.amount.trim());
}

/** The customer must choose how to pay only when the replacement costs more than the credit (or has a fee). */
export function needsPaymentMethod(proposal: Pick<ExchangeProposal, 'additionalPayment'>): boolean {
  return !isZero(proposal.additionalPayment);
}

/** The acceptance body: a payment method only when one is needed (and one of the eligible ones). */
export function acceptanceBody(
  proposal: Pick<ExchangeProposal, 'additionalPayment' | 'paymentMethods'>,
  method: PaymentMethod | null,
): { body: S['ExchangeAcceptance'] } | { problem: 'CHOOSE_METHOD' } {
  if (!needsPaymentMethod(proposal)) return { body: {} };
  if (!method || !(proposal.paymentMethods ?? []).includes(method)) return { problem: 'CHOOSE_METHOD' };
  return { body: { paymentMethod: method } };
}

/** RD-V03: the faulty-product claim entry is offered only when the server says it is available. */
export function faultClaimReasons(order: Pick<CustomerOrder, 'returnEligibility'>): FaultReason[] {
  const claim = order.returnEligibility?.faultClaim;
  return claim?.available ? (claim.reasonCodes ?? []) : [];
}

/** Lines the customer may claim: the server's returnable lines, or every order line when none are listed. */
export function claimLines(
  order: Pick<CustomerOrder, 'lines' | 'returnEligibility'>,
): { lineId: string; max: number }[] {
  const listed = order.returnEligibility?.lines;
  if (listed && listed.length > 0)
    return listed
      .filter((l) => l.returnableQuantity > 0)
      .map((l) => ({ lineId: l.lineId, max: l.returnableQuantity }));
  return order.lines.map((l) => ({ lineId: l.lineId, max: l.quantity }));
}

export interface FaultClaimCheck {
  errors: { reason?: 'REQUIRED'; note?: 'REQUIRED' | 'TOO_LONG'; items?: 'REQUIRED' };
  body: S['ReturnRequestCreate'] | null;
}

/** RD-V03: a reason, a required fault description (text only, ≤ 500) and at least one unit. */
export function checkFaultClaim(input: {
  reason: FaultReason | null;
  note: string;
  quantities: Record<string, number>;
}): FaultClaimCheck {
  const errors: FaultClaimCheck['errors'] = {};
  const note = input.note.trim();
  const items = Object.entries(input.quantities)
    .filter(([, n]) => n > 0)
    .map(([lineId, quantity]) => ({ lineId, quantity }));
  if (!input.reason) errors.reason = 'REQUIRED';
  if (note === '') errors.note = 'REQUIRED';
  else if (note.length > NOTE_MAX) errors.note = 'TOO_LONG';
  if (items.length === 0) errors.items = 'REQUIRED';
  const ok = !errors.reason && !errors.note && !errors.items && input.reason;
  return {
    errors,
    body: ok ? { kind: 'FAULT_CLAIM', reasonCode: input.reason as FaultReason, note, items } : null,
  };
}
