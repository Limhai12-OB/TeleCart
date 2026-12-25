import type { APIRequestContext } from '@playwright/test';
import { expect, test, type Json, type SellerApi } from './acceptance/fixtures';
import {
  activateOnlineMethod,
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
 * PROMPT-017 real-backend journeys (targeted, INTEGRATION_VERIFICATION): a paid cancellation request with
 * its refund, a return with inspection, restock and refund, and a cash shortfall resolved before
 * completion. Seller actions use the real seller API; the customer asks, acknowledges and reads statuses
 * in the real Customer Mini App. Synthetic data in the isolated QA or CI database only.
 */
test.skip(!PSQL, 'TELECART_E2E_PSQL not set (isolated QA or CI database only)');
test.skip(!process.env.TELECART_TELEGRAM_BOT_TOKEN, 'synthetic TELECART_TELEGRAM_BOT_TOKEN not set');

const stock = async (seller: SellerApi, storeId: string, skuId: string) => {
  const page = await seller.call('GET', `/seller/stores/${storeId}/inventory?limit=100`);
  const row = (page.items as Json[]).find((b) => b.skuId === skuId);
  return { onHand: Number(row?.onHand), reserved: Number(row?.reserved) };
};

async function requestPickup(
  api: APIRequestContext,
  token: string,
  slug: string,
  skuId: string,
  paymentMethod: string,
) {
  const auth = { Authorization: `Bearer ${token}` };
  const base = `${URLS.customer}/api/v1/customer/stores/${slug}`;
  expect(
    (await api.put(`${base}/cart/items/${skuId}`, { headers: auth, data: { quantity: 1 } })).status(),
  ).toBe(200);
  const quote = (await (await api.post(`${base}/checkout/quotes`, { headers: auth })).json()) as Json;
  const submit = await api.post(`${base}/orders`, {
    headers: { ...auth, 'Idempotency-Key': crypto.randomUUID() },
    data: {
      fulfillmentMethod: 'PICKUP',
      paymentMethod,
      contactName: 'Synthetic Customer',
      contactPhone: '012345678',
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

const order = (seller: SellerApi, storeId: string, orderId: string) =>
  seller.call('GET', `/seller/stores/${storeId}/orders/${orderId}`);

/** POST a seller action with the order's current version; `path` is relative to the store. */
async function act(
  seller: SellerApi,
  storeId: string,
  orderId: string,
  path: string,
  body: Json = {},
  expected?: number[],
) {
  const current = await order(seller, storeId, orderId);
  return seller.call(
    'POST',
    `/seller/stores/${storeId}/${path}`,
    { expectedVersion: Number(current.version), ...body },
    seller.idem(),
    expected,
  );
}

async function cashPickupCollected(
  seller: SellerApi,
  storeId: string,
  orderId: string,
  browser: Parameters<typeof customerWindow>[0],
  user: number,
  slug: string,
  reference: string,
  cash: string,
) {
  await act(seller, storeId, orderId, `orders/${orderId}/acceptance`);
  await act(seller, storeId, orderId, `orders/${orderId}/fulfillment/ready-for-pickup`);
  const c = await customerWindow(browser, user);
  await openStore(c.page, slug, `/orders/${reference}`);
  const code = ((await c.page.getByTestId('pickup-code').textContent()) ?? '').replace(/\D/g, '').slice(0, 6);
  await c.context.close();
  return act(seller, storeId, orderId, `orders/${orderId}/fulfillment/collection`, {
    pickupCode: code,
    cashAmountReceived: cash,
  });
}

const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10); // Cambodia date

test.describe('@customer cancellations, returns and refunds (PROMPT-017)', () => {
  test('paid cancellation request: customer asks, seller approves once, refund recorded and acknowledged', async ({
    seller,
    browser,
    playwright,
  }) => {
    const shop = await buildShop(seller, 'QA After Cancel');
    await makeOrderable(seller, shop.storeId);
    const base = `/seller/stores/${shop.storeId}`;
    const bank = ((await seller.call('GET', `${base}/payment-settings`)).methods as Json[]).find(
      (m) => m.method === 'BANK_TRANSFER',
    );
    await seller.call(
      'PUT',
      `${base}/payment-settings/methods/BANK_TRANSFER`,
      {
        enabled: true,
        accountName: 'Synthetic Seller',
        bankName: 'Synthetic Bank',
        accountNumber: '000123456789',
      },
      { 'If-Match': `"${String(bank?.version ?? 0)}"` },
    );
    activateOnlineMethod(shop.storeId, 'BANK_TRANSFER');
    const user = newUser();
    const api = await playwright.request.newContext();
    const token = await signInBearer(api, user);
    const created = await requestPickup(api, token, shop.slug, shop.mugSku, 'BANK_TRANSFER');
    const orderId = String(created.orderId);
    const reference = String(created.reference);
    await act(seller, shop.storeId, orderId, `orders/${orderId}/acceptance`);
    const checklist = {
      fundsInOwnAccount: true,
      amountMatches: true,
      currencyMatches: true,
      recipientMatches: true,
    };
    const verified = await act(seller, shop.storeId, orderId, `orders/${orderId}/payment/verification`, {
      amountReceived: '5.00',
      checklist,
    });
    expect((verified.payment as Json).status).toBe('VERIFIED');
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 10, reserved: 1 });

    // The customer asks to cancel in the Mini App.
    const c = await customerWindow(browser, user);
    await openStore(c.page, shop.slug, `/orders/${reference}`);
    await c.page.getByTestId('request-cancellation').click();
    await c.page.getByRole('radio', { name: 'I changed my mind' }).check();
    await c.page.getByRole('button', { name: 'Send request' }).click();
    await expect(c.page.getByTestId('customer-cancellation')).toContainText('Waiting for the seller');
    await c.context.close();

    const pending = await order(seller, shop.storeId, orderId);
    const request = pending.cancellationRequest as Json;
    expect(request.status).toBe('SUBMITTED');
    expect(pending.allowedActions).toContain('APPROVE_CANCELLATION');
    // Collection is refused while the request is open (RD-G02).
    await act(seller, shop.storeId, orderId, `orders/${orderId}/fulfillment/ready-for-pickup`);
    await act(
      seller,
      shop.storeId,
      orderId,
      `orders/${orderId}/fulfillment/collection`,
      { pickupCode: '000000' },
      [409],
    );

    const approved = await act(
      seller,
      shop.storeId,
      orderId,
      `cancellation-requests/${String(request.requestId)}/approval`,
    );
    expect(approved.status).toBe('CANCELLED');
    expect(approved.endReason).toBe('CANCELLATION_APPROVED');
    expect((approved.payment as Json).status).toBe('REFUND_PENDING');
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 10, reserved: 0 });
    // Approving again does not release twice.
    await act(
      seller,
      shop.storeId,
      orderId,
      `cancellation-requests/${String(request.requestId)}/approval`,
      {},
      [409],
    );
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 10, reserved: 0 });

    const refund = (approved.refunds as Json[])[0] as Json;
    expect(refund.reason).toBe('CANCELLATION');
    expect(refund.amount).toEqual({ amount: '5.00', currency: 'USD' });
    const refundPath = `refunds/${String(refund.refundId)}`;
    await act(seller, shop.storeId, orderId, `${refundPath}/progress`, { action: 'ACKNOWLEDGE' });
    await act(seller, shop.storeId, orderId, `${refundPath}/progress`, { action: 'INITIATE' });
    const completion = {
      amount: '5.00',
      method: 'BANK_TRANSFER',
      refundedOn: today(),
      reference: 'SYN-RF-1',
    };
    await act(
      seller,
      shop.storeId,
      orderId,
      `${refundPath}/completion`,
      { ...completion, amount: '6.00' },
      [422],
    );
    const done = await act(seller, shop.storeId, orderId, `${refundPath}/completion`, completion);
    expect((done.payment as Json).status).toBe('REFUNDED');
    await act(seller, shop.storeId, orderId, `${refundPath}/completion`, completion, [409]);

    // The customer sees the seller's record (not a bank confirmation) and confirms receipt.
    const again = await customerWindow(browser, user);
    await openStore(again.page, shop.slug, `/orders/${reference}`);
    const card = again.page.getByTestId('customer-refund');
    await expect(card).toContainText('Recorded by the seller, not a bank confirmation');
    await card.getByRole('button', { name: 'I received the refund' }).click();
    await expect(card).toContainText('Closed');
    await again.context.close();
    await api.dispose();
  });

  test('return: customer asks in the app, seller receives and inspects, sellable unit restocks once, refund owed', async ({
    seller,
    browser,
    playwright,
  }) => {
    const shop = await buildShop(seller, 'QA After Return');
    await makeOrderable(seller, shop.storeId);
    const user = newUser();
    const api = await playwright.request.newContext();
    const token = await signInBearer(api, user);
    const created = await requestPickup(api, token, shop.slug, shop.mugSku, 'CASH_ON_PICKUP');
    const orderId = String(created.orderId);
    const reference = String(created.reference);
    const collected = await cashPickupCollected(
      seller,
      shop.storeId,
      orderId,
      browser,
      user,
      shop.slug,
      reference,
      '5.00',
    );
    expect(collected.status).toBe('COMPLETED');
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 9, reserved: 0 });

    const c = await customerWindow(browser, user);
    await openStore(c.page, shop.slug, `/orders/${reference}`);
    await expect(c.page.getByTestId('customer-returns')).toContainText('Cambodia time');
    await c.page.getByTestId('request-return').click();
    const form = c.page.getByTestId('return-form');
    const returnKind = form.getByRole('radio', { name: 'Return' });
    if (await returnKind.count()) await returnKind.check();
    await form.getByRole('radio', { name: 'Defective' }).check();
    await form.getByRole('button', { name: 'One more Enamel Mug' }).click();
    await form.getByRole('button', { name: 'Send request' }).click();
    await expect(c.page.getByTestId('customer-return')).toContainText('Waiting for the seller');
    await c.context.close();

    const requested = await order(seller, shop.storeId, orderId);
    const ret = (requested.returnRequests as Json[])[0] as Json;
    const lineId = String(((ret.items as Json[])[0] as Json).lineId);
    const path = `return-requests/${String(ret.returnId)}`;
    await act(seller, shop.storeId, orderId, `${path}/decision`, { decision: 'APPROVE' });
    await act(seller, shop.storeId, orderId, `${path}/receipt`, { items: [{ lineId, receivedQuantity: 1 }] });
    const inspection = { items: [{ lineId, sellableQuantity: 1, notSellableQuantity: 0 }] };
    await act(seller, shop.storeId, orderId, `${path}/inspection`, inspection);
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 10, reserved: 0 });
    await act(seller, shop.storeId, orderId, `${path}/inspection`, inspection, [409]);
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 10, reserved: 0 });
    const resolved = await act(seller, shop.storeId, orderId, `${path}/resolution`, {});
    expect(resolved.status).toBe('COMPLETED');
    const refund = (resolved.refunds as Json[]).find((r) => r.reason === 'RETURN') as Json;
    // Only item returned is the whole order: merchandise 5.00 (pickup has no delivery fee).
    expect(refund.amount).toEqual({ amount: '5.00', currency: 'USD' });
    expect((resolved.payment as Json).status).toBe('REFUND_PENDING');

    const again = await customerWindow(browser, user);
    await openStore(again.page, shop.slug, `/orders/${reference}`);
    await expect(again.page.getByTestId('customer-return')).toContainText('Resolved');
    await expect(again.page.getByTestId('customer-refund')).toContainText('Refund owed');
    await again.context.close();
    await api.dispose();
  });

  test('cash shortfall blocks completion until the balance is collected (no waiver)', async ({
    seller,
    browser,
    playwright,
  }) => {
    const shop = await buildShop(seller, 'QA After Cash');
    await makeOrderable(seller, shop.storeId);
    const user = newUser();
    const api = await playwright.request.newContext();
    const token = await signInBearer(api, user);
    const created = await requestPickup(api, token, shop.slug, shop.mugSku, 'CASH_ON_PICKUP');
    const orderId = String(created.orderId);
    const short = await cashPickupCollected(
      seller,
      shop.storeId,
      orderId,
      browser,
      user,
      shop.slug,
      String(created.reference),
      '4.00',
    );
    expect(short.status).toBe('CONFIRMED');
    expect((short.payment as Json).cashOutstanding).toEqual({ amount: '1.00', currency: 'USD' });
    expect(short.allowedActions).toContain('RECORD_CASH_ADJUSTMENT');
    await act(
      seller,
      shop.storeId,
      orderId,
      `orders/${orderId}/payment/cash-adjustments`,
      { kind: 'ADDITIONAL_COLLECTED', amount: '2.00' },
      [422],
    );
    const settled = await act(seller, shop.storeId, orderId, `orders/${orderId}/payment/cash-adjustments`, {
      kind: 'ADDITIONAL_COLLECTED',
      amount: '1.00',
    });
    expect(settled.status).toBe('COMPLETED');
    await api.dispose();
  });
});
