import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ChevronLeft, ChevronRight, Minus, Package, Plus, RefreshCw, ShoppingCart } from 'lucide-react';
import { ApiError, type ProductDetail, type PublicVariant } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Alert,
  Button,
  EmptyState,
  ErrorMessage,
  IconButton,
  LoadingIndicator,
  useReconnect,
} from '@telecart/ui';
import { bindMainButton, hapticNotify, telegramCapabilities } from '@telecart/telegram';
import { api } from '../api';
import { useCustomer } from '../customer/useCustomer';
import {
  MAX_LINE_QUANTITY,
  money,
  multiply,
  pick,
  problemKey,
  quantityInCart,
  shopPath,
  useShop,
} from './logic';

type Choice = Record<number, string>;

/** Comparable key of an option value (both languages, so translated values stay distinct). */
function valueKey(v: { km?: string; en?: string } | undefined): string {
  return `${v?.en ?? ''}\u0000${v?.km ?? ''}`;
}

/** SKUs that match every chosen value (an attribute without a choice matches anything). */
function matching(variants: PublicVariant[], choice: Choice, skip?: number): PublicVariant[] {
  return variants.filter((v) =>
    Object.entries(choice).every(
      ([i, key]) => Number(i) === skip || valueKey(v.attributeValues?.[Number(i)]) === key,
    ),
  );
}

