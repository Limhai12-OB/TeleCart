import { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { Button, PageHeader, StatusBadge } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import { AdminFeedback } from '../admin/hooks';
import { useAdminAction } from '../admin/useAdminAction';
import { api } from '../api';
import { RecoveryCodesNotice } from './pages';
import { useAdminAuth } from './useAdminAuth';

/**
 * New recovery codes are shown once. The request goes through `useAdminAction`, so leaving the page
 * or cancelling the code prompt never creates codes that nobody sees (S-2).
 */
export function AdminSecurityPage() {
  const { t } = useTranslation();
  const { state } = useAdminAuth();
  const action = useAdminAction();
  const [codes, setCodes] = useState<string[] | null>(null);

  const regenerate = () =>
    void action.run(
      'recovery-codes',
      async () => setCodes((await api.admin.regenerateRecoveryCodes()).recoveryCodes),
      { label: t('auth.security.stepUp') },
    );

  if (codes) {
    return (
      <div className="admin-codes-page">
        <RecoveryCodesNotice codes={codes} onDone={() => setCodes(null)} />
      </div>
    );
  }
  const remaining = state?.recoveryCodesRemaining ?? 0;
  return (
    <div className="tc-stack tc-stack--lg">
      <PageHeader title={t('auth.security.title')} description={t('auth.security.description')} />
      <AdminFeedback action={action} />
      <ul className="admin-settings">
        <li>
          <span className="admin-settings__icon admin-settings__icon--on" aria-hidden="true">
            <ShieldCheck size={20} />
          </span>
          <div className="admin-settings__text">
            <h2>{t('auth.security.mfaTitle')}</h2>
            <p className="app-muted">{t('auth.security.mfaText')}</p>
          </div>
          <StatusBadge tone="success">{t('auth.security.mfaOn')}</StatusBadge>
        </li>
        <li>
          <span className="admin-settings__icon" aria-hidden="true">
            <KeyRound size={20} />
          </span>
          <div className="admin-settings__text">
            <h2>{t('auth.security.recoveryCodes')}</h2>
            <p>
              <StatusBadge tone={remaining <= 3 ? 'warning' : 'neutral'}>
                {t('auth.security.remaining', { count: remaining })}
              </StatusBadge>
            </p>
          </div>
          {action.pending ? null : (
            <Button variant="secondary" loading={action.locked} onClick={regenerate}>
              {t('auth.security.regenerate')}
            </Button>
          )}
        </li>
      </ul>
    </div>
  );
}
