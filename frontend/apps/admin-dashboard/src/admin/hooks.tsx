import { useTranslation } from '@telecart/i18n';
import { Alert, Button, ErrorMessage } from '@telecart/ui';
import { errorText } from '../auth/errors';
import { MfaForm } from '../auth/pages';
import type { AdminAction } from './useAdminAction';

export function AdminFeedback({ action }: { action: AdminAction }) {
  const { t } = useTranslation();
  const { pending } = action;
  return (
    <>
      {action.error ? <ErrorMessage title={errorText(t, action.error)} /> : null}
      {action.notice ? <Alert tone="success" title={action.notice} /> : null}
      {pending ? (
        <section className="tc-dialog tc-stack" aria-labelledby="admin-stepup-title">
          <h3 id="admin-stepup-title">{t('stepUp.title')}</h3>
          {pending.label ? <p>{pending.label}</p> : null}
          <MfaForm compact onVerified={() => action.confirm(pending)} />
          <Button variant="secondary" onClick={action.cancel}>
            {t('auth.common.cancel')}
          </Button>
        </section>
      ) : null}
    </>
  );
}
