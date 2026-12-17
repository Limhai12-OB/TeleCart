import { useCallback, useEffect, useState } from 'react';
import { loadServiceState, type ServiceState } from '@telecart/api-client';
import { Button, ErrorMessage, LoadingIndicator, StatusBadge } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import { api } from './api';

/** Shows real connectivity to the backend via the public getPlatformStatus operation. */
export function ServiceStatus() {
  const { t } = useTranslation('common');
  const [service, setService] = useState<ServiceState>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void loadServiceState(api, controller.signal).then((next) => {
      if (!controller.signal.aborted) setService(next);
    });
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setService({ state: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  if (service.state === 'loading') return <LoadingIndicator label={t('status.checking')} />;
  if (service.state === 'unavailable') {
    return (
      <ErrorMessage
        title={t('status.unreachable')}
        reference={
          service.error.correlationId ? t('status.reference', { id: service.error.correlationId }) : undefined
        }
        action={
          <Button variant="secondary" onClick={retry}>
            {t('status.retry')}
          </Button>
        }
      />
    );
  }
  return (
    <p data-testid="service-status">
      <StatusBadge tone={service.status.maintenanceScheduled ? 'warning' : 'success'}>
        {service.status.maintenanceScheduled ? t('status.maintenance') : t('status.connected')}
      </StatusBadge>
    </p>
  );
}
