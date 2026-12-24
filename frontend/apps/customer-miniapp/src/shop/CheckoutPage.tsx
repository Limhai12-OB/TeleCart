import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Info, MapPin, Package, RefreshCw, ShoppingCart } from 'lucide-react';
import {
  ApiError,
  type CheckoutQuote,
  type CheckoutSubmission,
  type FulfillmentMethod,
  type PaymentMethod,
} from '@telecart/api-client';
import { useTranslation } from '@telecart/i18n';
import {
  Alert,
  Button,
  EmptyState,
  ErrorMessage,
  LoadingIndicator,
  TextArea,
  TextField,
  useReconnect,
} from '@telecart/ui';
import { hapticNotify } from '@telecart/telegram';
import { api } from '../api';
import { useCustomer } from '../customer/useCustomer';
import { money, pick, shopPath, useShop } from './logic';
import {
  REVIEW_AGAIN,
  forgetDraft,
  forgetSubmission,
  isDelivery,
  loadDraft,
  orderProblem,
  saveDraft,
  submissionKey,
  type CheckoutDraft,
} from './orderLogic';

const PHONE = /^[+0-9 ()-]{8,20}$/;

/**
 * CM-06 checkout (FR-CHK-001 to FR-CHK-021, PROMPT-016A): the customer chooses one of the store's
 * methods after choosing products, gives contact details (and an address for delivery), reviews the
 * server's recalculated lines and sends an order request. No payment is taken, no payable total is
 * shown while the delivery fee is unknown, and stock is reserved only when the request is accepted
 * by the server.
 */
