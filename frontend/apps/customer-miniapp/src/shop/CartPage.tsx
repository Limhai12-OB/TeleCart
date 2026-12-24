import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Minus, Package, Plus, RefreshCw, ShoppingCart, Trash2 } from 'lucide-react';
import type { Cart, CartLine, CartWarning } from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import { Alert, Button, Dialog, EmptyState, ErrorMessage, IconButton, LoadingIndicator } from '@telecart/ui';
import { hapticNotify } from '@telecart/telegram';
import { api } from '../api';
import { useCustomer } from '../customer/useCustomer';
import { MAX_LINE_QUANTITY, money, pick, problemKey, shopPath, useShop } from './logic';

/**
 * CM-05 (FR-CART-003 to FR-CART-010): lines with quantities, explained changes, product subtotal.
 * The delivery fee is agreed per order (RD-O04), so no payable total is shown. Checkout (PROMPT-016A)
 * opens when every line can be ordered; the server checks everything again at submission.
 */
export function CartPage() {
  const { t } = useTranslation();
  const { slug, signedIn, cart, cartState, reloadCart, acceptCart } = useShop();
  const { webApp } = useCustomer();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const busyRef = useRef(false);

  // One change at a time: controls are disabled while a change is on its way.
  const change = async (key: string, work: () => Promise<Cart>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(key);
    setProblem(null);
    try {
      acceptCart(slug, await work());
    } catch (e) {
      setProblem(problemKey(e));
      hapticNotify(webApp, 'error');
      reloadCart();
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  if (!signedIn) {
    return (
      <div className="mini-card">
        <EmptyState headingLevel={1} icon={ShoppingCart} title={t('shop015.cart.title')}>
          <p>{t('shop015.cart.guest')}</p>
        </EmptyState>
      </div>
    );
  }
  if (cartState === 'loading' || (cartState === 'idle' && !cart)) {
    return <LoadingIndicator label={t('shop015.cart.loading')} />;
  }
  if (cartState === 'error' && !cart) {
    return (
      <ErrorMessage
        title={t('shop015.cart.error')}
        action={
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={reloadCart}>
            {t('shop.retry')}
          </Button>
        }
      />
    );
  }
  if (!cart || cart.items.length === 0) {
    return (
      <div className="mini-card">
        <EmptyState
          headingLevel={1}
          icon={ShoppingCart}
          title={t('shop015.cart.empty')}
          action={
            <Link className="tc-button tc-button--primary" to={shopPath(slug)}>
              {t('shop015.cart.browse')}
            </Link>
          }
        >
          <p>{t('shop015.cart.emptyText')}</p>
        </EmptyState>
      </div>
    );
  }

  const warnings = cart.warnings ?? [];
  const closed = !cart.acceptingOrders || warnings.some((w) => w.code === 'STORE_NOT_ACCEPTING_ORDERS');
  // Price changes are only explained; lines that cannot be ordered must be fixed first (FR-CHK-009).
  const canCheckout =
    !closed &&
    busy === null &&
    !warnings.some((w) => w.code === 'NOT_PURCHASABLE' || w.code === 'INSUFFICIENT_STOCK');
  return (
    <section className="mini-stack" aria-labelledby="cart-title">
      <h1 id="cart-title" className="mini-page-title">
        {t('shop015.cart.title')}
      </h1>
      {closed ? (
        <Alert tone="info" title={t('shop.pausedTitle')}>
          {t('shop015.cart.paused')}
        </Alert>
      ) : null}
      {problem ? <Alert tone="danger" title={t(`shop015.problem.${problem}`)} /> : null}
      <ul className="mini-cart" aria-label={t('shop015.cart.items')}>
        {cart.items.map((line) => (
          <li key={line.skuId}>
            <Line
              line={line}
              warnings={warnings.filter((w) => w.skuId === line.skuId)}
              disabled={busy !== null}
              busy={busy === line.skuId}
              canIncrease={!closed}
              onQuantity={(q) => void change(line.skuId, () => api.cart.setQuantity(slug, line.skuId, q))}
              onRemove={() => void change(line.skuId, () => api.cart.remove(slug, line.skuId))}
            />
          </li>
        ))}
      </ul>

      <section className="mini-card mini-summary" aria-labelledby="summary-title">
        <h2 id="summary-title" className="mini-section-title">
          {t('shop015.cart.summary')}
        </h2>
        <dl>
          <div>
            <dt>{t('shop015.cart.subtotal', { count: cart.itemCount ?? 0 })}</dt>
            <dd>{money(cart.subtotal)}</dd>
          </div>
          <div>
            <dt>{t('shop015.cart.delivery')}</dt>
            <dd>{t('shop015.cart.deliveryPending')}</dd>
          </div>
        </dl>
        <p className="mini-muted">{t('shop015.cart.notFinal')}</p>
        <Button
          disabled={!canCheckout}
          aria-describedby={canCheckout ? undefined : 'checkout-note'}
          onClick={() => void navigate(shopPath(slug, '/checkout'))}
        >
          {t('order016.cart.checkout')}
        </Button>
        {canCheckout ? null : (
          <p id="checkout-note" className="mini-muted">
            {closed ? t('order016.cart.checkoutClosed') : t('order016.cart.checkoutFix')}
          </p>
        )}
      </section>

      <Button
        variant="secondary"
        icon={Trash2}
        onClick={() => setConfirmClear(true)}
        disabled={busy !== null}
      >
        {t('shop015.cart.clear')}
      </Button>
      {confirmClear ? (
        <Dialog
          title={t('shop015.cart.clearTitle')}
          description={t('shop015.cart.clearText')}
          closeLabel={t('shop015.cart.close')}
          onClose={() => setConfirmClear(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirmClear(false)}>
                {t('shop015.cart.keep')}
              </Button>
              <Button
                variant="danger"
                loading={busy === 'clear'}
                onClick={() => {
                  setConfirmClear(false);
                  void change('clear', () => api.cart.clear(slug));
                }}
              >
                {t('shop015.cart.clearConfirm')}
              </Button>
            </>
          }
        >
          <span />
        </Dialog>
      ) : null}
    </section>
  );
}

function Line({
  line,
  warnings,
  disabled,
  busy,
  canIncrease,
  onQuantity,
  onRemove,
}: {
  line: CartLine;
  warnings: CartWarning[];
  disabled: boolean;
  busy: boolean;
  canIncrease: boolean;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { slug } = useShop();
  const name = pick(line.productName, i18n.language);
  const variant = pick(line.variantLabel, i18n.language);
  const codes = warnings.map((w) => w.code);
  const limit = Math.min(MAX_LINE_QUANTITY, line.availableQuantity ?? MAX_LINE_QUANTITY);
  const short = codes.includes('INSUFFICIENT_STOCK');
  const gone = !line.purchasable;
  return (
    <article
      className={gone ? 'mini-card mini-line mini-line--gone' : 'mini-card mini-line'}
      aria-busy={busy}
    >
      <span className="mini-line__media" aria-hidden="true">
        {line.thumbnailUrl ? <img src={line.thumbnailUrl} alt="" loading="lazy" /> : <Package size={24} />}
      </span>
      <div className="mini-line__text">
        {line.productId && !gone ? (
          <Link to={shopPath(slug, `/p/${line.productId}`)} className="mini-line__name">
            {name}
          </Link>
        ) : (
          <span className="mini-line__name">{name}</span>
        )}
        {variant ? <span className="mini-muted">{variant}</span> : null}
        <span className="mini-muted">{t('shop015.cart.each', { price: money(line.unitPrice) })}</span>
      </div>
      <strong className="mini-line__total">{gone ? '' : money(line.lineTotal)}</strong>

      {gone ? (
        <Alert tone="warning" title={t('shop015.cart.warning.NOT_PURCHASABLE')}>
          {t('shop015.cart.warning.NOT_PURCHASABLEText')}
        </Alert>
      ) : null}
      {codes.includes('PRICE_CHANGED') && line.previousUnitPrice ? (
        <Alert
          tone="info"
          title={t('shop015.cart.warning.PRICE_CHANGED', {
            before: money(line.previousUnitPrice),
            after: money(line.unitPrice),
          })}
          action={
            <Button
              size="sm"
              variant="secondary"
              disabled={disabled}
              onClick={() => onQuantity(line.quantity)}
            >
              {t('shop015.cart.ok')}
            </Button>
          }
        />
      ) : null}
      {short ? (
        <Alert
          tone="warning"
          title={
            line.availableQuantity !== undefined && line.availableQuantity > 0
              ? t('shop015.cart.warning.INSUFFICIENT_STOCKCount', { count: line.availableQuantity })
              : line.availableQuantity === 0
                ? t('shop015.stock.soldOut')
                : t('shop015.cart.warning.INSUFFICIENT_STOCK')
          }
          action={
            line.availableQuantity !== undefined && line.availableQuantity > 0 ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={disabled}
                onClick={() => onQuantity(line.availableQuantity ?? 1)}
              >
                {t('shop015.cart.useAvailable', { count: line.availableQuantity })}
              </Button>
            ) : undefined
          }
        />
      ) : null}

      <div className="mini-line__actions">
        {gone ? null : (
          <div className="mini-stepper" role="group" aria-label={t('shop015.cart.quantityOf', { name })}>
            <IconButton
              icon={Minus}
              label={t('shop015.cart.decrease', { name })}
              disabled={disabled || line.quantity <= 1}
              onClick={() => onQuantity(line.quantity - 1)}
            />
            <output aria-live="polite">{line.quantity}</output>
            <IconButton
              icon={Plus}
              label={t('shop015.cart.increase', { name })}
              disabled={disabled || !canIncrease || short || line.quantity >= limit}
              onClick={() => onQuantity(line.quantity + 1)}
            />
          </div>
        )}
        <Button
          size="sm"
          variant="ghost"
          icon={Trash2}
          disabled={disabled}
          onClick={onRemove}
          aria-label={t('shop015.cart.removeItem', { name })}
        >
          {t('shop015.cart.remove')}
        </Button>
      </div>
    </article>
  );
}
