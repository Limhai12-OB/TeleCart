import { ErrorMessage, LoadingIndicator, StatusBadge } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import { useCustomer } from './useCustomer';

export function CustomerStatus() {
  const { t } = useTranslation();
  const { status, profile, errorCode } = useCustomer();
  switch (status) {
    case 'signing-in':
      return <LoadingIndicator label={t('customer.signingIn')} />;
    case 'signed-in':
      return (
        <p>
          <StatusBadge tone="success">
            {t('customer.signedIn', { name: profile?.displayName ?? '' })}
          </StatusBadge>
        </p>
      );
    case 'failed':
      return (
        <ErrorMessage title={t('customer.failedTitle')}>
          <p>
            {t(`customer.errors.${errorCode ?? 'GENERIC'}`, { defaultValue: t('customer.errors.GENERIC') })}
          </p>
        </ErrorMessage>
      );
    default:
      return <p className="app-muted">{t('customer.guest')}</p>;
  }
}
