/**
 * Top-level screens only: task screens use Telegram's back button, so no bar covers their actions.
 * With a store: Home, Products, Orders and Stock (four at most, NAV_SELLER_MINI_APP §1; Orders tab
 * approved in OI-091). Store settings and the account are reached from Home's Manage card (and the
 * account from Telegram's settings button). Without a store: Home and Account.
 */
export function tabScreens(hasStore: boolean): ReadonlySet<string> {
  return new Set(hasStore ? ['/', '/products', '/orders', '/stock'] : ['/', '/account']);
}

/** Back goes one level up: a task returns to its section, a section to home. */
export function parentOf(pathname: string): string {
  // PROMPT-016B (OI-091): store settings live under Home, so they go back to Home.
  if (pathname === '/account/verification') return '/account';
  const options = /^\/products\/([^/]+)\/options$/.exec(pathname);
  if (options) return `/products/${options[1]}`;
  if (pathname.startsWith('/products/')) return '/products';
  if (pathname === '/stock/history') return '/stock';
  if (/^\/orders\/[^/]+$/.test(pathname)) return '/orders';
  return '/';
}
