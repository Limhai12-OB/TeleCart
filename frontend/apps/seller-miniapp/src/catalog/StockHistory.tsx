import { useState } from 'react';
import { History } from 'lucide-react';
import { Button, EmptyState, List, ListRow, ListSkeleton } from '@telecart/ui';
import { formatDateTime, useTranslation } from '@telecart/i18n';
import type { InventoryMovement, InventoryMovementPage } from '@telecart/api-client';
import { api } from '../api';
import { LoadFailed } from '../shared';
import { useLoad } from '../lib';
import { StoreGate } from '../stores/StoreGate';
import { localized, optionName, signed, useLang } from './logic';

/**
 * SM-12 stock history (PROMPT-014C, D-17): every change in the insert-only ledger with the product's
 * current name, newest first, a page at a time. Read-only: history is never edited.
 */
function HistoryFor({ storeId }: { storeId: string }) {
  const { t, i18n } = useTranslation();
  const lang = useLang();
  const first = useLoad(() => api.seller.movements(storeId), `movements:${storeId}`);
  const [more, setMore] = useState<{ items: InventoryMovement[]; next?: string | null }>({ items: [] });
  const [loading, setLoading] = useState(false);
  const next = more.next === undefined ? first.data?.nextCursor : more.next;
  const items = [...(first.data?.items ?? []), ...more.items];
  const loadMore = async () => {
    if (!next || loading) return;
    setLoading(true);
    try {
      const page: InventoryMovementPage = await api.seller.movements(storeId, undefined, next);
      setMore((m) => ({ items: [...m.items, ...page.items], next: page.nextCursor ?? null }));
    } catch {
      // The button stays; the seller can try again.
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="mini-stack">
      <section className="mini-intro">
        <span className="mini-intro__icon" aria-hidden="true">
          <History size={24} />
        </span>
        <h1>{t('catalog.history.title')}</h1>
        <p>{t('catalog.history.text')}</p>
      </section>
      {first.failed ? (
        <LoadFailed onRetry={first.reload} />
      ) : !first.data ? (
        <ListSkeleton label={t('catalog.stock.loading')} rows={4} />
      ) : items.length === 0 ? (
        <EmptyState icon={History} title={t('catalog.history.empty')} />
      ) : (
        <>
          <List label={t('catalog.history.title')}>
            {items.map((m) => {
              const values = optionName(m.attributeValues, lang);
              return (
                <ListRow
                  key={m.movementId}
                  title={`${localized(m.productName, lang) || m.skuCode}${values ? ` — ${values}` : ''}`}
                  meta={
                    <>
                      <span>
                        {t(`catalog.history.type.${m.type}`, {
                          defaultValue: t('catalog.history.type.OTHER'),
                        })}
                      </span>
                      <span>{` · ${formatDateTime(m.occurredAt, i18n.language)}`}</span>
                      {m.reason ? <span>{` · ${m.reason}`}</span> : null}
                    </>
                  }
                  trailing={
                    <span className="mini-delta">
                      <strong>{Number(m.onHandDelta) === 0 ? '0' : signed(m.onHandDelta)}</strong>
                      <small>{t('catalog.history.after', { count: m.onHandAfter })}</small>
                    </span>
                  }
                />
              );
            })}
          </List>
          {next ? (
            <Button variant="secondary" block loading={loading} onClick={() => void loadMore()}>
              {t('catalog.products.more')}
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}

export function StockHistory() {
  return <StoreGate>{(storeId) => <HistoryFor storeId={storeId} />}</StoreGate>;
}
