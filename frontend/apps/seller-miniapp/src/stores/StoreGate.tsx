import { Link } from 'react-router';
import { Store as StoreIcon } from 'lucide-react';
import { EmptyState, LoadingIndicator } from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import { LoadFailed } from '../shared';
import { useStores } from './storeState';

/**
 * Store screens work on the current store only. The screen is keyed by the store id, so switching
 * stores discards every form and pending answer of the previous store.
 */
export function StoreGate({ children }: { children: (storeId: string) => React.ReactNode }) {
  const { t } = useTranslation();
  const { stores, current, failed, reload } = useStores();
  if (failed) return <LoadFailed onRetry={reload} />;
  if (!stores) return <LoadingIndicator label={t('dashboard.loading')} />;
  if (!current) {
    return (
      <EmptyState
        headingLevel={1}
        icon={StoreIcon}
        title={t('dashboard.emptyTitle')}
        action={
          <Link className="tc-button tc-button--primary" to="/stores/new">
            {t('dashboard.create')}
          </Link>
        }
      />
    );
  }
  return <div key={current.storeId}>{children(current.storeId)}</div>;
}
