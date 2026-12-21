/**
 * Seller Mini App helpers (PROMPT-014A batch C; PDV2-021 D-20, D-22).
 *
 * A start value only chooses the first screen. It never signs anyone in, never selects a store or
 * an account, and never skips a server check: the screen it opens loads its data with the seller's
 * own credential like any other. Unknown, long or malformed values open the home screen.
 */
const SELLER_START_ROUTES: Readonly<Record<string, string>> = Object.freeze({
  home: '/',
  account: '/account',
});

export function sellerStartRoute(value: string | null | undefined): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 32 || !/^[a-z][a-z-]*$/.test(value)) {
    return '/';
  }
  return Object.prototype.hasOwnProperty.call(SELLER_START_ROUTES, value)
    ? (SELLER_START_ROUTES[value] ?? '/')
    : '/';
}

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * TeleCart blue for Telegram's native bottom button (DD-07): the button keeps Telegram's own colour
 * unless the design tokens resolve to valid colours. Use it only on task screens with one clear
 * action ("selective bottom button"); home screens show no bottom button.
 */
export function telecartButtonColors(root: HTMLElement = document.documentElement): {
  color?: string;
  textColor?: string;
} {
  const style = getComputedStyle(root);
  const color = style.getPropertyValue('--tc-color-primary').trim();
  const textColor = style.getPropertyValue('--tc-color-on-primary').trim();
  return {
    ...(HEX.test(color) ? { color } : {}),
    ...(HEX.test(textColor) ? { textColor } : {}),
  };
}
