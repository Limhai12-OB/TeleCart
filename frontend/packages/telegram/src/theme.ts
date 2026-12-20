import { telegramCapabilities } from './capabilities';
import { attempt, onTelegramEvents, type TelegramWebApp } from './webapp';

const HEX = /^#[0-9a-f]{6}$/i;

/** `#rrggbb` from a CSS hex value (build tools shorten `#ffffff` to `#fff`); '' when it is not one. */
function hex(value: string | undefined): string {
  const color = (value ?? '').trim();
  const long = /^#[0-9a-f]{3}$/i.test(color) ? color.replace(/[0-9a-f]/gi, '$&$&') : color;
  return HEX.test(long) ? long : '';
}

function luminance(color: string): number {
  const channel = (offset: number) => {
    const value = parseInt(color.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG 2.x contrast ratio of two `#rrggbb` colours. */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

export interface TelegramSurfaces {
  readonly bg: string;
  readonly surface: string;
  readonly text: string;
}

/**
 * The three colours TeleCart takes from Telegram (DD-06): canvas, surface and text. Telegram's hint,
 * link and button colours are never read. Returns null when a colour is missing or malformed, or when
 * Telegram's text or one of TeleCart's own `foregrounds` would fall below 4.5:1 on them (custom
 * themes); the caller then keeps the complete TeleCart palette.
 */
export function telegramSurfaces(
  webApp: TelegramWebApp,
  foregrounds: readonly string[] = [],
): TelegramSurfaces | null {
  const bg = hex(webApp.themeParams?.bg_color);
  const surface = hex(webApp.themeParams?.secondary_bg_color) || bg;
  const text = hex(webApp.themeParams?.text_color);
  if (!bg || !text) return null;
  const readable = [text, ...foregrounds.map(hex).filter(Boolean)].every(
    (color) => contrastRatio(color, bg) >= 4.5 && contrastRatio(color, surface) >= 4.5,
  );
  return readable ? { bg, surface, text } : null;
}

/** TeleCart tokens that are drawn as text directly on the canvas or a surface. */
const FOREGROUND_TOKENS = ['--tc-color-text-muted', '--tc-color-link'] as const;
const SURFACE_TOKENS = ['--tc-color-bg', '--tc-color-surface', '--tc-color-text'] as const;

/**
 * Applies the Telegram theme (DD-06): light or dark palette from `colorScheme`, then Telegram's
 * canvas, surface and text when they keep AA contrast. The Telegram header, background and bottom
 * bar take the canvas colour. Muted text, links, borders, status and action colours stay TeleCart's.
 */
export function applyTelegramTheme(webApp: TelegramWebApp, root: HTMLElement = document.documentElement) {
  root.dataset.theme = webApp.colorScheme === 'dark' ? 'dark' : 'light';
  root.dataset.telegram = 'true';
  for (const token of SURFACE_TOKENS) root.style.removeProperty(token);

  const token = (name: string) => getComputedStyle(root).getPropertyValue(name).trim();
  const surfaces = telegramSurfaces(webApp, FOREGROUND_TOKENS.map(token));
  if (surfaces) {
    root.style.setProperty('--tc-color-bg', surfaces.bg);
    root.style.setProperty('--tc-color-surface', surfaces.surface);
    root.style.setProperty('--tc-color-text', surfaces.text);
  }

  const can = telegramCapabilities(webApp);
  const canvas = surfaces?.bg ?? hex(token('--tc-color-bg'));
  if (!canvas) return;
  // Clients before 6.9 accept only theme keywords for the header; they keep their own header colour.
  if (can.headerColor) attempt(() => webApp.setHeaderColor?.(surfaces ? 'bg_color' : canvas));
  if (can.backgroundColor) attempt(() => webApp.setBackgroundColor?.(canvas));
  if (can.bottomBarColor) attempt(() => webApp.setBottomBarColor?.(canvas));
}

/** Runs `onChange` when the user switches the Telegram theme. Returns cleanup. */
export function onTelegramThemeChange(webApp: TelegramWebApp | null, onChange: () => void): () => void {
  return onTelegramEvents(webApp, ['themeChanged'], () => onChange());
}
