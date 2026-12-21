import type { PublicationChecklist, SellerIdentity, Store } from '@telecart/api-client';
import { isTelegramBotLink } from '@telecart/telegram';

export type ChecklistItem = PublicationChecklist['items'][number];
export type ItemState = 'done' | 'todo' | 'review' | 'blocked';

/** State of a requirement from persisted server facts only; opening a form never completes it. */
export function itemState(item: ChecklistItem, identity: SellerIdentity | null): ItemState {
  if (item.satisfied) return 'done';
  if (item.blockedBy) return 'blocked';
  if (item.code === 'SELLER_VERIFIED' && identity?.verificationStatus === 'PENDING_REVIEW') return 'review';
  return 'todo';
}

/**
 * A store's customer link can be shared only while customers can open it: the store is published
 * and the link is the customer storefront bot's (PROMPT-014B batch J, RD-N04). Draft, paused,
 * suspended, closing and closed stores show why sharing is off; no QR code is made for them.
 */
export function shareableLink(store: Store): string | null {
  return store.status === 'PUBLISHED' && isTelegramBotLink(store.telegramLink) ? store.telegramLink : null;
}
