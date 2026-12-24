import { execFileSync } from 'node:child_process';
import type { APIRequestContext, Browser, BrowserContext, Page } from '@playwright/test';
import { expect, type Json, type SellerApi } from './acceptance/fixtures';
import { signInitData, URLS } from './support';

/**
 * Shared real-backend store fixture (PROMPT-015 storefront, PROMPT-016A checkout): a synthetic seller
 * builds a store through the real API; publication stays gated in the product (OI-019 legal gate), so the
 * published state is a TEST-ONLY database fixture run with the isolated QA or CI database's own superuser.
 */
export const PSQL = process.env.TELECART_E2E_PSQL;
const UUID = /^[0-9a-f-]{36}$/;

/** Test-only fixture: marks a synthetic store published or another status directly in the QA database. */
export function setStatus(storeId: string, status: 'PUBLISHED' | 'PAUSED' | 'SUSPENDED') {
  if (!UUID.test(storeId)) throw new Error('not a store id');
  const [command, ...args] = (PSQL ?? '').split(' ');
  execFileSync(command ?? 'false', args, {
    input: `UPDATE telecart.store SET status = '${status}', published_at = COALESCE(published_at, now()) WHERE id = '${storeId}';\n`,
    stdio: ['pipe', 'ignore', 'inherit'],
  });
}

/**
 * Test-only fixture (PROMPT-016C): activates a synthetic store's bank-transfer details as if the
 * administrator's ownership review had verified them (the review flow itself is not under test here).
 */
export function activateOnlineMethod(storeId: string, method: 'BANK_TRANSFER' | 'KHQR') {
  if (!UUID.test(storeId)) throw new Error('not a store id');
  const [command, ...args] = (PSQL ?? '').split(' ');
  execFileSync(command ?? 'false', args, {
    input:
      `UPDATE telecart.payment_method_config c SET enabled = true, status = 'ACTIVE', verified_history_id = ` +
      `(SELECT h.id FROM telecart.payment_method_config_history h WHERE h.config_id = c.id ORDER BY h.occurred_at DESC LIMIT 1) ` +
      `WHERE c.store_id = '${storeId}' AND c.method = '${method}';\n` +
      `UPDATE telecart.payment_config_review r SET status = 'VERIFIED', decided_at = now(), ` +
      `decision_reason = 'TEST-ONLY fixture (isolated QA database)' FROM telecart.payment_method_config c ` +
      `WHERE r.config_id = c.id AND r.status = 'FLAGGED' AND c.store_id = '${storeId}' AND c.method = '${method}';\n`,
    stdio: ['pipe', 'ignore', 'inherit'],
  });
}

export const usd = (amount: string) => ({ amount, currency: 'USD' });

export interface Shop {
  storeId: string;
  slug: string;
  mug: string;
  mugSku: string;
  shirt: string;
  sBlack: string;
  mBlack: string;
  sWhite: string;
}

/** Builds a published synthetic store: a simple product, a variable one with a sold-out option, a category. */
export async function buildShop(seller: SellerApi, name: string): Promise<Shop> {
  const store = await seller.store('USD', name);
  const storeId = String(store.storeId);
  const clothing = await seller.category(storeId, 'Clothing');
  const mug = await seller.simple(storeId, 'Enamel Mug', '5.00');
  const mugSku = String(((mug.variants as Json[])[0] as Json).skuId);
  await seller.adjust(storeId, mugSku, 'INITIAL_STOCK', '10');
  const shirt = await seller.variable(storeId, 'Classic Cotton T-Shirt', '12.00', {
    Size: ['S', 'M'],
    Color: ['Black', 'White'],
  });
  const shirtId = String(shirt.productId);
  const sBlack = String((await seller.variant(storeId, shirtId, ['S', 'Black'])).skuId);
  const mBlack = String((await seller.variant(storeId, shirtId, ['M', 'Black'], undefined, '14.50')).skuId);
  const sWhite = String((await seller.variant(storeId, shirtId, ['S', 'White'])).skuId);
  await seller.adjust(storeId, sBlack, 'INITIAL_STOCK', '5');
  await seller.adjust(storeId, mBlack, 'INITIAL_STOCK', '3');
  const current = await seller.call('GET', `/seller/stores/${storeId}/products/${shirtId}`);
  await seller.call(
    'PATCH',
    `/seller/stores/${storeId}/products/${shirtId}`,
    { categoryId: clothing.categoryId },
    { 'If-Match': `"${String(current.version)}"` },
  );
  await seller.transition(storeId, String(mug.productId), 'ACTIVATE');
  await seller.transition(storeId, shirtId, 'ACTIVATE');
  setStatus(storeId, 'PUBLISHED');
  return {
    storeId,
    slug: String(store.slug),
    mug: String(mug.productId),
    mugSku,
    shirt: shirtId,
    sBlack,
    mBlack,
    sWhite,
  };
}

/** A customer Mini App window signed in as one Telegram user; every open uses fresh signed data. */
export async function customerWindow(
  browser: Browser,
  userId: number,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext();
  await context.addInitScript(
    ([data]) => {
      localStorage.setItem('telecart.language', 'en');
      (window as unknown as { Telegram: unknown }).Telegram = {
        WebApp: {
          initData: data,
          platform: 'android',
          version: '10.1',
          colorScheme: 'light',
          initDataUnsafe: {},
        },
      };
    },
    [signInitData(userId, 'Synthetic')],
  );
  return { context, page: await context.newPage() };
}

export async function openStore(page: Page, slug: string, rest = '') {
  const signed = page.waitForResponse((r) => r.url().endsWith('/api/v1/customer/auth/telegram-sessions'));
  await page.goto(`${URLS.customer}/s/${slug}${rest}`);
  expect((await signed).status()).toBe(201);
}

export const newUser = () => 800_000_000 + Math.floor(Math.random() * 100_000_000);

/** Makes a built shop able to take order requests: all three ways to receive, cash payments, a return choice. */
export async function makeOrderable(seller: SellerApi, storeId: string) {
  const base = `/seller/stores/${storeId}`;
  const settings = await seller.call('GET', `${base}/fulfillment-settings`);
  await seller.call(
    'PUT',
    `${base}/fulfillment-settings`,
    {
      pickupEnabled: true,
      deliveryByAppEnabled: true,
      deliveryByStoreEnabled: true,
      pickup: { enabled: true, location: 'Synthetic stall 12, Phnom Penh' },
    },
    { 'If-Match': `"${String(settings.version)}"` },
  );
  for (const method of ['CASH_ON_DELIVERY', 'CASH_ON_PICKUP']) {
    const payments = await seller.call('GET', `${base}/payment-settings`);
    const current = (payments.methods as Json[]).find((m) => m.method === method);
    await seller.call(
      'PUT',
      `${base}/payment-settings/methods/${method}`,
      { enabled: true },
      { 'If-Match': `"${String(current?.version ?? 0)}"` },
    );
  }
  await seller.call(
    'POST',
    `${base}/policies`,
    { returnPreference: 'RETURNS_7_DAYS' },
    { 'Idempotency-Key': crypto.randomUUID() },
  );
}

/** Signs a synthetic Telegram customer in for direct API calls; returns the bearer token. */
export async function signInBearer(api: APIRequestContext, userId: number) {
  const r = await api.post(`${URLS.customer}/api/v1/customer/auth/telegram-sessions`, {
    data: { initData: signInitData(userId, 'Synthetic') },
  });
  expect(r.status()).toBe(201);
  return String(((await r.json()) as Json).accessToken);
}
