import { useTranslation } from '@telecart/i18n';
import { Button, ErrorMessage } from '@telecart/ui';

/** A failed page load: what happened and a way to try again (every page keeps its own heading). */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useTranslation();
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
