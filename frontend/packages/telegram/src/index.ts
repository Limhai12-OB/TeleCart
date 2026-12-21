import { applyTelegramTheme, onTelegramThemeChange } from './theme';
import { attempt, type TelegramWebApp } from './webapp';

export { bindBackButton, bindMainButton, bindSecondaryButton, bindSettingsButton } from './buttons';
export type { BottomButtonOptions } from './buttons';
export { telegramCapabilities } from './capabilities';
export type { TelegramCapabilities } from './capabilities';
export { hapticImpact, hapticNotify, hapticSelection } from './haptics';
export { applyTelegramTheme, contrastRatio, onTelegramThemeChange, telegramSurfaces } from './theme';
export type { TelegramSurfaces } from './theme';
export { readTelegramViewport, watchTelegramViewport } from './viewport';
export type { TelegramViewport } from './viewport';
export { supportsVersion } from './webapp';
export { sellerStartRoute, telecartButtonColors } from './seller';
export { bindClosingConfirmation, isTelegramBotLink, openTelegramLink, shareTelegramLink } from './links';
export type { TelegramBottomButton, TelegramImpact, TelegramInsets, TelegramWebApp } from './webapp';

/**
 * Telegram Mini App environment abstraction (TD-020 §5). It reports whether the page runs inside
 * Telegram and exposes presentation hints. It performs NO authentication: the raw init data is
 * only ever sent to the backend, which validates its signature (IM1, ADR-014). initDataUnsafe is
 * used for display hints only, never for identity.
 */
export interface TelegramEnvironment {
  readonly insideTelegram: boolean;
  readonly platform: string | null;
  readonly version: string | null;
  readonly colorScheme: 'light' | 'dark' | null;
  readonly languageCode: string | null;
  readonly startParam: string | null;
}

interface TelegramWebAppLike {
  initData?: string;
  platform?: string;
  version?: string;
  colorScheme?: string;
  initDataUnsafe?: { user?: { language_code?: string }; start_param?: string };
}

const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/;

export function readTelegramEnvironment(source: unknown = globalThis): TelegramEnvironment {
  const webApp = (source as { Telegram?: { WebApp?: TelegramWebAppLike } } | undefined)?.Telegram?.WebApp;
  const inside = typeof webApp?.initData === 'string' && webApp.initData.length > 0;
  if (!webApp || !inside) {
    return {
      insideTelegram: false,
      platform: null,
      version: null,
      colorScheme: null,
      languageCode: null,
      startParam: null,
    };
  }
  const startParam = webApp.initDataUnsafe?.start_param ?? null;
  return {
    insideTelegram: true,
    platform: webApp.platform ?? null,
    version: webApp.version ?? null,
    colorScheme: webApp.colorScheme === 'dark' ? 'dark' : webApp.colorScheme === 'light' ? 'light' : null,
    // initDataUnsafe is used only for display hints (language, store slug), never for identity.
    languageCode: webApp.initDataUnsafe?.user?.language_code ?? null,
    startParam: startParam !== null && SLUG.test(startParam) ? startParam : null,
  };
}

/** The raw, signed initData string to send to the backend for validation (null outside Telegram). */
export function readTelegramInitData(source: unknown = globalThis): string | null {
  const webApp = (source as { Telegram?: { WebApp?: TelegramWebAppLike } } | undefined)?.Telegram?.WebApp;
  const value = webApp?.initData;
  return typeof value === 'string' && value.length > 0 && value.length <= 4000 ? value : null;
}

const TELEGRAM_SCRIPT = 'https://telegram.org/js/telegram-web-app.js';

/**
 * Loads the official Telegram WebApp script only when Telegram launched the page (it passes
 * tgWebAppData in the URL fragment). Outside Telegram no third-party script is loaded. A blocked or
 * stalled script never blocks the app: it starts as in a browser after `timeoutMs`.
 */
export function loadTelegramWebApp(
  doc: Document = document,
  location: Location = window.location,
  timeoutMs = 8000,
): Promise<void> {
  const launched = /[#&]tgWebAppData=/.test(location.hash) || /[?&]tgWebAppData=/.test(location.search);
  const already = (globalThis as { Telegram?: { WebApp?: unknown } }).Telegram?.WebApp;
  if (!launched || already) return Promise.resolve();
  return new Promise((resolve) => {
    const script = doc.createElement('script');
    script.src = TELEGRAM_SCRIPT;
    const timer = setTimeout(resolve, timeoutMs);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    script.onload = done;
    script.onerror = done;
    doc.head.appendChild(script);
  });
}

export function getTelegramWebApp(source: unknown = globalThis): TelegramWebApp | null {
  const webApp = (source as { Telegram?: { WebApp?: TelegramWebApp } } | undefined)?.Telegram?.WebApp;
  return webApp && typeof webApp.initData === 'string' && webApp.initData.length > 0 ? webApp : null;
}

/** Closes the Mini App. False when the client offers no way to do it (browser). */
export function closeTelegramApp(webApp: TelegramWebApp | null): boolean {
  return typeof webApp?.close === 'function' && attempt(() => webApp.close?.());
}

/**
 * Starts the Mini App inside Telegram: theme, expansion, and change listeners. Returns a
 * cleanup function. Call `ready()` (via the returned function) once the first screen renders.
 * Nothing happens outside Telegram.
 */
export function startTelegramApp(
  webApp: TelegramWebApp | null,
  root: HTMLElement = document.documentElement,
) {
  if (!webApp) return { ready: () => undefined, cleanup: () => undefined };
  applyTelegramTheme(webApp, root);
  const cleanup = onTelegramThemeChange(webApp, () => applyTelegramTheme(webApp, root));
  if (!webApp.isExpanded) attempt(() => webApp.expand?.());
  return { ready: () => void attempt(() => webApp.ready?.()), cleanup };
}
