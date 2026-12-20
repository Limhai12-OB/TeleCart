import { createI18n, detectLanguage, formatDate, formatDateTime, formatMoney } from './index';
import en from './locales/en/common.json';
import km from './locales/km/common.json';

function keys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    k.startsWith('_')
      ? []
      : v && typeof v === 'object'
        ? keys(v as Record<string, unknown>, `${prefix}${k}.`)
        : [`${prefix}${k}`],
  );
}

describe('i18n', () => {
  it('detects language: saved preference, then Telegram/browser, then Khmer', () => {
    expect(detectLanguage(['en-US'], { getItem: () => 'km' })).toBe('km');
    expect(detectLanguage([null, 'en-GB'], { getItem: () => null })).toBe('en');
    expect(detectLanguage(['fr-FR', 'th'])).toBe('km');
  });

  it('Khmer and English shared catalogs have the same keys', () => {
    expect(keys(km).sort()).toEqual(keys(en).sort());
  });

  it('falls back to the shared namespace and to English for missing keys', async () => {
    const i18n = await createI18n('km', { km: {}, en: { onlyEnglish: 'Only English' } });
    expect(i18n.t('status.connected')).toBe('បានភ្ជាប់ទៅ TeleCart');
    expect(i18n.t('onlyEnglish')).toBe('Only English');
    await i18n.changeLanguage('en');
    expect(i18n.t('status.connected')).toBe('Connected to TeleCart');
  });

  it('formats dates day first in Cambodia time, in both languages (AUD-22)', () => {
    const instant = '2026-12-17T17:30:00Z'; // 18 December, 00:30 in Phnom Penh
    expect(formatDate(instant, 'en')).toBe('18 Dec 2026');
    expect(formatDateTime(instant, 'en')).toBe('18 Dec 2026, 00:30');
    expect(formatDate(instant, 'km')).toBe('18 ធ្នូ 2026');
    expect(formatDateTime(instant, 'km')).toBe('18 ធ្នូ 2026, 00:30');
    for (const language of ['en', 'km']) expect(formatDate(instant, language)).not.toMatch(/12\/1[78]/);
  });

  it('formats money with one currency sign and without conversion', () => {
    expect(formatMoney({ amount: '12.5', currency: 'USD' })).toBe('$12.50');
    expect(formatMoney({ amount: '50000', currency: 'KHR' })).toBe('៛50,000');
  });
});
