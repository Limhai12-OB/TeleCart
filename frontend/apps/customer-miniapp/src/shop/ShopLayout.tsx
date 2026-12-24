import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router';
import { ClipboardList, RefreshCw, ShoppingCart, Store } from 'lucide-react';
import { ApiError, type Cart, type PublicStore, type PublicStorePolicies } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { Button, EmptyState, LoadingIndicator, useReconnect } from '@telecart/ui';
import { api } from '../api';
import { useCustomer } from '../customer/useCustomer';
import { ShopContext, shopPath, type ShopState } from './logic';

/**
 * A store opened from its link (FR-SHOP-001, FR-STORE-020): loads the store once, shows CM-03 when it
 * is not readable, and provides the store, its policies and the customer's cart of this store to the
 * store screens. Changing store drops everything of the previous one (no stale cart or catalog).
 */
export function ShopLayout() {
  const { t, i18n } = useTranslation();
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const { status } = useCustomer();
  const signedIn = status === 'signed-in';
  const [attempt, setAttempt] = useState(0);
  const [cartAttempt, setCartAttempt] = useState(0);
  // Results remember which store (and attempt) they belong to; anything else counts as still loading,
  // so a previous store's data never shows under a new one.
  const key = `${slug}|${attempt}`;
  const [result, setResult] = useState<{
    key: string;
    state: 'ready' | 'missing' | 'error';
    store?: PublicStore;
    policies?: PublicStorePolicies | null;
    policiesFailed?: boolean;
  } | null>(null);
  const current = result?.key === key ? result : null;
  const state = current ? current.state : 'loading';
  const store = current?.store ?? null;

  useEffect(() => {
    let active = true;
    api.public
      .store(slug)
      .then(async (s) => {
        if (!active) return;
        if (s.canonicalSlug && s.canonicalSlug !== slug) {
          void navigate(shopPath(s.canonicalSlug), { replace: true });
          return;
        }
        setResult({ key, state: 'ready', store: s, policies: null, policiesFailed: false });
        try {
          const p = await api.public.policies(s.slug);
          if (active) setResult((r) => (r?.key === key ? { ...r, policies: p, policiesFailed: false } : r));
        } catch (e) {
          // 404: a store without a published policy simply shows no policy section.
          const failed = !(e instanceof ApiError && e.status === 404);
          if (active) setResult((r) => (r?.key === key ? { ...r, policiesFailed: failed } : r));
        }
      })
      .catch((e: unknown) => {
        if (active)
          setResult({ key, state: e instanceof ApiError && e.status === 404 ? 'missing' : 'error' });
      });
    return () => {
      active = false;
    };
  }, [key, slug, navigate, i18n.language]);

  // The customer's cart of this store (FR-CART-001, -002): only for signed-in customers.
  const cartKey = `${slug}|${cartAttempt}`;
  const [cartResult, setCartResult] = useState<{
    slug: string;
    key: string;
    cart: Cart | null;
    failed: boolean;
  } | null>(null);
  const wantsCart = signedIn && state === 'ready';
  const cartOfStore = wantsCart && cartResult?.slug === slug ? cartResult : null;
  const cart = cartOfStore?.cart ?? null;
  const cartState: ShopState['cartState'] = !wantsCart
    ? 'idle'
    : cartOfStore?.key === cartKey
      ? cartOfStore.failed
        ? 'error'
        : 'ready'
      : 'loading';

  useEffect(() => {
    if (!wantsCart) return undefined;
    let active = true;
    api.cart
      .get(slug)
      .then((c) => active && setCartResult({ slug, key: cartKey, cart: c, failed: false }))
      .catch(
        () =>
          active &&
          setCartResult((r) => ({
            slug,
            key: cartKey,
            cart: r?.slug === slug ? r.cart : null,
            failed: true,
          })),
      );
    return () => {
      active = false;
    };
  }, [slug, cartKey, wantsCart]);

  const policies = current?.policies ?? null;
  const policiesFailed = current?.policiesFailed ?? false;
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const reloadCart = useCallback(() => setCartAttempt((n) => n + 1), []);
  useReconnect(() => {
    if (state === 'error' || policiesFailed) retry();
    if (cartState === 'error') reloadCart();
  });

  const acceptCart = useCallback(
    (forSlug: string, next: Cart) =>
      // A response for a store the customer has already left is ignored.
      setCartResult((r) => (r && r.slug === forSlug ? { ...r, cart: next, failed: false } : r)),
    [],
  );

  const value = useMemo<ShopState | null>(
    () =>
      store
        ? {
            slug,
            store,
            policies,
            policiesFailed,
            retryPolicies: retry,
            signedIn,
            cart,
            cartState,
            reloadCart,
            acceptCart,
          }
        : null,
    [store, slug, policies, policiesFailed, retry, signedIn, cart, cartState, reloadCart, acceptCart],
  );

  if (state === 'loading') return <LoadingIndicator label={t('shop.loading')} />;
  if (state !== 'ready' || !value) {
    const missing = state === 'missing';
    // CM-03: one plain message for unknown, unpublished, suspended and closed stores (no technical detail).
    return (
      <div className="mini-card" role={missing ? undefined : 'alert'}>
        <EmptyState
          headingLevel={1}
          icon={Store}
          title={missing ? t('store.title') : t('shop.error')}
          action={
            <div className="mini-actions">
              {missing ? null : (
                <Button icon={RefreshCw} onClick={retry}>
                  {t('shop.retry')}
                </Button>
              )}
              <Link className="tc-button tc-button--secondary" to="/">
                {t('store.home')}
              </Link>
            </div>
          }
        >
          <p>{missing ? t('shop.missing') : t('shop.errorText')}</p>
        </EmptyState>
      </div>
    );
  }

  const count = cart?.itemCount ?? 0;
  return (
    <ShopContext.Provider value={value}>
      <div className="mini-stack">
        <Outlet />
      </div>
      {/* PRV-012B: Store · Cart · My orders inside a store (My orders since PROMPT-016A). */}
      <nav className="mini-tabs" aria-label={t('shop015.nav.label')}>
        <NavLink to={shopPath(slug)} end className="mini-tabs__item">
          <Store size={22} aria-hidden="true" />
          <span>{t('shop015.nav.store')}</span>
        </NavLink>
        <NavLink to={shopPath(slug, '/cart')} className="mini-tabs__item">
          <span className="mini-tabs__icon">
            <ShoppingCart size={22} aria-hidden="true" />
            {count ? (
              <span className="mini-badge" aria-hidden="true">
                {count > 99 ? '99+' : count}
              </span>
            ) : null}
          </span>
          {/* The spoken name starts with the visible word (WCAG 2.5.3); the count is added for
              screen readers only, because the badge itself is hidden from them. */}
          <span>
            {t('shop015.nav.cart')}
            {count ? (
              <>
                {' '}
                <span className="tc-visually-hidden">{t('shop015.nav.cartCount', { count })}</span>
              </>
            ) : null}
          </span>
        </NavLink>
        <NavLink to={shopPath(slug, '/orders')} className="mini-tabs__item">
          <ClipboardList size={22} aria-hidden="true" />
          <span>{t('order016.nav.orders')}</span>
        </NavLink>
      </nav>
    </ShopContext.Provider>
  );
}
