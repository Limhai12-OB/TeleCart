import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Package, Plus } from 'lucide-react';
import {
  Button,
  ChipGroup,
  EmptyState,
  List,
  ListRow,
  ListSkeleton,
  SearchField,
  Select,
} from '@telecart/ui';
import { useTranslation } from '@telecart/i18n';
import type { ProductQuery, SellerProduct, SellerProductPage } from '@telecart/api-client';
import { api } from '../api';
import { LoadFailed } from '../shared';
import { useLoad } from '../lib';
import { StoreGate } from '../stores/StoreGate';
import { ProductStatusBadge } from './common';
import { localized, priceText, useLang, useMediaUrl } from './logic';

type Status = 'ALL' | 'ACTIVE' | 'DRAFT' | 'HIDDEN' | 'ARCHIVED';
type Stock = '' | 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
const PAGE = 20;

/** Waits until typing pauses, so each key press does not start a request. */
function useSettled(value: string, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}

/**
 * SM-06 products (PROMPT-014C): one column of rows, searched and filtered on the server, loaded a page
 * at a time. A change of store, search or filter starts again from the first page; answers of an
 * older query are ignored (useLoad keys).
 */
function ProductsFor({ storeId }: { storeId: string }) {
  const { t } = useTranslation();
  const lang = useLang();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<Status>('ALL');
  const [stock, setStock] = useState<Stock>('');
  const [category, setCategory] = useState('');
  const q = useSettled(search.trim());
  const categories = useLoad(() => api.seller.categories(storeId), `categories:${storeId}`);
  const query: ProductQuery = {
    q: q || undefined,
    status: status === 'ALL' ? undefined : status,
    availability: stock || undefined,
    categoryId: category || undefined,
    limit: PAGE,
  };
  const key = `products:${storeId}:${JSON.stringify(query)}`;
  const first = useLoad(() => api.seller.products(storeId, query), key);
  const [more, setMore] = useState<{ key: string; items: SellerProduct[]; next?: string | null }>({
    key,
    items: [],
  });
  const [loadingMore, setLoadingMore] = useState(false);
  const extra = more.key === key ? more : { key, items: [], next: undefined };
  const next = extra.next === undefined ? first.data?.nextCursor : extra.next;
  const items = [...(first.data?.items ?? []), ...extra.items];

  const loadMore = async () => {
    if (!next || loadingMore) return;
    setLoadingMore(true);
    try {
      const page: SellerProductPage = await api.seller.products(storeId, { ...query, cursor: next });
      setMore((m) => {
        const base = m.key === key ? m.items : [];
        return { key, items: [...base, ...page.items], next: page.nextCursor ?? null };
      });
    } catch {
      // The button stays; the seller can try again.
    } finally {
      setLoadingMore(false);
    }
  };

  const filtered = q !== '' || status !== 'ALL' || stock !== '' || category !== '';
  const categoryOptions = [
    { value: '', label: t('catalog.filters.allCategories') },
    ...(categories.data?.items ?? []).map((c) => ({
      value: c.categoryId,
      label: c.parentId ? `— ${localized(c.name, lang)}` : localized(c.name, lang),
    })),
  ];

  return (
    <div className="mini-stack">
      <div className="mini-page-head">
        <h1>{t('catalog.products.title')}</h1>
        <Link className="tc-button tc-button--primary tc-button--sm" to="/products/new">
          <Plus size={16} aria-hidden="true" /> {t('catalog.products.add')}
        </Link>
      </div>
      <SearchField
        label={t('catalog.products.search')}
        clearLabel={t('catalog.filters.clear')}
        value={search}
        onChange={setSearch}
        maxLength={100}
      />
      <ChipGroup<Status>
        label={t('catalog.filters.status')}
        value={status}
        onChange={setStatus}
        options={(['ALL', 'ACTIVE', 'DRAFT', 'HIDDEN', 'ARCHIVED'] as const).map((s) => ({
          value: s,
          label: t(`catalog.filters.${s}`),
        }))}
      />
      <div className="mini-filter-row">
        <Select
          label={t('catalog.filters.category')}
          value={category}
          onChange={(e) => setCategory(e.currentTarget.value)}
          options={categoryOptions}
        />
        <Select
          label={t('catalog.filters.stock')}
          value={stock}
          onChange={(e) => setStock(e.currentTarget.value as Stock)}
          options={(['', 'IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'] as const).map((s) => ({
            value: s,
            label: t(`catalog.availability.${s || 'ALL'}`),
          }))}
        />
      </div>
      {first.failed ? (
        <LoadFailed onRetry={first.reload} />
      ) : !first.data ? (
        <ListSkeleton label={t('catalog.products.loading')} rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Package}
          title={filtered ? t('catalog.products.noMatch') : t('catalog.products.emptyTitle')}
          action={
            filtered ? undefined : (
              <Link className="tc-button tc-button--primary" to="/products/new">
                {t('catalog.products.addFirst')}
              </Link>
            )
          }
        >
          <p>{filtered ? t('catalog.products.noMatchText') : t('catalog.products.emptyText')}</p>
        </EmptyState>
      ) : (
        <>
          <p className="mini-muted" aria-live="polite">
            {t('catalog.products.count', { count: first.data.total ?? items.length })}
          </p>
          <List label={t('catalog.products.title')}>
            {items.map((p) => (
              <ProductRow key={p.productId} product={p} />
            ))}
          </List>
          {next ? (
            <Button variant="secondary" block loading={loadingMore} onClick={() => void loadMore()}>
              {t('catalog.products.more')}
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}

export function Products() {
  return <StoreGate>{(storeId) => <ProductsFor storeId={storeId} />}</StoreGate>;
}

/** One product row with its first photo (seller media route) or the branded placeholder. */
function ProductRow({ product: p }: { product: SellerProduct }) {
  const { t } = useTranslation();
  const lang = useLang();
  const path = p.images?.[0]?.thumbnailUrl ?? p.images?.[0]?.url;
  const photo = useMediaUrl(path);
  return (
    <ListRow
      title={localized(p.name, lang) || t('catalog.products.unnamed')}
      meta={
        <>
          <span>{priceText(p)}</span>
          <span>
            {' · '}
            {t(`catalog.availability.${p.availability ?? 'ALL'}`)}
            {p.availableQuantity !== undefined
              ? ` (${t('catalog.stock.available', { count: p.availableQuantity })})`
              : ''}
          </span>
        </>
      }
      {...(path ? { image: { src: photo } } : { icon: Package })}
      trailing={<ProductStatusBadge product={p} />}
      renderLink={(props) => <Link to={`/products/${p.productId}`} {...props} />}
    />
  );
}
