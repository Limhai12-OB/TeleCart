import { createContext, useContext } from 'react';
import type { QuotaUsage, StoreSummaryList } from '@telecart/api-client';

export type Summary = StoreSummaryList['items'][number];

/**
 * The seller's last opened store in this app (PROMPT-014B batch C). Only the non-secret store id is
 * kept on the device; it is a convenience, never authorization: every request is checked for
 * ownership on the server, and an id that is no longer in the seller's list is ignored.
 */
const KEY = 'telecart.sellerApp.activeStore';
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function remembered(): string | null {
  try {
    const value = globalThis.localStorage?.getItem(KEY) ?? null;
    return value && ID.test(value) ? value : null;
  } catch {
    return null;
  }
}

export function remember(storeId: string | null) {
  try {
    if (storeId && ID.test(storeId)) globalThis.localStorage?.setItem(KEY, storeId);
    else globalThis.localStorage?.removeItem(KEY);
  } catch {
    // Storage may be unavailable inside some Telegram clients; the choice then lasts this session.
  }
}

/** The remembered store when it is still the seller's, else the first store that is not closed. */
export function chooseStore(stores: ReadonlyArray<Summary>, preferred: string | null): Summary | undefined {
  return (
    stores.find((s) => s.storeId === preferred) ?? stores.find((s) => s.status !== 'CLOSED') ?? stores[0]
  );
}

export type StoreState = {
  stores: ReadonlyArray<Summary> | null;
  quota: QuotaUsage | null;
  failed: boolean;
  current: Summary | undefined;
  select: (storeId: string) => void;
  reload: () => void;
  canCreate: boolean;
};

export const StoreContext = createContext<StoreState | null>(null);

export function useStores(): StoreState {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStores outside StoreProvider');
  return value;
}
