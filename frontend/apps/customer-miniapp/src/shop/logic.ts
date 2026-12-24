import { createContext, useContext } from 'react';
import {
  ApiError,
  type Cart,
  type LocalizedText,
  type PublicStore,
  type PublicStorePolicies,
} from '@telecart/api-client';
import { formatMoney } from '@telecart/i18n';

/** Shared state of one open store (PROMPT-015): the store, its policies and the customer's cart of that store. */
export interface ShopState {
  slug: string;
  store: PublicStore;
  policies: PublicStorePolicies | null;
  policiesFailed: boolean;
  retryPolicies: () => void;
  /** Signed in with validated Telegram data; guests browse only (FR-SHOP-017). */
  signedIn: boolean;
  /** null until loaded (or for guests). */
  cart: Cart | null;
  cartState: 'idle' | 'loading' | 'ready' | 'error';
  reloadCart: () => void;
  /** Applies a cart returned by the server, unless it belongs to a store that is no longer open. */
  acceptCart: (slug: string, cart: Cart) => void;
}

export const ShopContext = createContext<ShopState | null>(null);

export function useShop(): ShopState {
  const value = useContext(ShopContext);
  if (!value) throw new Error('useShop outside a store');
  return value;
}

/** The text in the chosen language, falling back to the other one (FR-SHOP-012). */
export function pick(value: LocalizedText | undefined | null, language: string): string {
  if (!value) return '';
  const first = language === 'en' ? value.en : value.km;
  return first?.trim() ? first : ((language === 'en' ? value.km : value.en) ?? '');
}

export function money(m: { amount: string; currency: 'USD' | 'KHR' } | undefined | null): string {
  return m ? formatMoney(m) : '';
}

/** Codes the shop explains in its own words; everything else gets the generic message. */
const KNOWN = [
  'INSUFFICIENT_STOCK',
  'PRODUCT_NOT_PURCHASABLE',
  'STORE_NOT_ACCEPTING_ORDERS',
  'CART_LIMIT_REACHED',
  'NOT_FOUND',
  'AUTHENTICATION_REQUIRED',
  'RATE_LIMITED',
] as const;

export function problemKey(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.kind === 'network') return 'NETWORK';
    if (e.status === 401) return 'AUTHENTICATION_REQUIRED';
    if ((KNOWN as readonly string[]).includes(e.code)) return e.code;
  }
  return 'GENERIC';
}

/** The largest quantity a customer can choose for one line (FR-CART-003, proposed maximum 99). */
export const MAX_LINE_QUANTITY = 99;

export function quantityInCart(cart: Cart | null, skuId: string | undefined): number {
  if (!cart || !skuId) return 0;
  return cart.items.find((l) => l.skuId === skuId)?.quantity ?? 0;
}

/** Path of a store screen. */
export function shopPath(slug: string, rest = ''): string {
  return `/s/${slug}${rest}`;
}

/** The screen one level up, or null at the start screen. Only in-app paths are accepted as "from". */
export function parentOf(pathname: string, from?: string): string | null {
  if (pathname === '/') return null;
  const match = /^\/s\/([a-z0-9-]{3,32})(\/.*)?$/.exec(pathname);
  if (!match) return '/';
  const store = `/s/${match[1]}`;
  if (!match[2] || match[2] === '/') return '/';
  if (match[2].startsWith('/p/') && from && (from === store || from.startsWith(`${store}?`))) return from;
  // PROMPT-016A: checkout goes back to the cart, an order request to the order list.
  if (match[2] === '/checkout') return `${store}/cart`;
  if (/^\/orders\/[^/]+$/.test(match[2])) return `${store}/orders`;
  return store;
}

/** amount × n for a decimal string with at most 2 decimals, without binary floating point. */
export function multiply(amount: string, n: number): string {
  const [whole = '0', fraction = ''] = amount.split('.');
  const scale = fraction.length;
  const cents = BigInt(whole + fraction.padEnd(scale, '0')) * BigInt(n);
  if (scale === 0) return cents.toString();
  const text = cents.toString().padStart(scale + 1, '0');
  return `${text.slice(0, -scale)}.${text.slice(-scale)}`;
}
