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
 * tgWebAppData in the URL fragment). Outside Telegram no third-party script is loaded.
 */
export function loadTelegramWebApp(
  doc: Document = document,
  location: Location = window.location,
): Promise<void> {
  const launched = /[#&]tgWebAppData=/.test(location.hash) || /[?&]tgWebAppData=/.test(location.search);
  const already = (globalThis as { Telegram?: { WebApp?: unknown } }).Telegram?.WebApp;
  if (!launched || already) return Promise.resolve();
  return new Promise((resolve) => {
    const script = doc.createElement('script');
    script.src = TELEGRAM_SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => resolve();
    doc.head.appendChild(script);
  });
}

/** Subset of Telegram.WebApp used by TeleCart; every member is optional (older clients). */
export interface TelegramWebApp {
  initData?: string;
  version?: string;
  platform?: string;
  colorScheme?: 'light' | 'dark';
  isExpanded?: boolean;
  themeParams?: Record<string, string | undefined>;
  ready?: () => void;
  expand?: () => void;
  close?: () => void;
  isVersionAtLeast?: (version: string) => boolean;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  onEvent?: (event: string, handler: (...args: unknown[]) => void) => void;
  offEvent?: (event: string, handler: (...args: unknown[]) => void) => void;
  BackButton?: {
    show: () => void;
    hide: () => void;
    onClick: (handler: () => void) => void;
    offClick: (handler: () => void) => void;
  };
  HapticFeedback?: {
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
  };
}

export function getTelegramWebApp(source: unknown = globalThis): TelegramWebApp | null {
  const webApp = (source as { Telegram?: { WebApp?: TelegramWebApp } } | undefined)?.Telegram?.WebApp;
  return webApp && typeof webApp.initData === 'string' && webApp.initData.length > 0 ? webApp : null;
}

/** Feature detection by Bot API version (isVersionAtLeast exists from 6.1). */
export function supportsVersion(webApp: TelegramWebApp, version: string): boolean {
  try {
    return typeof webApp.isVersionAtLeast === 'function' && webApp.isVersionAtLeast(version);
  } catch {
    return false;
  }
}

/** Mirrors Telegram's light/dark scheme onto data-theme; surfaces follow --tg-theme-* in CSS. */
export function applyTelegramTheme(webApp: TelegramWebApp, root: HTMLElement = document.documentElement) {
  root.dataset.theme = webApp.colorScheme === 'dark' ? 'dark' : 'light';
  root.dataset.telegram = 'true';
  if (supportsVersion(webApp, '6.1')) {
    try {
      webApp.setHeaderColor?.('secondary_bg_color');
      const bg = webApp.themeParams?.secondary_bg_color ?? webApp.themeParams?.bg_color;
      if (bg) webApp.setBackgroundColor?.(bg);
    } catch {
      // unsupported on this client: keep Telegram defaults
    }
  }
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
  const onTheme = () => applyTelegramTheme(webApp, root);
  webApp.onEvent?.('themeChanged', onTheme);
  if (!webApp.isExpanded) {
    try {
      webApp.expand?.();
    } catch {
      // older clients
    }
  }
  return {
    ready: () => {
      try {
        webApp.ready?.();
      } catch {
        // older clients
      }
    },
    cleanup: () => webApp.offEvent?.('themeChanged', onTheme),
  };
}

/** Haptic feedback for meaningful outcomes only (Bot API 6.1+); silently ignored elsewhere. */
export function hapticNotify(webApp: TelegramWebApp | null, type: 'error' | 'success' | 'warning') {
  if (!webApp || !supportsVersion(webApp, '6.1')) return;
  try {
    webApp.HapticFeedback?.notificationOccurred(type);
  } catch {
    // ignore
  }
}

/** Shows Telegram's native back button while `onBack` is set (Bot API 6.1+). Returns cleanup. */
export function bindBackButton(webApp: TelegramWebApp | null, onBack: (() => void) | null): () => void {
  const button = webApp && supportsVersion(webApp, '6.1') ? webApp.BackButton : undefined;
  if (!button) return () => undefined;
  if (!onBack) {
    button.hide();
    return () => undefined;
  }
  button.onClick(onBack);
  button.show();
  return () => {
    button.offClick(onBack);
    button.hide();
  };
}