/** CM-04 (FR-SHOP-007 to FR-SHOP-011, FR-CART-003): photos, price, options, availability and Add to cart. */
export function ProductPage() {
  const { t, i18n } = useTranslation();
  const { productId = '' } = useParams();
  const { slug, store, signedIn, cart, cartState, acceptCart } = useShop();
  const { webApp } = useCustomer();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [choice, setChoice] = useState<Choice>({});
  // Quantity and photo belong to the selected option; choosing another option starts again at 1 and photo 1.
  const [picked, setPicked] = useState<{ sku?: string; quantity: number; image: number }>({
    quantity: 1,
    image: 0,
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; key: string } | null>(null);
  const busyRef = useRef(false);
  // A short pause after a successful add, so a fast double tap cannot add the item a second time.
  const [cooling, setCooling] = useState(false);

  useEffect(() => {
    let active = true;
    api.public
      .product(slug, productId)
      .then((p) => {
        if (!active) return;
        setProduct(p);
        setState('ready');
        // A single option of an attribute is chosen for the customer.
        const preset: Choice = {};
        (p.attributes ?? []).forEach((a, i) => {
          const used = new Set(p.variants.map((v) => valueKey(v.attributeValues?.[i])));
          if (used.size === 1) preset[i] = [...used][0] ?? '';
        });
        setChoice((c) => (Object.keys(c).length ? c : preset));
      })
      .catch((e: unknown) => {
        if (active) setState(e instanceof ApiError && e.status === 404 ? 'missing' : 'error');
      });
    return () => {
      active = false;
    };
  }, [slug, productId, attempt]);
  useReconnect(() => {
    if (state === 'error') setAttempt((n) => n + 1);
  });

  const attributes = product?.attributes ?? [];
  const variants = useMemo(() => product?.variants ?? [], [product]);
  const variant: PublicVariant | undefined =
    attributes.length === 0
      ? variants[0]
      : Object.keys(choice).length === attributes.length
        ? matching(variants, choice)[0]
        : undefined;
  const inCart = quantityInCart(cart, variant?.skuId);
  const stockLimit = variant?.availableQuantity ?? MAX_LINE_QUANTITY;
  const maxMore = Math.max(0, Math.min(MAX_LINE_QUANTITY, stockLimit) - inCart);
  // Adding to a cart needs a published store (a paused store keeps its cart readable). The cart's
  // acceptingOrders flag is about sending order requests (checkout), not about keeping items, so a
  // published store that cannot take orders right now still lets customers add (PROMPT-016A).
  const accepting = store.status === 'PUBLISHED';
  // The quantity sent is the cart's quantity plus this one, so the cart must be loaded first.
  const canAdd =
    signedIn && accepting && cartState === 'ready' && !cooling && !!variant?.available && maxMore > 0;
  const own = picked.sku === variant?.skuId ? picked : { sku: variant?.skuId, quantity: 1, image: 0 };
  const quantity = own.quantity;
  const shown = Math.min(Math.max(1, quantity), Math.max(1, maxMore));
  const setQuantity = (n: number) => setPicked({ ...own, quantity: n });

  // The selected option's own photos come first (FR-SHOP-008).
  const images = useMemo(() => {
    const all = product?.images ?? [];
    const own = variant?.imageIds ?? [];
    return [...all.filter((i) => own.includes(i.mediaId)), ...all.filter((i) => !own.includes(i.mediaId))];
  }, [product, variant]);
  const image = images.length ? Math.min(own.image, images.length - 1) : 0;
  const setImage = (f: (i: number) => number) => setPicked({ ...own, image: f(image) });

  const add = async () => {
    if (!variant || !canAdd || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setNotice(null);
    try {
      // FR-CART-003: adding an item already in the cart increases its quantity. The quantity sent is
      // absolute, so a retried request cannot add it twice; the pause below covers a fast double tap.
      const next = await api.cart.setQuantity(slug, variant.skuId, inCart + shown);
      acceptCart(slug, next);
      setQuantity(1);
      busyRef.current = true;
      setCooling(true);
      setTimeout(() => {
        busyRef.current = false;
        setCooling(false);
      }, 1000);
      setNotice({ tone: 'success', key: 'shop015.product.added' });
      hapticNotify(webApp, 'success');
    } catch (e) {
      busyRef.current = false;
      setNotice({ tone: 'error', key: `shop015.problem.${problemKey(e)}` });
      hapticNotify(webApp, 'error');
      if (
        e instanceof ApiError &&
        (e.code === 'INSUFFICIENT_STOCK' || e.code === 'PRODUCT_NOT_PURCHASABLE')
      ) {
        setAttempt((n) => n + 1); // show the current availability
      }
    } finally {
      setBusy(false);
    }
  };

  const price = variant?.price ?? (variants.length ? variants[0]?.price : undefined);
  const total = variant
    ? { amount: multiply(variant.price.amount, shown), currency: variant.price.currency }
    : undefined;
  const nativeButton = telegramCapabilities(webApp).mainButton;
  const buttonText = total
    ? t('shop015.product.addWithTotal', { total: money(total) })
    : t('shop015.product.add');
  useEffect(
    () =>
      bindMainButton(
        webApp,
        nativeButton && state === 'ready' && signedIn && accepting
          ? {
              text: buttonText,
              onClick: () => void add(),
              enabled: canAdd,
              loading: busy,
            }
          : null,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [webApp, nativeButton, state, signedIn, accepting, buttonText, canAdd, busy],
  );

  if (state === 'loading') return <LoadingIndicator label={t('shop015.product.loading')} />;
  if (state === 'missing' || (state === 'ready' && !product)) {
    return (
      <div className="mini-card">
        <EmptyState
          headingLevel={1}
          icon={Package}
          title={t('shop015.product.missing')}
          action={
            <Link className="tc-button tc-button--secondary" to={shopPath(slug)}>
              {t('shop015.product.backToStore')}
            </Link>
          }
        >
          <p>{t('shop015.product.missingText')}</p>
        </EmptyState>
      </div>
    );
  }
  if (state === 'error' || !product) {
    return (
      <ErrorMessage
        title={t('shop015.product.error')}
        action={
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => setAttempt((n) => n + 1)}>
            {t('shop.retry')}
          </Button>
        }
      />
    );
  }

  const name = pick(product.name, i18n.language);
  const description = pick(product.description, i18n.language);
  const current = images[image];
  const ranged = !variant && variants.some((v) => v.price.amount !== variants[0]?.price.amount);

  return (
    <article className="mini-stack" aria-labelledby="product-title">
      <section className="mini-gallery" aria-label={t('shop015.product.photos')}>
        <div className="mini-gallery__frame">
          {current ? (
            <img
              src={current.url ?? current.thumbnailUrl}
              alt={pick(current.altText, i18n.language) || name}
            />
          ) : (
            <Package size={56} aria-hidden="true" />
          )}
        </div>
        {images.length > 1 ? (
          <div className="mini-gallery__controls">
            <IconButton
              icon={ChevronLeft}
              label={t('shop015.product.previousPhoto')}
              onClick={() => setImage((i) => (i - 1 + images.length) % images.length)}
            />
            <span aria-live="polite">
              {t('shop015.product.photoOf', { n: image + 1, total: images.length })}
            </span>
            <IconButton
              icon={ChevronRight}
              label={t('shop015.product.nextPhoto')}
              onClick={() => setImage((i) => (i + 1) % images.length)}
            />
          </div>
        ) : null}
      </section>

      <section className="mini-card mini-product-head">
        <h1 id="product-title">{name}</h1>
        <p className="mini-product-head__price">
          {ranged && price ? t('shop015.price.from', { price: money(price) }) : money(price)}
        </p>
        <p
          className={
            variant && !variant.available
              ? 'mini-product__stock mini-product__stock--out'
              : 'mini-product__stock'
          }
        >
          {variant
            ? !variant.available
              ? t('shop015.stock.soldOut')
              : variant.availableQuantity !== undefined
                ? t('shop015.stock.count', { count: variant.availableQuantity })
                : t('shop015.stock.inStock')
            : variants.some((v) => v.available)
              ? t('shop015.product.chooseOptions')
              : t('shop015.stock.soldOut')}
        </p>
        {description ? <p className="mini-product-head__description">{description}</p> : null}
      </section>

      {attributes.length ? (
        <section className="mini-card mini-options" aria-label={t('shop015.product.options')}>
          {attributes.map((a, i) => {
            const label = pick(a.name, i18n.language);
            return (
              <fieldset key={i} className="mini-option-group">
                <legend>{label}</legend>
                <div className="mini-option-group__values" role="radiogroup" aria-label={label}>
                  {a.values.map((value) => {
                    const key = valueKey(value);
                    const withThis = matching(variants, { ...choice, [i]: key }, undefined);
                    const exists = matching(variants, { [i]: key }).length > 0;
                    const available = withThis.some((v) => v.available);
                    const selected = choice[i] === key;
                    const disabled = !exists || (!available && !selected);
                    return (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={disabled}
                        className={available || !exists ? 'mini-chip' : 'mini-chip mini-chip--soldout'}
                        onClick={() => setChoice((c) => ({ ...c, [i]: key }))}
                      >
                        {pick(value, i18n.language)}
                        {exists && !available ? (
                          <span className="tc-visually-hidden"> {t('shop015.stock.soldOut')}</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </section>
      ) : null}

      <section className="mini-card mini-buy" aria-label={t('shop015.product.buy')}>
        {!signedIn ? (
          <Alert tone="info" title={t('shop015.product.guestTitle')}>
            {t('shop015.product.guestText')}
          </Alert>
        ) : !accepting ? (
          <Alert tone="info" title={t('shop.pausedTitle')}>
            {t('shop015.product.notAccepting')}
          </Alert>
        ) : (
          <>
            <div className="mini-stepper" role="group" aria-label={t('shop015.product.quantity')}>
              <IconButton
                icon={Minus}
                label={t('shop015.cart.decrease', { name })}
                onClick={() => setQuantity(Math.max(1, shown - 1))}
                disabled={!canAdd || shown <= 1}
              />
              <output aria-live="polite" aria-label={t('shop015.product.quantity')}>
                {shown}
              </output>
              <IconButton
                icon={Plus}
                label={t('shop015.cart.increase', { name })}
                onClick={() => setQuantity(Math.min(maxMore, shown + 1))}
                disabled={!canAdd || shown >= maxMore}
              />
            </div>
            {inCart ? <p className="mini-muted">{t('shop015.product.inCart', { count: inCart })}</p> : null}
            {variant?.available && maxMore === 0 ? (
              <p className="mini-muted">{t('shop015.product.limitReached')}</p>
            ) : null}
            {nativeButton ? null : (
              <Button icon={ShoppingCart} onClick={() => void add()} disabled={!canAdd} loading={busy}>
                {buttonText}
              </Button>
            )}
          </>
        )}
        {notice ? (
          <Alert tone={notice.tone === 'success' ? 'success' : 'danger'} title={t(notice.key)}>
            {notice.tone === 'success' ? (
              <Link to={shopPath(slug, '/cart')}>{t('shop015.product.viewCart')}</Link>
            ) : null}
          </Alert>
        ) : null}
      </section>
    </article>
  );
}
