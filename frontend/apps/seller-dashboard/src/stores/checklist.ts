import type { PublicationChecklist } from '@telecart/api-client';

/** Where the seller completes each requirement (paths below the store unless they start with "/"). */
const PLACE: Record<string, string> = {
  SELLER_VERIFIED: '/verification',
  RECOVERY_EMAIL: '/settings/security',
  STORE_NAME: '',
  SLUG: '',
  CONTACT_TELEGRAM: '',
  ACTIVE_PRODUCT: 'products',
  FULFILLMENT: 'delivery',
  PAYMENT_METHOD: 'payments',
  POLICY: 'policies',
  PLATFORM_POLICIES: 'policies',
  DISCLOSURES: 'disclosures',
};

type Item = PublicationChecklist['items'][number];

/** Link target for an item the seller can act on; undefined for items TeleCart completes. */
export function checklistLink(item: Item, storeId: string): string | undefined {
  const place = PLACE[item.code];
  if (place === undefined || item.satisfied || item.blockedBy) return undefined;
  if (place.startsWith('/')) return place;
  return `/stores/${storeId}${place ? `/${place}` : ''}`;
}

/** The first requirement that waits for the seller (not for TeleCart). */
export function nextItem(items: ReadonlyArray<Item>): Item | undefined {
  return items.find((i) => !i.satisfied && !i.blockedBy);
}
