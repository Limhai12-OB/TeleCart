import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createI18n, detectLanguage, I18nextProvider, type Language } from '@telecart/i18n';
import { ErrorBoundary } from './ErrorBoundary';
import './app.css';

/** Mounts an app with an isolated i18n instance and a top-level error boundary. */
export async function bootstrap(
  app: ReactNode,
  resources: Record<Language, Record<string, unknown>>,
  languageHints: ReadonlyArray<string | null | undefined> = [navigator.language],
) {
  const language = detectLanguage(languageHints, globalThis.localStorage);
  document.documentElement.lang = language;
  const i18n = await createI18n(language, resources);
  const fallback = (
    <div role="alert" className="tc-alert" style={{ margin: '2rem' }}>
      <p className="tc-alert__title">{i18n.t('common:error.title')}</p>
      <p>{i18n.t('common:error.unexpected')}</p>
    </div>
  );
  createRoot(document.getElementById('root') as HTMLElement).render(
    <StrictMode>
      <ErrorBoundary fallback={fallback}>
        <I18nextProvider i18n={i18n}>{app}</I18nextProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
}
