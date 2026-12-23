import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Boxes, History, Package } from 'lucide-react';
import {
  Alert,
  Button,
  ChipGroup,
  Dialog,
  EmptyState,
  List,
  ListRow,
  ListSkeleton,
  SearchField,
  Select,
  TextField,
} from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { InventoryBalance, InventoryPage, InventoryQuery } from '@telecart/api-client';
import { api } from '../api';
import { ActionResult, LoadFailed } from '../shared';
import { useAction, useLoad } from '../lib';
import { StoreGate } from '../stores/StoreGate';
import {
  adjustmentFor,
  balanceName,
  MAX_QUANTITY,
  onHandAfter,
  useLang,
  useMediaUrl,
  type Change,
} from './logic';

type Filter = 'ALL' | 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
const CHANGES: Change[] = ['RESTOCK', 'EXTERNAL_SALE', 'DAMAGED', 'LOST', 'COUNT'];
const PAGE = 25;

function StockDialog({
  storeId,
  balance,
  onClose,
  onSaved,
}: {
  storeId: string;
  balance: InventoryBalance;
  onClose: () => void;
  onSaved: (b: InventoryBalance) => void;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const action = useAction();
  const [change, setChange] = useState<Change>('RESTOCK');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const n = quantity === '' ? null : Number(quantity);
  const after = n === null ? null : onHandAfter(change, n, balance);
  const below = after !== null && after < balance.reserved;
  const needsReason = change === 'DAMAGED' || change === 'LOST';
  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (action.running) return;
    if (n === null || n > MAX_QUANTITY || (change !== 'COUNT' && n === 0)) {
      setError(t('catalog.stock.quantityRequired'));
      return;
    }
    if (change === 'COUNT' && n === balance.onHand) {
      setError(t('catalog.stock.noChange'));
      return;
    }
    if (needsReason && !reason.trim()) {
      setError(t('catalog.stock.reasonRequired'));
      return;
    }
    setError(null);
    // A restock and a count need a reason on the server; the seller may leave it to the usual words.
    const note =
      reason.trim() ||
      (change === 'RESTOCK'
        ? t('catalog.stock.defaultRestock')
        : change === 'COUNT'
          ? t('catalog.stock.defaultCount')
          : '');
    const saved = await action.run('save', () =>
      api.seller.adjustStock(storeId, adjustmentFor(change, n, balance, note) as never),
    );
    if (saved) onSaved(saved);
  };
  return (
    <Dialog
      title={t('catalog.stock.changeTitle')}
      description={balanceName(balance, lang)}
      closeLabel={t('common.close')}
      onClose={onClose}
      footer={
        <Button block loading={action.busy === 'save'} disabled={below} onClick={() => void save()}>
          {t('catalog.stock.save')}
        </Button>
      }
    >
      <form className="mini-form" noValidate onSubmit={(e) => void save(e)}>
        <ActionResult action={action} />
        <p className="mini-muted">
          {t('catalog.stock.now', {
            onHand: balance.onHand,
            reserved: balance.reserved,
            available: balance.available,
          })}
        </p>
        <Select
          label={t('catalog.stock.what')}
          value={change}
          onChange={(e) => {
            setChange(e.currentTarget.value as Change);
            setError(null);
          }}
          options={CHANGES.map((c) => ({ value: c, label: t(`catalog.stock.change.${c}`) }))}
        />
        <TextField
          label={change === 'COUNT' ? t('catalog.stock.counted') : t('catalog.stock.quantity')}
          inputMode="numeric"
          required
          value={quantity}
          error={error ?? action.fields.quantityDelta}
          onChange={(e) => setQuantity(e.currentTarget.value.replace(/[^0-9]/g, '').slice(0, 7))}
        />
        <TextField
          label={t('catalog.stock.reason')}
          optionalLabel={needsReason ? undefined : t('common.optional')}
          required={needsReason}
          maxLength={500}
          placeholder={
            change === 'RESTOCK'
              ? t('catalog.stock.defaultRestock')
              : change === 'COUNT'
                ? t('catalog.stock.defaultCount')
                : undefined
          }
          value={reason}
          error={action.fields.reasonNote}
          onChange={(e) => setReason(e.currentTarget.value)}
        />
        {after !== null ? (
          <p aria-live="polite">
            {t('catalog.stock.after', { onHand: after, available: Math.max(after - balance.reserved, 0) })}
          </p>
        ) : null}
        {below ? (
          <Alert tone="warning" title={t('catalog.stock.belowReserved', { reserved: balance.reserved })} />
        ) : null}
      </form>
    </Dialog>
  );
}

