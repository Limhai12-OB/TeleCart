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
