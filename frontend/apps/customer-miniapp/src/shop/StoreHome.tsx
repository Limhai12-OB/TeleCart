import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { ChevronRight, Info, Package, RefreshCw, SearchX } from 'lucide-react';
import type { Category, ProductSummary } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Button,
  ChipGroup,
  EmptyState,
  ErrorMessage,
  ListSkeleton,
  SearchField,
  useReconnect,
} from '@telecart/ui';
import { api } from '../api';
import { money, pick, shopPath, useShop } from './logic';

const PAGE = 20;

/** CM-02 (FR-SHOP-002 to FR-SHOP-006, FR-SHOP-009): store header, search, categories and product grid. */
export function StoreHome() {
  const { t, i18n } = useTranslation();
  const { slug, store } = useShop();
  const location = useLocation();
  // Filters live in the address, so going back from a product restores them.
  const [params] = useSearchParams();
  const q = params.get('q') ?? '';
  const categoryId = params.get('c') ?? '';
  const inStock = params.get('stock') === '1';
  const [typed, setTyped] = useState(q);
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [attempt, setAttempt] = useState(0);
  // A list remembers the filters it was loaded for; with other filters it counts as loading, so an
  // older, slower answer never replaces a newer one.
  const listKey = JSON.stringify([slug, q, categoryId, inStock, attempt]);
  const [list, setList] = useState<{
    key: string;
    items: ProductSummary[];
    next: string | null;
    failed: boolean;
  } | null>(null);
  const [moreState, setMoreState] = useState<'idle' | 'busy' | 'error'>('idle');
  const request = useRef(0);
  const mine = list?.key === listKey ? list : null;
  const items = mine?.items ?? [];
  const next = mine?.next ?? null;
  const state: 'loading' | 'ready' | 'error' | 'more' = !mine
    ? 'loading'
    : mine.failed || moreState === 'error'
      ? 'error'
      : moreState === 'busy'
        ? 'more'
        : 'ready';

  // Filter changes start from the newest address, never from the copy a delayed callback captured
  // (react-router's functional update reads the parameters of the render that created it, so a
  // search typed right after choosing "All" could bring the old category back).
  const navigate = useNavigate();
  const latest = useRef(location.search);
  useLayoutEffect(() => {
    latest.current = location.search;
  }, [location.search]);
  const update = (changes: Record<string, string | null>) => {
    const out = new URLSearchParams(latest.current);
    for (const [k, v] of Object.entries(changes)) {
      if (v) out.set(k, v);
      else out.delete(k);
    }
    const search = out.toString();
    latest.current = search ? `?${search}` : '';
    void navigate({ search: latest.current }, { replace: true });
  };

  // Search waits for a short pause in typing.
  useEffect(() => {
    if (typed === q) return undefined;
    const timer = setTimeout(() => update({ q: typed.trim() ? typed.slice(0, 100) : null }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);

  useEffect(() => {
    let active = true;
    api.public
      .categories(slug)
      .then((c) => active && setCategories(c.items))
      .catch(() => active && setCategories([]));
    return () => {
      active = false;
    };
  }, [slug, attempt]);

  const query = {
    q: q || undefined,
    categoryId: categoryId || undefined,
    inStock: inStock || undefined,
    limit: PAGE,
  };
  useEffect(() => {
    const id = ++request.current;
    api.public
      .products(slug, query)
      .then((page) => {
        if (id !== request.current) return;
        setMoreState('idle');
        setList({ key: listKey, items: page.items, next: page.nextCursor ?? null, failed: false });
      })
      .catch(() => {
        if (id !== request.current) return;
        setMoreState('idle');
        setList({ key: listKey, items: [], next: null, failed: true });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listKey]);

  useReconnect(() => {
    if (state === 'error') retryList();
  });

  function retryList() {
    if (mine && !mine.failed && moreState === 'error') more();
    else setAttempt((n) => n + 1);
  }

  function more() {
    if (!next || !mine) return;
    const id = ++request.current;
    setMoreState('busy');
    api.public
      .products(slug, { ...query, cursor: next })
      .then((page) => {
        if (id !== request.current) return;
        setMoreState('idle');
        setList((l) =>
          l && l.key === listKey
            ? { ...l, items: [...l.items, ...page.items], next: page.nextCursor ?? null }
            : l,
        );
      })
      .catch(() => {
        if (id === request.current) setMoreState('error');
      });
  }

  const top = (categories ?? []).filter((c) => !c.parentId);
  const selected = (categories ?? []).find((c) => c.categoryId === categoryId);
  const parentId = selected?.parentId ?? (selected ? selected.categoryId : '');
  const children = (categories ?? []).filter((c) => parentId && c.parentId === parentId);
  const filtered = !!(q || categoryId || inStock);
  const back = { from: `${location.pathname}${location.search}` };

  return (
    <>
      <section
        className="mini-card mini-shop"
        style={store.themeColor ? { boxShadow: `inset 0 4px 0 ${store.themeColor}` } : undefined}
        aria-labelledby="shop-title"
      >
        {store.bannerUrl ? <img className="mini-shop__banner" src={store.bannerUrl} alt="" /> : null}
        <div className="mini-shop__head">
          {store.logoUrl ? (
            <img className="mini-shop__logo" src={store.logoUrl} alt={t('shop.logo', { name: store.name })} />
          ) : (
            <span className="mini-shop__placeholder" aria-hidden="true">
              {store.name.trim().charAt(0).toUpperCase()}
            </span>
          )}
          <div>
            <h1 id="shop-title" className="mini-section-title">
              {store.name}
            </h1>
            <p className="mini-muted">{store.attribution}</p>
          </div>
        </div>
        {store.description ? <p>{store.description}</p> : null}
        <Link className="mini-link-row" to={shopPath(slug, '/info')}>
          <Info size={18} aria-hidden="true" />
          <span>{t('shop015.home.info')}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      </section>

      {store.acceptingOrders ? null : (
        <section className="mini-note" aria-live="polite">
          <Info size={20} aria-hidden="true" />
          <div>
            <h2 className="mini-note__title">
              {store.status === 'PAUSED' ? t('shop.pausedTitle') : t('order016.home.notTakingTitle')}
            </h2>
            <p>{store.status === 'PAUSED' ? t('shop.pausedText') : t('order016.home.notTakingText')}</p>
          </div>
        </section>
      )}

      <section className="mini-catalog" aria-labelledby="catalog-title">
        <h2 id="catalog-title" className="tc-visually-hidden">
          {t('shop015.home.products')}
        </h2>
        <SearchField
          label={t('shop015.home.search')}
          value={typed}
          onChange={setTyped}
          clearLabel={t('shop015.home.clearSearch')}
          maxLength={100}
        />
        {top.length ? (
          <ChipGroup
            label={t('shop015.home.categories')}
            value={parentId || 'ALL'}
            options={[
              { value: 'ALL', label: t('shop015.home.all') },
              ...top.map((c) => ({ value: c.categoryId, label: pick(c.name, i18n.language) })),
            ]}
            onChange={(v) => update({ c: v === 'ALL' ? null : v })}
          />
        ) : null}
        {children.length ? (
          <ChipGroup
            label={t('shop015.home.subcategories')}
            value={selected?.parentId ? selected.categoryId : 'ALL'}
            options={[
              {
                value: 'ALL',
                label: t('shop015.home.allIn', {
                  name: pick(
                    selected?.parentId ? top.find((c) => c.categoryId === parentId)?.name : selected?.name,
                    i18n.language,
                  ),
                }),
              },
              ...children.map((c) => ({ value: c.categoryId, label: pick(c.name, i18n.language) })),
            ]}
            onChange={(v) => update({ c: v === 'ALL' ? parentId : v })}
          />
        ) : null}
        <ChipGroup
          label={t('shop015.home.availability')}
          value={inStock ? 'IN_STOCK' : 'ALL'}
          options={[
            { value: 'ALL', label: t('shop015.home.allProducts') },
            { value: 'IN_STOCK', label: t('shop015.home.inStockOnly') },
          ]}
          onChange={(v) => update({ stock: v === 'IN_STOCK' ? '1' : null })}
        />

        {state === 'loading' ? (
          <ListSkeleton rows={4} label={t('shop015.home.loading')} />
        ) : state === 'error' && items.length === 0 ? (
          <ErrorMessage
            title={t('shop015.home.error')}
            action={
              <Button variant="secondary" size="sm" icon={RefreshCw} onClick={retryList}>
                {t('shop.retry')}
              </Button>
            }
          />
        ) : items.length === 0 ? (
          <div className="mini-card">
            <EmptyState
              icon={filtered ? SearchX : Package}
              title={filtered ? t('shop015.home.noResults') : t('shop015.home.empty')}
              action={
                filtered ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setTyped('');
                      update({ q: null, c: null, stock: null });
                    }}
                  >
                    {t('shop015.home.clearFilters')}
                  </Button>
                ) : undefined
              }
            >
              <p>{filtered ? t('shop015.home.noResultsText') : t('shop015.home.emptyText')}</p>
            </EmptyState>
          </div>
        ) : (
          <>
            <ul className="mini-grid" aria-label={t('shop015.home.products')}>
              {items.map((p) => (
                <li key={p.productId}>
                  <ProductCard product={p} slug={slug} state={back} />
                </li>
              ))}
            </ul>
            {state === 'error' ? (
              <ErrorMessage
                title={t('shop015.home.error')}
                action={
                  <Button variant="secondary" size="sm" onClick={more}>
                    {t('shop.retry')}
                  </Button>
                }
              />
            ) : next ? (
              <Button variant="secondary" onClick={more} loading={state === 'more'}>
                {t('shop015.home.more')}
              </Button>
            ) : null}
          </>
        )}
      </section>
    </>
  );
}

function ProductCard({
  product: p,
  slug,
  state,
}: {
  product: ProductSummary;
  slug: string;
  state: { from: string };
}) {
  const { t, i18n } = useTranslation();
  const name = pick(p.name, i18n.language);
  const [broken, setBroken] = useState(false);
  return (
    <Link className="mini-product" to={shopPath(slug, `/p/${p.productId}`)} state={state}>
      <span className="mini-product__media">
        {p.thumbnailUrl && !broken ? (
          <img src={p.thumbnailUrl} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
        ) : (
          <Package size={32} aria-hidden="true" />
        )}
      </span>
      <span className="mini-product__name">{name}</span>
      <span className="mini-product__price">
        {p.maxPrice ? t('shop015.price.from', { price: money(p.price) }) : money(p.price)}
      </span>
      <span className={p.available ? 'mini-product__stock' : 'mini-product__stock mini-product__stock--out'}>
        {!p.available
          ? t('shop015.stock.soldOut')
          : p.availableQuantity !== undefined
            ? t('shop015.stock.count', { count: p.availableQuantity })
            : t('shop015.stock.inStock')}
      </span>
    </Link>
  );
}
