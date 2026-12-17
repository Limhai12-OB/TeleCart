import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES, saveLanguage, type Language } from './index';

/** Accessible language selector (SCR-CUS-019 pattern); persists only the language preference. */
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation('common');
  const current = (i18n.resolvedLanguage ?? i18n.language) as Language;
  return (
    <div role="group" aria-label={t('language.label')} className="tc-language">
      {SUPPORTED_LANGUAGES.map((lng) => (
        <button
          key={lng}
          type="button"
          lang={lng}
          className={`tc-button ${lng === current ? 'tc-button--primary' : 'tc-button--secondary'}`}
          aria-pressed={lng === current}
          onClick={() => {
            void i18n.changeLanguage(lng);
            saveLanguage(lng, globalThis.localStorage);
            document.documentElement.lang = lng;
          }}
        >
          {t(`language.${lng}`)}
        </button>
      ))}
    </div>
  );
}
