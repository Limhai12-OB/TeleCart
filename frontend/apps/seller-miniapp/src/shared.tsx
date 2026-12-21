import type { ReactNode } from 'react';
import { Alert, Button } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import { closeTelegramApp } from '@telecart/telegram';
import { useSellerSession } from './sessionContext';
import type { useAction } from './lib';

/** A full-screen state with an optional way out (reopen, retry, close). */
export function StateScreen({
  title,
  text,
  tone = 'info',
  action,
}: {
  title: string;
  text: string;
  tone?: 'info' | 'warning' | 'danger';
  action?: ReactNode;
}) {
  return (
    <div className="mini-stack">
      <Alert tone={tone} title={title} action={action}>
        <p>{text}</p>
      </Alert>
    </div>
  );
}

export function ReopenButton() {
  const { t } = useTranslation();
  const { webApp } = useSellerSession();
  if (!webApp?.close) return null;
  return (
    <Button variant="secondary" onClick={() => closeTelegramApp(webApp)}>
      {t('start.reopen')}
    </Button>
  );
}

/** Result of an action: one live region, so screen readers hear success and failure. */
export function ActionResult({ action }: { action: ReturnType<typeof useAction> }) {
  const { t } = useTranslation();
  return (
    <div aria-live="polite">
      {action.error ? (
        <Alert tone="danger" title={t('errors.genericTitle')}>
          <p>{action.error}</p>
        </Alert>
      ) : action.done ? (
        <Alert tone="success" title={action.done} />
      ) : null}
    </div>
  );
}

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <Alert
      tone="warning"
      title={t('errors.loadTitle')}
      action={
        <Button variant="secondary" onClick={onRetry}>
          {t('start.retry')}
        </Button>
      }
    >
      <p>{t('errors.loadText')}</p>
    </Alert>
  );
}
