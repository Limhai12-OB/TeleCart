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
 * PROMPT-016C real-backend journeys (targeted, INTEGRATION_VERIFICATION): the successful online-payment
 * journey (bank transfer, delivery by store) and the cash journey (cash at pickup with the pickup code).
 * Seller actions go through the real seller API; the customer pays, reports and reads the pickup code in
 * the real Customer Mini App. Stores are published and the bank details activated with TEST-ONLY database
 * fixtures in the isolated QA or CI database. Synthetic data only.
 */
test.skip(!PSQL, 'TELECART_E2E_PSQL not set (isolated QA or CI database only)');
test.skip(!process.env.TELECART_TELEGRAM_BOT_TOKEN, 'synthetic TELECART_TELEGRAM_BOT_TOKEN not set');

const stock = async (seller: SellerApi, storeId: string, skuId: string) => {
  const page = await seller.call('GET', `/seller/stores/${storeId}/inventory?limit=100`);
  const row = (page.items as Json[]).find((b) => b.skuId === skuId);
  return { onHand: Number(row?.onHand), reserved: Number(row?.reserved) };
};

async function requestOrder(
  api: APIRequestContext,
  token: string,
  slug: string,
  skuId: string,
  quantity: number,
  method: 'PICKUP' | 'DELIVERY_BY_STORE',
  paymentMethod: string,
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
      paymentMethod,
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

const order = (seller: SellerApi, storeId: string, orderId: string) =>
  seller.call('GET', `/seller/stores/${storeId}/orders/${orderId}`);

async function command(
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
    `/seller/stores/${storeId}/orders/${orderId}/${path}`,
    { expectedVersion: Number(current.version), ...body },
    seller.idem(),
    expected,
  );
}