export function CheckoutPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { slug, signedIn, reloadCart } = useShop();
  const { webApp } = useCustomer();
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState<CheckoutDraft>(() => loadDraft(slug));
  const [touched, setTouched] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const problemRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!signedIn) return undefined;
    let active = true;
    api.orders
      .quote(slug)
      .then((q) => {
        if (!active) return;
        setQuote(q);
        setState('ready');
        // Pre-fill once from the previous order in this store (FR-CHK-002); typed values win.
        setDraft((d) => ({
          ...d,
          contactName: d.contactName ?? q.savedContact?.name ?? '',
          contactPhone: d.contactPhone ?? q.savedContact?.phone ?? '',
        }));
      })
      .catch(() => active && setState('error'));
    return () => {
      active = false;
    };
  }, [slug, signedIn, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  useReconnect(() => {
    if (state === 'error') reload();
  });

  useEffect(() => saveDraft(slug, draft), [slug, draft]);

  const options = quote?.fulfillmentOptions ?? [];
  // A method the store no longer offers is never kept or swapped for another one silently.
  const method: FulfillmentMethod | undefined = options.some((o) => o.method === draft.method)
    ? draft.method
    : options.length === 1
      ? options[0]?.method
      : undefined;
  const payments = options.find((o) => o.method === method)?.paymentMethods ?? [];
  const payment: PaymentMethod | undefined = payments.includes(draft.paymentMethod as PaymentMethod)
    ? (draft.paymentMethod as PaymentMethod)
    : payments.length === 1
      ? payments[0]
      : undefined;
  const delivery = isDelivery(method);

  const errors: Record<string, string> = (() => {
    const e: Record<string, string> = {};
    if (!method) e.fulfillmentMethod = t('order016.check.method');
    if (method && !payment) e.paymentMethod = t('order016.check.payment');
    if (!draft.contactName?.trim()) e.contactName = t('order016.check.name');
    if (!PHONE.test(draft.contactPhone?.trim() ?? '')) e.contactPhone = t('order016.check.phone');
    if (delivery && (draft.deliveryAddress?.trim().length ?? 0) < 10)
      e.deliveryAddress = t('order016.check.address');
    return e;
  })();
  const shown = (field: string) => (touched ? (serverErrors[field] ?? errors[field]) : serverErrors[field]);

  const update = (patch: Partial<CheckoutDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setServerErrors({});
  };

  const send = async () => {
    if (!quote || sendingRef.current) return;
    setTouched(true);
    setProblem(null);
    if (
      Object.keys(errors).length > 0 ||
      quote.blockers.length > 0 ||
      !method ||
      !payment ||
      !quote.policyVersionId
    ) {
      hapticNotify(webApp, 'error');
      return;
    }
    const body: CheckoutSubmission = {
      fulfillmentMethod: method,
      paymentMethod: payment,
      contactName: (draft.contactName ?? '').trim(),
      contactPhone: (draft.contactPhone ?? '').trim(),
      ...(delivery ? { deliveryAddress: (draft.deliveryAddress ?? '').trim() } : {}),
      ...(delivery && draft.deliveryInstructions?.trim()
        ? { deliveryInstructions: draft.deliveryInstructions.trim() }
        : {}),
      ...(method === 'DELIVERY_BY_APP' && draft.preferredDeliveryService?.trim()
        ? { preferredDeliveryService: draft.preferredDeliveryService.trim() }
        : {}),
      ...(draft.note?.trim() ? { note: draft.note.trim() } : {}),
      reviewedItems: quote.items.map((l) => ({
        skuId: l.skuId,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
      })),
      reviewedSubtotal: quote.merchandiseTotal,
      acceptedPolicyVersionId: quote.policyVersionId,
    };
    sendingRef.current = true;
    setSending(true);
    try {
      const order = await api.orders.submit(slug, body, submissionKey(slug, body));
      forgetSubmission(slug);
      forgetDraft(slug);
      hapticNotify(webApp, 'success');
      reloadCart();
      void navigate(shopPath(slug, `/orders/${order.reference}`), {
        replace: true,
        state: { justSent: true },
      });
    } catch (e) {
      const code = orderProblem(e);
      hapticNotify(webApp, 'error');
      if (code === 'VALIDATION_FAILED' && e instanceof ApiError) {
        setServerErrors(
          Object.fromEntries(
            e.fieldErrors.map((f) => [
              f.field,
              t(`order016.serverField.${f.field}`, { defaultValue: t('order016.check.generic') }),
            ]),
          ),
        );
      } else {
        setProblem(code);
      }
      // PROMPT-016B: nothing was created, so a later attempt (after an open request ends) gets a new key.
      if (code === 'PENDING_ORDER_LIMIT') forgetSubmission(slug);
      // Something changed since the review: show the new details before anything is sent.
      if (REVIEW_AGAIN.has(code) || code === 'INSUFFICIENT_STOCK' || code === 'PRODUCT_NOT_PURCHASABLE') {
        forgetSubmission(slug);
        reload();
        reloadCart();
      }
      requestAnimationFrame(() => problemRef.current?.focus());
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  if (!signedIn) {
    return (
      <div className="mini-card">
        <EmptyState headingLevel={1} icon={ShoppingCart} title={t('order016.checkout.title')}>
          <p>{t('shop015.cart.guest')}</p>
        </EmptyState>
      </div>
    );
  }
  if (state === 'loading' && !quote) return <LoadingIndicator label={t('order016.checkout.loading')} />;
  if (state === 'error' && !quote) {
    return (
      <ErrorMessage
        title={t('order016.checkout.error')}
        action={
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={reload}>
            {t('shop.retry')}
          </Button>
        }
      />
    );
  }
  if (!quote) return null;

  const blockers = quote.blockers;
  if (blockers.includes('CART_EMPTY')) {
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
  const storeBlocked = blockers.includes('STORE_PAUSED') || blockers.includes('STORE_NOT_ACCEPTING_ORDERS');
  const cartBlocked = blockers.includes('NOT_PURCHASABLE') || blockers.includes('INSUFFICIENT_STOCK');

  return (
    <section className="mini-stack" aria-labelledby="checkout-title">
      <h1 id="checkout-title" className="mini-page-title">
        {t('order016.checkout.title')}
      </h1>
      <div ref={problemRef} tabIndex={-1} className="mini-focus-target">
        {problem ? (
          <Alert
            tone={problem === 'NETWORK' ? 'warning' : 'danger'}
            title={t(`order016.problem.${problem}`)}
            action={
              problem === 'PENDING_ORDER_LIMIT' ? (
                <Link className="tc-button tc-button--secondary tc-button--sm" to={shopPath(slug, '/orders')}>
                  {t('order016b.toOrders')}
                </Link>
              ) : undefined
            }
          >
            {t(`order016.problem.${problem}Text`, { defaultValue: '' })}
          </Alert>
        ) : null}
      </div>
      {storeBlocked ? (
        <Alert
          tone="info"
          title={t(blockers.includes('STORE_PAUSED') ? 'shop.pausedTitle' : 'order016.blocked.storeTitle')}
        >
          {t('order016.blocked.storeText')}
        </Alert>
      ) : null}
      {cartBlocked ? (
        <Alert
          tone="warning"
          title={t('order016.blocked.cartTitle')}
          action={
            <Link className="tc-button tc-button--secondary tc-button--sm" to={shopPath(slug, '/cart')}>
              {t('order016.blocked.toCart')}
            </Link>
          }
        >
          {t('order016.blocked.cartText')}
        </Alert>
      ) : null}

      <fieldset
        className="mini-card mini-choices"
        aria-describedby={shown('fulfillmentMethod') ? 'method-error' : undefined}
      >
        <legend className="mini-section-title">{t('order016.checkout.method')}</legend>
        {options.length === 0 ? <p className="mini-muted">{t('order016.checkout.noMethod')}</p> : null}
        {options.map((o) => (
          <label key={o.method} className="mini-choice">
            <input
              type="radio"
              name="fulfillment"
              value={o.method}
              checked={method === o.method}
              onChange={() => update({ method: o.method, paymentMethod: undefined })}
            />
            <strong>{t(`order016.method.${o.method}`)}</strong>
            <small className="mini-muted">{t(`order016.method.${o.method}Text`)}</small>
          </label>
        ))}
        {shown('fulfillmentMethod') ? (
          <span id="method-error" className="tc-field__error" role="alert">
            {shown('fulfillmentMethod')}
          </span>
        ) : null}
        {method === 'PICKUP' && quote.pickup ? (
          <div className="mini-pickup">
            <MapPin size={18} aria-hidden="true" />
            <div>
              <strong>{t('order016.checkout.pickupAt')}</strong>
              <p>{quote.pickup.location}</p>
              {pick(quote.pickup.instructions, i18n.language) ? (
                <p className="mini-muted">{pick(quote.pickup.instructions, i18n.language)}</p>
              ) : null}
            </div>
          </div>
        ) : null}
      </fieldset>

      <section className="mini-card mini-form" aria-labelledby="contact-title">
        <h2 id="contact-title" className="mini-section-title">
          {t('order016.checkout.contact')}
        </h2>
        <TextField
          label={t('order016.field.name')}
          autoComplete="name"
          maxLength={64}
          required
          value={draft.contactName ?? ''}
          error={shown('contactName')}
          onChange={(e) => update({ contactName: e.target.value })}
        />
        <TextField
          label={t('order016.field.phone')}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={20}
          required
          hint={t('order016.field.phoneHint')}
          value={draft.contactPhone ?? ''}
          error={shown('contactPhone')}
          onChange={(e) => update({ contactPhone: e.target.value })}
        />
        {delivery ? (
          <>
            <TextArea
              label={t('order016.field.address')}
              autoComplete="street-address"
              maxLength={500}
              rows={3}
              required
              hint={t('order016.field.addressHint')}
              value={draft.deliveryAddress ?? ''}
              error={shown('deliveryAddress')}
              onChange={(e) => update({ deliveryAddress: e.target.value })}
            />
            {method === 'DELIVERY_BY_APP' ? (
              <TextField
                label={t('order016.field.app')}
                optionalLabel={t('order016.field.optional')}
                maxLength={60}
                hint={t('order016.field.appHint')}
                value={draft.preferredDeliveryService ?? ''}
                error={shown('preferredDeliveryService')}
                onChange={(e) => update({ preferredDeliveryService: e.target.value })}
              />
            ) : null}
            <TextArea
              label={t('order016.field.instructions')}
              optionalLabel={t('order016.field.optional')}
              maxLength={500}
              rows={2}
              value={draft.deliveryInstructions ?? ''}
              error={shown('deliveryInstructions')}
              onChange={(e) => update({ deliveryInstructions: e.target.value })}
            />
          </>
        ) : null}
        <TextArea
          label={t('order016.field.note')}
          optionalLabel={t('order016.field.optional')}
          maxLength={500}
          rows={2}
          value={draft.note ?? ''}
          error={shown('note')}
          onChange={(e) => update({ note: e.target.value })}
        />
      </section>

      {method ? (
        <fieldset className="mini-card mini-choices">
          <legend className="mini-section-title">{t('order016.checkout.payment')}</legend>
          {payments.map((p) => (
            <label key={p} className="mini-choice">
              <input
                type="radio"
                name="payment"
                value={p}
                checked={payment === p}
                onChange={() => update({ paymentMethod: p })}
              />
              <strong>{t(`order016.payment.${p}`)}</strong>
            </label>
          ))}
          {shown('paymentMethod') ? (
            <span className="tc-field__error" role="alert">
              {shown('paymentMethod')}
            </span>
          ) : null}
          <p className="mini-muted">{t('order016.checkout.payLater')}</p>
        </fieldset>
      ) : null}

      <section className="mini-card mini-summary" aria-labelledby="review-title">
        <h2 id="review-title" className="mini-section-title">
          {t('order016.checkout.review')}
        </h2>
        <ul className="mini-review" aria-label={t('shop015.cart.items')}>
          {quote.items.map((l) => (
            <li key={l.skuId}>
              <span className="mini-line__media" aria-hidden="true">
                {l.thumbnailUrl ? <img src={l.thumbnailUrl} alt="" loading="lazy" /> : <Package size={20} />}
              </span>
              <span className="mini-review__text">
                <span>{pick(l.productName, i18n.language)}</span>
                {pick(l.variantLabel, i18n.language) ? (
                  <span className="mini-muted">{pick(l.variantLabel, i18n.language)}</span>
                ) : null}
                <span className="mini-muted">
                  {t('order016.checkout.qtyEach', { count: l.quantity, price: money(l.unitPrice) })}
                </span>
              </span>
              <strong>{money(l.lineTotal)}</strong>
            </li>
          ))}
        </ul>
        <dl>
          <div>
            <dt>{t('shop015.cart.subtotal', { count: quote.itemCount })}</dt>
            <dd>{money(quote.merchandiseTotal)}</dd>
          </div>
          <div>
            <dt>{t('shop015.cart.delivery')}</dt>
            <dd>{method === 'PICKUP' ? t('order016.fee.none') : t('order016.fee.pending')}</dd>
          </div>
          {method === 'PICKUP' ? (
            <div className="mini-summary__total">
              <dt>{t('order016.fee.total')}</dt>
              <dd>{money(quote.merchandiseTotal)}</dd>
            </div>
          ) : null}
        </dl>
        <p className="mini-muted">
          {method === 'PICKUP' ? t('order016.checkout.pickupNote') : t('order016.checkout.deliveryNote')}
        </p>
        <p className="mini-muted">{t('order016.checkout.waitNote', { count: quote.confirmationHours })}</p>
        <p className="mini-muted">
          <Info size={14} aria-hidden="true" /> {t('order016.checkout.policies')}{' '}
          <Link to={shopPath(slug, '/info')}>{t('shop015.home.info')}</Link>
        </p>
        <Button
          onClick={() => void send()}
          loading={sending}
          disabled={sending || storeBlocked || cartBlocked || options.length === 0}
        >
          {t('order016.checkout.confirm')}
        </Button>
        {sending ? (
          <p className="mini-muted" role="status">
            {t('order016.checkout.sending')}
          </p>
        ) : null}
      </section>
    </section>
  );
}
