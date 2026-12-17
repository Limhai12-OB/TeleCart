import { createI18n, detectLanguage, formatDateTime, formatMoney } from './index';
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

  it('formats dates in Cambodia time and money without conversion', () => {
    expect(formatDateTime('2026-12-17T17:30:00Z', 'en')).toContain('Dec 18, 2026');
    expect(formatMoney({ amount: '12.5', currency: 'USD' }, 'en')).toBe('$12.50');
    expect(formatMoney({ amount: '12000', currency: 'KHR' }, 'en')).toMatch(/12,000/);
  });
});
