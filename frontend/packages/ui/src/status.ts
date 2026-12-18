import type { StatusTone } from './components';

/**
 * One meaning per status across the apps (PROMPT-008.1 E8). Always shown with text and an icon,
 * never by colour alone.
 */
const STATUS_TONES: Record<string, StatusTone> = {
  DRAFT: 'neutral',
  NOT_SUBMITTED: 'neutral',
  DISABLED: 'neutral',
  CLOSED: 'neutral',
  ARCHIVED: 'neutral',
  NOT_APPLICABLE: 'neutral',
  UNAVAILABLE: 'neutral',
  PENDING: 'info',
  PENDING_LEGAL_APPROVAL: 'info',
  PENDING_REVIEW: 'info',
  FLAGGED: 'info',
  ACTIVE: 'success',
  IN_STOCK: 'success',
  COMPLETE: 'success',
  APPROVED: 'success',
  VERIFIED: 'success',
  PUBLISHED: 'success',
  PAUSED: 'warning',
  HIDDEN: 'warning',
  LOW_STOCK: 'warning',
  INCOMPLETE: 'warning',
  CLOSING: 'warning',
  RESTRICTED: 'warning',
  TEMPORARILY_DISABLED: 'warning',
  KEPT_DISABLED: 'warning',
  REJECTED: 'danger',
  OUT_OF_STOCK: 'danger',
  REVOKED: 'danger',
  REVERTED: 'danger',
  SUSPENDED: 'danger',
  SECURITY_LOCKDOWN: 'danger',
  DEACTIVATED: 'danger',
};

export function toneFor(status: string | null | undefined): StatusTone {
  return (status && STATUS_TONES[status]) || 'neutral';
}
