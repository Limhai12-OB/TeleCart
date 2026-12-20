import { useTranslation } from '@telecart/i18n';
import { Button, ErrorMessage, useReconnect } from '@telecart/ui';

/**
 * A failed page load: what happened and a way to try again (every page keeps its own heading). It
 * also tries again by itself when the browser's connection comes back.
 */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useTranslation();
  useReconnect(onRetry);
  return (
    <ErrorMessage
      title={message}
      action={
        <Button variant="secondary" onClick={onRetry}>
          {t('auth.common.retry')}
        </Button>
      }
    />
  );
}
