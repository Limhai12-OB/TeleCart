import { useTranslation } from '@telecart/i18n';
import { Alert, ErrorMessage } from '@telecart/ui';
import { errorText } from '../auth/errors';
import { MfaForm } from '../auth/pages';
import type { AdminAction } from './useAdminAction';

export function AdminFeedback({ action }: { action: AdminAction }) {
  const { t } = useTranslation();
  return (
    <>
      {action.error ? <ErrorMessage title={errorText(t, action.error)} /> : null}
      {action.notice ? <Alert tone="success" title={action.notice} /> : null}
      {action.pending ? (
        <section className="tc-dialog tc-stack" aria-labelledby="admin-stepup-title">
          <h3 id="admin-stepup-title">{t('stepUp.title')}</h3>
          <MfaForm
            compact
            onVerified={() => {
              const retry = action.pending;
              action.clearPending();
              void retry?.().catch((e: unknown) => action.setError(e));
            }}
          />
        </section>
      ) : null}
    </>
  );
}
