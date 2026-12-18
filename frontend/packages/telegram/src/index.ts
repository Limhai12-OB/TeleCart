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
