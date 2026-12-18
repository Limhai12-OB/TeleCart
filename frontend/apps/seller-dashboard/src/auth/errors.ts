import { ApiError } from '@telecart/api-client';
import type { useTranslation } from '@telecart/i18n';

type TFunction = ReturnType<typeof useTranslation>['t'];

/** Localized message for an API error code; falls back to a generic message. */
export function errorText(t: TFunction, error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'RATE_LIMITED' && error.retryAfterSeconds) {
      return t('auth.errors.RATE_LIMITED_WAIT', {
        minutes: Math.max(1, Math.ceil(error.retryAfterSeconds / 60)),
      });
    }
    if (error.kind === 'network') return t('auth.errors.NETWORK');
    return t(`auth.errors.${error.code}`, { defaultValue: t('auth.errors.GENERIC') });
  }
  return t('auth.errors.GENERIC');
}

/** Message for one field from a 422 response, if any. */
export function fieldError(t: TFunction, error: unknown, field: string): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const found = error.fieldErrors.find((e) => e.field === field);
  return found ? t(`auth.fields.${found.code}`, { defaultValue: found.message }) : undefined;
}
