import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Package, Plus, Search } from 'lucide-react';
import type { CategoryList, SellerProduct, SellerProductPage, Store } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  DataTable,
  EmptyState,
  ErrorMessage,
  LoadingIndicator,
  Pagination,
  Select,
  StatusBadge,
  TextField,
  Toolbar,
  toneFor,
  type DataColumn,
} from '@telecart/ui';
import { api } from '../../api';
import { useAuth } from '../../auth/useAuth';
import { localized } from '../actions';
import { catalogError, moneyText } from './format';

/** SCR-SEL-018 product list (FR-CAT-014): server-side search, filters, stable sort and cursor pages. */
export function ProductsTab({ store }: { store: Store }) {
  const { t, i18n } = useTranslation();
  const { handleAuthError } = useAuth();
  const [query, setQuery] = useState({ q: '', categoryId: '', status: '', availability: '', sort: 'NEWEST' });
  const [search, setSearch] = useState('');
  const [cursors, setCursors] = useState<string[]>([]);
  const [result, setResult] = useState<{ key: string; page?: SellerProductPage; error?: unknown } | null>(
    null,
  );
  const [categories, setCategories] = useState<CategoryList['items']>([]);
  const cursor = cursors[cursors.length - 1];
  // Results are keyed by their request, so a stale page is never shown as current.
  const key = JSON.stringify({ ...query, cursor });
  const current = result?.key === key ? result : null;
  const page = current?.page ?? null;
  const error = current?.error ?? null;

  useEffect(() => {
    api.seller
      .categories(store.storeId)
      .then((c) => setCategories(c.items))
      .catch(() => setCategories([]));
  }, [store.storeId]);

  useEffect(() => {
    let active = true;
    api.seller
      .products(store.storeId, { ...query, cursor, limit: 20 })
      .then((p) => active && setResult({ key, page: p }))
      .catch((e: unknown) => {
        if (active && !handleAuthError(e)) setResult({ key, error: e });
      });
    return () => {
      active = false;
    };
  }, [store.storeId, query, cursor, key, handleAuthError]);

  // Debounced search: the server searches names and SKU codes.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search.trim() !== query.q) {
        setCursors([]);
        setQuery((q) => ({ ...q, q: search.trim() }));
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [search, query.q]);

  const set = (key: keyof typeof query) => (e: { target: { value: string } }) => {
    setCursors([]);
    setQuery({ ...query, [key]: e.target.value });
  };
  const base = `/stores/${store.storeId}`;
  const filtered = !!(query.q || query.categoryId || query.status || query.availability);
  const name = (p: SellerProduct) => localized(p.name, i18n.language);
  const columns: DataColumn<SellerProduct>[] = [
    {
      key: 'product',
      header: t('catalog.columns.product'),
      render: (p) => (
        <span className="tc-cell-product">
          {p.images?.[0]?.thumbnailUrl ? (
            <img className="tc-thumb" src={p.images[0].thumbnailUrl} alt="" loading="lazy" />
          ) : (
            <span className="tc-thumb" aria-hidden="true" />
          )}
          <span className="tc-cell-product__text">
            <Link to={`${base}/products/${p.productId}`}>{name(p)}</Link>
            <span className="tc-cell-product__meta">
              {p.type === 'SIMPLE' && p.variants[0]
                ? p.variants[0].skuCode
                : t('catalog.skuCount', { count: p.variants.length })}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: 'status',
      header: t('catalog.columns.status'),
      render: (p) => (
        <StatusBadge tone={toneFor(p.status)}>
          {p.moderationHidden ? t('catalog.moderated') : t(`catalog.status.${p.status}`)}
        </StatusBadge>
      ),
    },
    {
      key: 'price',
      header: t('catalog.columns.price'),
      numeric: true,
      render: (p) => moneyText(p.basePrice),
    },
    {
      key: 'stock',
      header: t('catalog.columns.stock'),
      render: (p) => (
        <span className="dash-inline">
          <StatusBadge tone={toneFor(p.availability ?? 'OUT_OF_STOCK')}>
            {t(`catalog.availability.${p.availability ?? 'OUT_OF_STOCK'}`)}
          </StatusBadge>
          <span>{p.availableQuantity ?? 0}</span>
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('catalog.columns.actions'),
      render: (p) => (
        <Link className="tc-button tc-button--secondary tc-button--sm" to={`${base}/products/${p.productId}`}>
          {t('catalog.edit')}
          <span className="tc-visually-hidden"> {name(p)}</span>
        </Link>
      ),
    },
  ];

  return (
    <div className="tc-stack tc-stack--lg">
      <div className="dash-section-head">
        <p className="app-muted">
          {page?.total !== undefined ? t('catalog.total', { count: page.total }) : null}
        </p>
        {store.status !== 'CLOSED' ? (
          <Link className="tc-button tc-button--primary" to={`${base}/products/new`}>
            <Plus size={18} aria-hidden="true" />
            {t('catalog.newProduct')}
          </Link>
        ) : null}
      </div>
      <Toolbar role="search">
        <TextField
          label={t('catalog.search')}
          type="search"
          leadingIcon={Search}
          value={search}
          maxLength={100}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          label={t('catalog.filterStatus')}
          value={query.status}
          onChange={set('status')}
          options={[
            { value: '', label: t('catalog.allActive') },
            ...(['DRAFT', 'ACTIVE', 'HIDDEN', 'ARCHIVED'] as const).map((s) => ({
              value: s,
              label: t(`catalog.status.${s}`),
            })),
          ]}
        />
        <Select
          label={t('catalog.filterCategory')}
          value={query.categoryId}
          onChange={set('categoryId')}
          options={[
            { value: '', label: t('catalog.all') },
            ...categories.map((c) => ({
              value: c.categoryId,
              label: `${c.parentId ? '— ' : ''}${localized(c.name, i18n.language)}`,
            })),
          ]}
        />
        <Select
          label={t('catalog.filterAvailability')}
          value={query.availability}
          onChange={set('availability')}
          options={[
            { value: '', label: t('catalog.all') },
            ...(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'] as const).map((s) => ({
              value: s,
              label: t(`catalog.availability.${s}`),
            })),
          ]}
        />
        <Select
          label={t('catalog.sort')}
          value={query.sort}
          onChange={set('sort')}
          options={(['NEWEST', 'OLDEST', 'NAME', 'PRICE_ASC', 'PRICE_DESC'] as const).map((s) => ({
            value: s,
            label: t(`catalog.sorts.${s}`),
          }))}
        />
      </Toolbar>
      {error ? <ErrorMessage title={catalogError(t, error)} /> : null}
      {!page && !error ? <LoadingIndicator label={t('auth.common.loading')} /> : null}
      {page ? (
        <DataTable
          caption={t('catalog.tableCaption')}
          columns={columns}
          rows={page.items}
          rowKey={(p) => p.productId}
          empty={
            <EmptyState icon={Package} title={filtered ? t('catalog.noMatch') : t('catalog.empty')}>
              {!filtered ? <p className="app-muted">{t('catalog.emptyText')}</p> : null}
            </EmptyState>
          }
        />
      ) : null}
      {page && (cursors.length > 0 || page.nextCursor) ? (
        <Pagination
          label={t('catalog.pagination')}
          pageLabel={t('catalog.page', { page: cursors.length + 1 })}
          previousLabel={t('catalog.previous')}
          nextLabel={t('catalog.next')}
          hasPrevious={cursors.length > 0}
          hasNext={!!page.nextCursor}
          onPrevious={() => setCursors(cursors.slice(0, -1))}
          onNext={() => page.nextCursor && setCursors([...cursors, page.nextCursor])}
        />
      ) : null}
    </div>
  );
}
