import { RefreshCw, ShieldCheck, UserRound, X } from 'lucide-react';
import { Alert, Avatar, Button, Skeleton, StatusBadge } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import { useCustomer } from './useCustomer';

/** A failed sign-in, with its way out. Also shown on store pages, which have no identity card (AUD-17). */
export function SignInProblem() {
  const { status } = useCustomer();
  return status === 'failed' ? <CustomerStatus /> : null;
}

/** The customer's sign-in state on the home screen (validated identity only). */
export function CustomerStatus() {
  const { t } = useTranslation();
  const { status, profile, errorCode, retry, webApp } = useCustomer();
  switch (status) {
    case 'signing-in':
      return (
        <section className="mini-card mini-account" aria-busy="true">
          <Skeleton width={48} height={48} round />
          <div className="mini-account__text">
            <Skeleton width="60%" height={18} />
            <Skeleton width="40%" height={14} />
            <span className="tc-visually-hidden" role="status">
              {t('customer.signingIn')}
            </span>
          </div>
        </section>
      );
    case 'signed-in':
      return (
        <section className="mini-card mini-account" aria-labelledby="account-title">
          <Avatar name={profile?.displayName ?? null} size={48} />
          <div className="mini-account__text">
            <h2 id="account-title" className="mini-account__name">
              {profile?.displayName
                ? t('customer.greeting', { name: profile.displayName })
                : t('customer.greetingNoName')}
            </h2>
            <StatusBadge tone="success">{t('customer.verified')}</StatusBadge>
          </div>
          <ShieldCheck className="mini-account__shield" size={22} aria-hidden="true" />
        </section>
      );
    case 'failed': {
      const code = errorCode ?? 'GENERIC';
      const canRetry = code === 'NETWORK' || code === 'RATE_LIMITED';
      const canClose = !canRetry && typeof webApp?.close === 'function';
      return (
        <Alert
          tone={code === 'NETWORK' ? 'warning' : 'danger'}
          title={t(`customer.failedTitle.${code}`, { defaultValue: t('customer.failedTitle.GENERIC') })}
          action={
            canRetry ? (
              <Button variant="secondary" size="sm" icon={RefreshCw} onClick={retry}>
                {t('customer.retry')}
              </Button>
            ) : canClose ? (
              <Button variant="secondary" size="sm" icon={X} onClick={() => webApp?.close?.()}>
                {t('customer.close')}
              </Button>
            ) : undefined
          }
        >
          <p>{t(`customer.errors.${code}`, { defaultValue: t('customer.errors.GENERIC') })}</p>
        </Alert>
      );
    }
    default:
      return (
        <section className="mini-card mini-account" aria-labelledby="guest-title">
          <span className="mini-account__guest" aria-hidden="true">
            <UserRound size={24} />
          </span>
          <div className="mini-account__text">
            <h2 id="guest-title" className="mini-account__name">
              {t('customer.guestTitle')}
            </h2>
            <p className="mini-muted">{t('customer.guest')}</p>
          </div>
        </section>
      );
  }
}