test.describe('@customer payments and fulfillment (PROMPT-016C)', () => {
  test('bank transfer: instructions, "I have paid", manual verification, dispatch deducts once, delivered completes', async ({
    seller,
    browser,
    playwright,
  }) => {
    const shop = await buildShop(seller, 'QA Pay Transfer');
    await makeOrderable(seller, shop.storeId);
    const base = `/seller/stores/${shop.storeId}`;
    const payments = await seller.call('GET', `${base}/payment-settings`);
    const bank = (payments.methods as Json[]).find((m) => m.method === 'BANK_TRANSFER');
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
    const created = await requestOrder(
      api,
      token,
      shop.slug,
      shop.mugSku,
      2,
      'DELIVERY_BY_STORE',
      'BANK_TRANSFER',
    );
    const orderId = String(created.orderId);
    const reference = String(created.reference);

    const quoted = await command(seller, shop.storeId, orderId, 'quotes', { deliveryFee: '1.50' });
    expect(quoted.status).toBe('AWAITING_ACCEPTANCE');
    const accept = await api.post(
      `${URLS.customer}/api/v1/customer/stores/${shop.slug}/orders/${reference}/quote-acceptance`,
      { headers: { Authorization: `Bearer ${token}` }, data: { quoteVersion: 1 } },
    );
    expect(accept.status()).toBe(200);

    // Payable from the acceptance: instructions snapshot, a deadline, nothing deducted.
    const payable = await order(seller, shop.storeId, orderId);
    const payment = payable.payment as Json;
    expect(payment.status).toBe('AWAITING_PAYMENT');
    expect(payment.amountDue).toEqual({ amount: '11.50', currency: 'USD' });
    expect(typeof payment.deadline).toBe('string');
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 10, reserved: 2 });
    // Fulfillment that needs a verified payment is refused.
    await command(seller, shop.storeId, orderId, 'fulfillment/dispatch', {}, [409]);

    // The customer sees the instructions and reports the payment in the Mini App.
    const c = await customerWindow(browser, user);
    await openStore(c.page, shop.slug, `/orders/${reference}`);
    const instructions = c.page.getByTestId('payment-instructions');
    await expect(instructions).toBeVisible();
    await expect(instructions.getByRole('textbox', { name: 'Account number' })).toHaveValue('000123456789');
    await expect(instructions.getByRole('textbox', { name: 'Payment reference' })).toHaveValue(reference);
    await c.page.getByRole('button', { name: 'I have paid' }).click();
    await c.page
      .getByRole('textbox', { name: 'Transaction reference from your bank app' })
      .fill('SYN-REF-0001');
    await c.page.getByRole('button', { name: 'Send to the seller' }).click();
    // Wait for the server's answer: the report form closes and the card shows the time of the report.
    await expect(c.page.getByRole('button', { name: 'Send to the seller' })).toHaveCount(0);
    await expect(
      c.page.getByTestId('customer-payment').getByText('Waiting for the seller to check the payment.'),
    ).toBeVisible();

    const reported = await order(seller, shop.storeId, orderId);
    expect((reported.payment as Json).status).toBe('PENDING_VERIFICATION');
    expect((reported.payment as Json).reportedReference).toBe('SYN-REF-0001');

    // A wrong amount cannot be verified; the exact amount with the full checklist can.
    const checklist = {
      fundsInOwnAccount: true,
      amountMatches: true,
      currencyMatches: true,
      recipientMatches: true,
    };
    await command(
      seller,
      shop.storeId,
      orderId,
      'payment/verification',
      { amountReceived: '10.00', checklist, transactionReference: 'SYN-REF-0001' },
      [422],
    );
    const verified = await command(seller, shop.storeId, orderId, 'payment/verification', {
      amountReceived: '11.50',
      checklist,
      transactionReference: 'SYN-REF-0001',
    });
    expect((verified.payment as Json).status).toBe('VERIFIED');
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 10, reserved: 2 });

    // Dispatch deducts on hand and consumes the reservation once; delivered completes the order.
    const dispatched = await command(seller, shop.storeId, orderId, 'fulfillment/dispatch');
    expect((dispatched.fulfillmentProgress as Json).status).toBe('DISPATCHED');
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 8, reserved: 0 });
    await command(seller, shop.storeId, orderId, 'fulfillment/dispatch', {}, [409]);
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 8, reserved: 0 });
    const delivered = await command(seller, shop.storeId, orderId, 'fulfillment/delivery');
    expect(delivered.status).toBe('COMPLETED');
    expect(typeof delivered.completedAt).toBe('string');

    // A reload would replay the signed launch data (refused by design): reopen the Mini App instead.
    await c.context.close();
    const again = await customerWindow(browser, user);
    await openStore(again.page, shop.slug, `/orders/${reference}`);
    await expect(again.page.getByTestId('order-completed')).toBeVisible();
    await again.context.close();
    await api.dispose();
  });

  test('cash at pickup: no advance payment, pickup code required, collection deducts and completes', async ({
    seller,
    browser,
    playwright,
  }) => {
    const shop = await buildShop(seller, 'QA Pay Pickup');
    await makeOrderable(seller, shop.storeId);
    const user = newUser();
    const api = await playwright.request.newContext();
    const token = await signInBearer(api, user);
    const created = await requestOrder(api, token, shop.slug, shop.mugSku, 1, 'PICKUP', 'CASH_ON_PICKUP');
    const orderId = String(created.orderId);
    const reference = String(created.reference);

    const confirmed = await command(seller, shop.storeId, orderId, 'acceptance');
    expect(confirmed.status).toBe('CONFIRMED');
    expect((confirmed.payment as Json).status).toBe('CASH_DUE');
    expect((confirmed.payment as Json).deadline).toBeUndefined();
    const ready = await command(seller, shop.storeId, orderId, 'fulfillment/ready-for-pickup');
    expect((ready.fulfillmentProgress as Json).status).toBe('READY_FOR_PICKUP');
    expect(JSON.stringify(ready)).not.toMatch(/pickupCode"/);

    // The customer sees the code in the Mini App (never the seller).
    const c = await customerWindow(browser, user);
    await openStore(c.page, shop.slug, `/orders/${reference}`);
    const codeText = (await c.page.getByTestId('pickup-code').textContent()) ?? '';
    const code = codeText.replace(/\D/g, '').slice(0, 6);
    expect(code).toMatch(/^[0-9]{6}$/);
    await expect(c.page.getByTestId('customer-payment')).toContainText('$5.00');

    const wrong = code === '000000' ? '111111' : '000000';
    await command(
      seller,
      shop.storeId,
      orderId,
      'fulfillment/collection',
      { pickupCode: wrong, cashAmountReceived: '5.00' },
      [422],
    );
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 10, reserved: 1 });
    const collected = await command(seller, shop.storeId, orderId, 'fulfillment/collection', {
      pickupCode: code,
      cashAmountReceived: '5.00',
    });
    expect(collected.status).toBe('COMPLETED');
    expect((collected.payment as Json).status).toBe('CASH_COLLECTED');
    expect(await stock(seller, shop.storeId, shop.mugSku)).toEqual({ onHand: 9, reserved: 0 });

    await c.context.close();
    const again = await customerWindow(browser, user);
    await openStore(again.page, shop.slug, `/orders/${reference}`);
    await expect(again.page.getByTestId('order-completed')).toBeVisible();
    await expect(again.page.getByTestId('pickup-code')).toHaveCount(0);
    await again.context.close();
    await api.dispose();
  });
});
