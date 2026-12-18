import { ApiError } from '@telecart/api-client';
import type { useTranslation } from '@telecart/i18n';

type TFunction = ReturnType<typeof useTranslation>['t'];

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
