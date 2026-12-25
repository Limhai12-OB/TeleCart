import type { components } from '@telecart/api-client';

/** PROMPT-017.1 escalation helpers: case kinds, resolutions per kind and the correction review (RD-V03, RD-V07). */
type S = components['schemas'];
export type Escalation = S['OrderEscalation'];
export type Kind = Escalation['kind'];
export type Action = S['OrderEscalationAction']['action'];
export type Resolution = NonNullable<S['OrderEscalationAction']['resolutionCode']>;

export const KINDS: readonly Kind[] = [
  'PAYMENT_RECONCILIATION',
  'PAYMENT_MISMATCH',
  'CASH_DIFFERENCE',
  'REFUND_DISPUTE',
  'REFUND_OVERDUE',
  'SELLER_LOCKDOWN',
  'FINANCIAL_CORRECTION',
  'FAULT_CLAIM_DECLINED',
];

/** Generic case actions; the correction decisions are offered separately. */
export const CASE_ACTIONS: readonly Action[] = [
  'ACKNOWLEDGE',
  'NOTE',
  'RESOLVE',
  'ESCALATE_REFUND',
  'CLOSE_REFUND',
];
export const CORRECTION_ACTIONS: readonly Action[] = ['APPROVE_CORRECTION', 'REJECT_CORRECTION'];

/** Resolution codes the administrator may choose for a kind (a declined claim is referred or closed). */
export function resolutionsFor(kind: Kind): Resolution[] {
  if (kind === 'FAULT_CLAIM_DECLINED') return ['REFERRED_TO_SUPPORT', 'NO_FURTHER_ACTION'];
  if (kind === 'FINANCIAL_CORRECTION') return [];
  return ['SELLER_RESOLVED', 'ORDER_ENDED', 'REFUND_CLOSED', 'NO_FURTHER_ACTION'];
}

/** The correction decisions the server lists for a pending correction. */
export function correctionActions(item: Pick<Escalation, 'allowedActions' | 'correction'>): Action[] {
  if (item.correction?.status !== 'PENDING') return [];
  return CORRECTION_ACTIONS.filter((a) => item.allowedActions.includes(a));
}

export const NOTE_MAX = 2000;

/** Every case action needs a note (audited); returns true when the note is missing or too long. */
export function noteMissing(note: string): boolean {
  const trimmed = note.trim();
  return trimmed === '' || trimmed.length > NOTE_MAX;
}
