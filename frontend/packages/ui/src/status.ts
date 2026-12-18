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
  UNAVAILABLE: 'neutral',
  PENDING: 'info',
  PENDING_REVIEW: 'info',
  FLAGGED: 'info',
  ACTIVE: 'success',
  APPROVED: 'success',
  VERIFIED: 'success',
  PUBLISHED: 'success',
  PAUSED: 'warning',
  CLOSING: 'warning',
  RESTRICTED: 'warning',
  TEMPORARILY_DISABLED: 'warning',
  KEPT_DISABLED: 'warning',
  REJECTED: 'danger',
  REVOKED: 'danger',
  REVERTED: 'danger',
  SUSPENDED: 'danger',
  SECURITY_LOCKDOWN: 'danger',
  DEACTIVATED: 'danger',
};

export function toneFor(status: string | null | undefined): StatusTone {
  return (status && STATUS_TONES[status]) || 'neutral';
}
