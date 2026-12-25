import type { APIRequestContext } from '@playwright/test';
import { expect, test, type Json, type SellerApi } from './acceptance/fixtures';
import {
  buildShop,
  customerWindow,
  makeOrderable,
  newUser,
  openStore,
  PSQL,
  signInBearer,
} from './shopFixture';
import { URLS } from './support';

/**
 * PROMPT-016B real-backend journeys (targeted, INTEGRATION_VERIFICATION): seller confirmation and rejection,
 * delivery quotes and revisions, and the customer's acceptance in the Customer Mini App. Seller actions go
 * through the real seller API; the customer accepts in the real UI. Stores are published with the TEST-ONLY
 * database fixture (OI-019 legal gate unchanged). Without the isolated QA or CI database the tests are skipped.
 */
test.skip(!PSQL, 'TELECART_E2E_PSQL not set (isolated QA or CI database only)');
test.skip(!process.env.TELECART_TELEGRAM_BOT_TOKEN, 'synthetic TELECART_TELEGRAM_BOT_TOKEN not set');

const stock = async (seller: SellerApi, storeId: string, skuId: string) => {
  const page = await seller.call('GET', `/seller/stores/${storeId}/inventory?limit=100`);
  const row = (page.items as Json[]).find((b) => b.skuId === skuId);
  return { onHand: Number(row?.onHand), reserved: Number(row?.reserved) };
};

