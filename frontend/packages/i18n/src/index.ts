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

/**
 * Khmer month names. Written out because Chromium ships without Khmer calendar data and silently
 * falls back to US month/day/year dates (AUD-22). PROVISIONAL, native review pending (RD-K07).
 */
const KHMER_MONTHS = [
  'មករា',
  'កុម្ភៈ',
  'មីនា',
  'មេសា',
  'ឧសភា',
  'មិថុនា',
  'កក្កដា',
  'សីហា',
  'កញ្ញា',
  'តុលា',
  'វិច្ឆិកា',
  'ធ្នូ',
] as const;
const ENGLISH_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const DATE_PARTS = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: CAMBODIA_TIME_ZONE,
});

function dateParts(isoInstant: string, language: string) {
  const parts = DATE_PARTS.formatToParts(new Date(isoInstant));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  const months = language.toLowerCase().startsWith('km') ? KHMER_MONTHS : ENGLISH_MONTHS;
  const month = months[Number(part('month')) - 1] ?? '';
  return { date: `${part('day')} ${month} ${part('year')}`, time: `${part('hour')}:${part('minute')}` };
}

/**
 * Formats a day in Cambodia time, day first in both languages: "19 Dec 2026" (PRV-014 §4, AUD-22).
 * `language` accepts i18n.language directly.
 */
export function formatDate(isoInstant: string, language: string): string {
  return dateParts(isoInstant, language).date;
}

/** Day and 24-hour time in Cambodia time (FR-LOC-006): "19 Dec 2026, 14:30". Instants stay in UTC. */
export function formatDateTime(isoInstant: string, language: string): string {
  const { date, time } = dateParts(isoInstant, language);
  return `${date}, ${time}`;
}

/**
 * Formats an API money value ({ amount: decimal string, currency }) without converting currencies:
 * "$12.50" and "៛50,000" in both languages (PRV-014 §4). USD shows 2 decimals, KHR whole riel
 * (RD-C05). The amount string is used for display only, never for arithmetic.
 */
export function formatMoney(money: { amount: string; currency: 'USD' | 'KHR' }): string {
  const digits = money.currency === 'KHR' ? 0 : 2;
  const number = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number(money.amount));
  return `${money.currency === 'KHR' ? '៛' : '$'}${number}`;
}

export { LanguageSwitcher } from './LanguageSwitcher';
export { I18nextProvider, useTranslation } from 'react-i18next';
