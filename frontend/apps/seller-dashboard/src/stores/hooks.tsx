import { useTranslation } from '@telecart/i18n';
import { Alert, ErrorMessage } from '@telecart/ui';
import { errorText } from '../auth/errors';
import { ReauthenticationPrompt } from '../auth/SecurityPage';
import type { Action } from './actions';

/** Error, success notice and (when needed) the password prompt of an {@link useAction}. */
export function ActionFeedback({ action }: { action: Action }) {
  const { t } = useTranslation();
  return (
    <>
      {action.error ? <ErrorMessage title={errorText(t, action.error)} /> : null}
      {action.notice ? <Alert tone="success" title={action.notice} /> : null}
      {action.retry ? (
        <ReauthenticationPrompt
          onDone={async () => {
            const pending = action.retry;
            action.clearRetry();
            try {
              await pending?.();
            } catch (e) {
              action.setError(e);
            }
          }}
          onCancel={action.clearRetry}
        />
      ) : null}
    </>
  );
}