/** Puts `quantity` of one SKU in the customer's cart and sends an order request through the API. */
async function requestOrder(
  api: APIRequestContext,
  token: string,
  slug: string,
  skuId: string,
  quantity: number,
  method: 'PICKUP' | 'DELIVERY_BY_STORE',
) {
  const auth = { Authorization: `Bearer ${token}` };
  const base = `${URLS.customer}/api/v1/customer/stores/${slug}`;
  expect((await api.put(`${base}/cart/items/${skuId}`, { headers: auth, data: { quantity } })).status()).toBe(
    200,
  );
  const quote = (await (await api.post(`${base}/checkout/quotes`, { headers: auth })).json()) as Json;
  const submit = await api.post(`${base}/orders`, {
    headers: { ...auth, 'Idempotency-Key': crypto.randomUUID() },
    data: {
      fulfillmentMethod: method,
      paymentMethod: method === 'PICKUP' ? 'CASH_ON_PICKUP' : 'CASH_ON_DELIVERY',
      contactName: 'Synthetic Customer',
      contactPhone: '012345678',
      ...(method === 'PICKUP' ? {} : { deliveryAddress: 'Street 2004, Synthetic Village, Phnom Penh' }),
      reviewedItems: (quote.items as Json[]).map((i) => ({
        skuId: i.skuId,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
      reviewedSubtotal: quote.merchandiseTotal,
      acceptedPolicyVersionId: quote.policyVersionId,
    },
  });
  expect(submit.status()).toBe(201);
  return (await submit.json()) as Json;
}

const action = (seller: SellerApi, storeId: string, orderId: string, path: string, body: Json) =>
  seller.call('POST', `/seller/stores/${storeId}/orders/${orderId}/${path}`, body, seller.idem());

const version = async (seller: SellerApi, storeId: string, orderId: string) =>
  Number((await seller.call('GET', `/seller/stores/${storeId}/orders/${orderId}`)).version);

test.describe('@customer seller confirmation and delivery quotes (PROMPT-016B)', () => {
  test('pickup confirm keeps the reservation; reject releases it once', async ({ seller, playwright }) => {
    const shop = await buildShop(seller, 'QA Orders Pickup');
    await makeOrderable(seller, shop.storeId);
    const api = await playwright.request.newContext();
    const token = await signInBearer(api, newUser());

    const first = await requestOrder(api, token, shop.slug, shop.mugSku, 2, 'PICKUP');
    const firstId = String(first.orderId);
    const detail = await seller.call('GET', `/seller/stores/${shop.storeId}/orders/${firstId}`);
    expect(detail.allowedActions).toEqual(['CONFIRM', 'REJECT']);
    const confirmed = await action(seller, shop.storeId, firstId, 'acceptance', {
      expectedVersion: Number(detail.version),
    });
    expect(confirmed.status).toBe('CONFIRMED');
    // PROMPT-016C: a confirmed pickup order can now be prepared or marked ready (cash at pickup, Cash due);
    // PROMPT-017: while its stock is reserved it can also be cancelled for missing stock.
    expect(confirmed.allowedActions).toEqual([
      'START_PREPARING',
      'MARK_READY_FOR_PICKUP',
      'CANCEL_FOR_MISSING_STOCK',
    ]);
    // Confirmation deducts nothing: the units stay reserved, on hand unchanged.
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 10, reserved: 2 });

    const second = await requestOrder(api, token, shop.slug, shop.mugSku, 1, 'PICKUP');
    const secondId = String(second.orderId);
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 10, reserved: 3 });
    // A stale version is refused; the current one rejects and releases the unit once.
    await seller.call(
      'POST',
      `/seller/stores/${shop.storeId}/orders/${secondId}/rejection`,
      { expectedVersion: 99, reason: 'OUT_OF_STOCK' },
      seller.idem(),
      [409],
    );
    const rejected = await action(seller, shop.storeId, secondId, 'rejection', {
      expectedVersion: await version(seller, shop.storeId, secondId),
      reason: 'OUT_OF_STOCK',
    });
    expect(rejected.status).toBe('REJECTED');
    expect(rejected.rejectionReason).toBe('OUT_OF_STOCK');
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 10, reserved: 2 });
    await api.dispose();
  });

  test('delivery quote, one revision, the old quote is refused and the customer accepts in the Mini App', async ({
    seller,
    browser,
    playwright,
  }) => {
    const shop = await buildShop(seller, 'QA Orders Delivery');
    await makeOrderable(seller, shop.storeId);
    const user = newUser();
    const api = await playwright.request.newContext();
    const token = await signInBearer(api, user);
    const order = await requestOrder(api, token, shop.slug, shop.mugSku, 2, 'DELIVERY_BY_STORE');
    const orderId = String(order.orderId);
    const reference = String(order.reference);
    expect(order.deliveryFeeStatus).toBe('PENDING');

    const v1 = await action(seller, shop.storeId, orderId, 'quotes', {
      expectedVersion: await version(seller, shop.storeId, orderId),
      deliveryFee: '1.50',
    });
    expect(v1.status).toBe('AWAITING_ACCEPTANCE');
    expect(v1.allowedActions).toEqual(['REVISE_QUOTE', 'REJECT']);
    const v2 = await action(seller, shop.storeId, orderId, 'quotes', {
      expectedVersion: Number(v1.version),
      deliveryFee: '2.00',
      estimate: 'Today before 18:00',
    });
    const quotes = v2.quotes as Json[];
    expect(quotes.map((q) => [q.version, q.status])).toEqual([
      [1, 'SUPERSEDED'],
      [2, 'OPEN'],
    ]);
    expect((quotes[1] as Json).total).toEqual({ amount: '12.00', currency: 'USD' });

    // The replaced quote can no longer be accepted.
    const stale = await api.post(
      `${URLS.customer}/api/v1/customer/stores/${shop.slug}/orders/${reference}/quote-acceptance`,
      { headers: { Authorization: `Bearer ${token}` }, data: { quoteVersion: 1 } },
    );
    expect(stale.status()).toBe(409);
    expect(((await stale.json()) as Json).code).toBe('QUOTE_SUPERSEDED');
    // Another customer cannot see or answer it.
    const strangerToken = await signInBearer(api, newUser());
    const foreign = await api.post(
      `${URLS.customer}/api/v1/customer/stores/${shop.slug}/orders/${reference}/quote-acceptance`,
      { headers: { Authorization: `Bearer ${strangerToken}` }, data: { quoteVersion: 2 } },
    );
    expect(foreign.status()).toBe(404);

    // The customer sees the latest quote and accepts it in the Mini App.
    const c = await customerWindow(browser, user);
    await openStore(c.page, shop.slug, `/orders/${reference}`);
    await expect(c.page.getByRole('heading', { level: 1, name: `Order ${reference}` })).toBeVisible();
    await expect(c.page.getByText('Delivery fee from the store')).toBeVisible();
    await expect(c.page.getByText('$12.00').first()).toBeVisible();
    await c.page.getByRole('button', { name: 'Accept and confirm order' }).click();
    await expect(c.page.getByText('You accepted the delivery fee. Your order is confirmed.')).toBeVisible();
    await c.context.close();

    const after = await seller.call('GET', `/seller/stores/${shop.storeId}/orders/${orderId}`);
    expect(after.status).toBe('CONFIRMED');
    expect(after.total).toEqual({ amount: '12.00', currency: 'USD' });
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 10, reserved: 2 });
    await api.dispose();
  });
});
