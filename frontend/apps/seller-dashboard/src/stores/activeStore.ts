/**
 * The seller's last opened store (C1). Only the non-secret store id is kept, per browser; it is a
 * convenience, never authorization: every request is checked for ownership on the server.
 */
const KEY = 'telecart.seller.activeStore';
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function rememberActiveStore(storeId: string) {
  if (ID.test(storeId)) globalThis.localStorage?.setItem(KEY, storeId);
}

export function activeStore(): string | null {
  const value = globalThis.localStorage?.getItem(KEY) ?? null;
  return value && ID.test(value) ? value : null;
}

export function forgetActiveStore() {
  globalThis.localStorage?.removeItem(KEY);
}

type StoreChoice = { storeId: string; status: string };

/**
 * The store that Home, Products, Stock and Store settings work on: the remembered one, or the only
 * one that is not closed. Undefined means the seller has to choose (or create) a store.
 */
export function currentStore<S extends StoreChoice>(stores: ReadonlyArray<S>): S | undefined {
  const remembered = activeStore();
  const known = stores.find((s) => s.storeId === remembered);
  if (known) return known;
  const open = stores.filter((s) => s.status !== 'CLOSED');
  if (open.length === 1) return open[0];
  return stores.length === 1 ? stores[0] : undefined;
}
