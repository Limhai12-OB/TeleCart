import i18next, { type i18n as I18n, type Resource } from 'i18next';
import { initReactI18next } from 'react-i18next';
import enCommon from './locales/en/common.json';
import kmCommon from './locales/km/common.json';

export const SUPPORTED_LANGUAGES = ['km', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export const FALLBACK_LANGUAGE: Language = 'km';
export const CAMBODIA_TIME_ZONE = 'Asia/Phnom_Penh';
const STORAGE_KEY = 'telecart.language';

export function isSupportedLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/**
 * Language selection order (RD-C10): saved preference → Telegram/browser language → Khmer.
 * Only the language preference is stored locally; never credentials.
 */
export function detectLanguage(
  candidates: ReadonlyArray<string | null | undefined>,
  storage?: Pick<Storage, 'getItem'>,
): Language {
  const saved = storage?.getItem(STORAGE_KEY);
  if (isSupportedLanguage(saved)) return saved;
  for (const candidate of candidates) {
    const base = candidate?.toLowerCase().split('-')[0];
    if (isSupportedLanguage(base)) return base;
  }
  return FALLBACK_LANGUAGE;
}

export function saveLanguage(language: Language, storage?: Pick<Storage, 'setItem'>): void {
  try {
    storage?.setItem(STORAGE_KEY, language);
  } catch {
    // Storage may be unavailable (private mode); the preference simply is not persisted.
  }
}

/** Creates an isolated i18next instance with the shared namespace plus app-specific resources. */
export async function createI18n(
  language: Language,
  appResources: Record<Language, Record<string, unknown>>,
): Promise<I18n> {
  const resources: Resource = {
    en: { common: enCommon, app: appResources.en },
    km: { common: kmCommon, app: appResources.km },
  };
  const instance = i18next.createInstance();
  await instance.use(initReactI18next).init({
    resources,
    lng: language,
    fallbackLng: 'en',
    supportedLngs: [...SUPPORTED_LANGUAGES],
    ns: ['common', 'app'],
    defaultNS: 'app',
    fallbackNS: 'common',
    interpolation: { escapeValue: false },
    returnNull: false,
  });
  return instance;
}

const LOCALE: Record<Language, string> = { km: 'km-KH', en: 'en-US' };

/** Formats an instant in Cambodia time (FR-LOC-006); timestamps are stored and sent in UTC. */
export function formatDateTime(isoInstant: string, language: Language): string {
  return new Intl.DateTimeFormat(LOCALE[language], {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: CAMBODIA_TIME_ZONE,
  }).format(new Date(isoInstant));
}

/**
 * Formats an API money value ({ amount: decimal string, currency }) without converting currencies.
 * USD shows 2 decimals, KHR whole riel (RD-C05). The amount string is not parsed as binary float
 * for arithmetic; display formatting only.
 */
export function formatMoney(money: { amount: string; currency: 'USD' | 'KHR' }, language: Language): string {
  const digits = money.currency === 'KHR' ? 0 : 2;
  return new Intl.NumberFormat(LOCALE[language], {
    style: 'currency',
    currency: money.currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number(money.amount));
}

export { LanguageSwitcher } from './LanguageSwitcher';
export { I18nextProvider, useTranslation } from 'react-i18next';
