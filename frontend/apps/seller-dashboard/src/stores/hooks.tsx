import { useTranslation } from '@telecart/i18n';
import { Alert, ErrorMessage } from '@telecart/ui';
import { errorText } from '../auth/errors';
import { ReauthenticationPrompt } from '../auth/ReauthenticationPrompt';
import type { Action } from './actions';

/** Error, success notice and (when needed) the password prompt of an {@link useAction}. */
export function ActionFeedback({ action }: { action: Action }) {
  const { t } = useTranslation();
  const { pending } = action;
  return (
    <>
      {action.error ? <ErrorMessage title={errorText(t, action.error)} /> : null}
      {action.notice ? <Alert tone="success" title={action.notice} /> : null}
      {pending ? (
        <ReauthenticationPrompt
          label={pending.label}
          onDone={() => action.confirm(pending)}
          onCancel={action.cancel}
        />
      ) : null}
    </>
  );
}
