/**
 * Top-level screens only: task screens use Telegram's back button, so no bar covers their actions.
 * With a store: Home, Products, Stock and Store (four at most, NAV_SELLER_MINI_APP §1); the account is
 * reached from Home, the Store screen and Telegram's settings button. Without a store: Home and Account.
 */
export function tabScreens(hasStore: boolean): ReadonlySet<string> {
  return new Set(hasStore ? ['/', '/products', '/stock', '/store'] : ['/', '/account']);
}

/** Back goes one level up: a task returns to its section, a section to home. */
export function parentOf(pathname: string): string {
  if (pathname.startsWith('/store/')) return '/store';
  if (pathname === '/account/verification') return '/account';
  const options = /^\/products\/([^/]+)\/options$/.exec(pathname);
  if (options) return `/products/${options[1]}`;
  if (pathname.startsWith('/products/')) return '/products';
  if (pathname === '/stock/history') return '/stock';
  // PROMPT-016A: read-only order requests, reached from Home.
  if (/^\/orders\/[^/]+$/.test(pathname)) return '/orders';
  return '/';
}