function StockRow({ balance, onChange }: { balance: InventoryBalance; onChange: () => void }) {
  const { t } = useTranslation();
  const lang = useLang();
  const photo = useMediaUrl(balance.thumbnailUrl);
  return (
    <ListRow
      title={balanceName(balance, lang)}
      meta={
        <>
          <span>
            {t('catalog.stock.row', {
              onHand: balance.onHand,
              reserved: balance.reserved,
              available: balance.available,
            })}
          </span>
          <span>{` · ${t(`catalog.availability.${balance.availability ?? 'ALL'}`)}`}</span>
        </>
      }
      {...(balance.thumbnailUrl ? { image: { src: photo } } : { icon: Package })}
      trailing={
        <Button
          variant="secondary"
          size="sm"
          onClick={onChange}
          disabled={balance.productStatus === 'ARCHIVED'}
        >
          {t('catalog.stock.changeButton')}
        </Button>
      }
    />
  );
}

/**
 * SM-10 stock (PROMPT-014C): what is on the shelf, what open orders hold, and what customers can still
 * buy. Every change goes through the inventory ledger: never below zero or below reserved, applied once
 * when retried, recorded in the history (FR-INV-010 to -013). Bulk changes and alert thresholds stay
 * on their release plan.
 */
function StockFor({ storeId }: { storeId: string }) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const productId = params.get('product') ?? undefined;
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');
  const [editing, setEditing] = useState<InventoryBalance | null>(null);
  const query: InventoryQuery = {
    q: search.trim() || undefined,
    availability: filter === 'ALL' ? undefined : filter,
    productId,
    limit: PAGE,
  };
  const key = `stock:${storeId}:${JSON.stringify(query)}`;
  const first = useLoad(() => api.seller.inventory(storeId, query), key);
  const [more, setMore] = useState<{ key: string; items: InventoryBalance[]; next?: string | null }>({
    key,
    items: [],
  });
  const [changed, setChanged] = useState<Record<string, InventoryBalance>>({});
  const [loadingMore, setLoadingMore] = useState(false);
  const extra = more.key === key ? more : { key, items: [], next: undefined };
  const next = extra.next === undefined ? first.data?.nextCursor : extra.next;
  const items = [...(first.data?.items ?? []), ...extra.items].map((b) => changed[b.skuId] ?? b);
  const loadMore = async () => {
    if (!next || loadingMore) return;
    setLoadingMore(true);
    try {
      const page: InventoryPage = await api.seller.inventory(storeId, { ...query, cursor: next });
      setMore((m) => ({
        key,
        items: [...(m.key === key ? m.items : []), ...page.items],
        next: page.nextCursor ?? null,
      }));
    } catch {
      // The button stays; the seller can try again.
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="mini-stack">
      <div className="mini-page-head">
        <h1>{t('catalog.stock.title')}</h1>
        <Link className="tc-button tc-button--ghost tc-button--sm" to="/stock/history">
          <History size={16} aria-hidden="true" /> {t('catalog.stock.history')}
        </Link>
      </div>
      <p className="mini-muted">{t('catalog.stock.explain')}</p>
      {productId ? (
        <Button variant="ghost" size="sm" onClick={() => setParams({})}>
          {t('catalog.stock.showAll')}
        </Button>
      ) : (
        <SearchField
          label={t('catalog.stock.search')}
          clearLabel={t('catalog.filters.clear')}
          value={search}
          onChange={setSearch}
          maxLength={100}
        />
      )}
      <ChipGroup<Filter>
        label={t('catalog.filters.stock')}
        value={filter}
        onChange={setFilter}
        options={(['ALL', 'IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'] as const).map((f) => ({
          value: f,
          label: t(`catalog.availability.${f}`),
        }))}
      />
      {first.failed ? (
        <LoadFailed onRetry={first.reload} />
      ) : !first.data ? (
        <ListSkeleton label={t('catalog.stock.loading')} rows={4} />
      ) : items.length === 0 ? (
        <EmptyState icon={Boxes} title={t('catalog.stock.emptyTitle')}>
          <p>{t('catalog.stock.emptyText')}</p>
        </EmptyState>
      ) : (
        <>
          <List label={t('catalog.stock.title')}>
            {items.map((b) => (
              <StockRow key={b.skuId} balance={b} onChange={() => setEditing(b)} />
            ))}
          </List>
          {next ? (
            <Button variant="secondary" block loading={loadingMore} onClick={() => void loadMore()}>
              {t('catalog.products.more')}
            </Button>
          ) : null}
        </>
      )}
      {editing ? (
        <StockDialog
          storeId={storeId}
          balance={editing}
          onClose={() => setEditing(null)}
          onSaved={(b) => {
            setChanged((c) => ({ ...c, [b.skuId]: { ...editing, ...b } }));
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}

export function Stock() {
  return <StoreGate>{(storeId) => <StockFor storeId={storeId} />}</StoreGate>;
}
