/**
 * Telegram Mini App environment abstraction (TD-020 §5). Read-only: it reports whether the page
 * runs inside Telegram and exposes presentation hints. It performs NO authentication; the raw
 * init data is only ever exchanged with the backend for validation (IM1, ADR-014). The Telegram
 * WebApp script is not loaded in IM0.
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
