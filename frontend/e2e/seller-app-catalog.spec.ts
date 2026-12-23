import { expect, test } from './diagnostics';
import { SellerApi } from './acceptance/fixtures';
import { signInitData, STRONG_PASSWORD } from './support';

/**
 * PROMPT-014C seller journeys through the seller-only Telegram gateway against the REAL backend:
 * one-step products, categories, options, stock, visibility and archiving with a Seller Mini App
 * credential; tenant isolation between two Telegram sellers; uploads still closed with a valid
 * credential; and the same data seen from the seller website (one backend, one set of rules).
 * Needs the QA stack's seller gateway and its synthetic bot token. All data synthetic.
 */
const GATEWAY = process.env.TELECART_E2E_SELLER_GATEWAY_URL;
const BOT_TOKEN = process.env.TELECART_TELEGRAM_BOT_TOKEN;

test.skip(!GATEWAY || !BOT_TOKEN, 'seller gateway URL or synthetic bot token not provided');
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'desktop', 'API journeys run once'));

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

class AppSeller {
  constructor(private readonly token: string) {}

  async call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const r = await fetch(`${GATEWAY}/api/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await r.text();
    return { status: r.status, body: (text ? JSON.parse(text) : {}) as Json };
  }

  async ok(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const r = await this.call(method, path, body, headers);
    expect(r.status, `${method} ${path}: ${JSON.stringify(r.body).slice(0, 300)}`).toBeLessThan(300);
    return r.body;
  }
}

const idem = () => ({ 'Idempotency-Key': crypto.randomUUID() });
const usd = (amount: string) => ({ amount, currency: 'USD' });

async function launch(): Promise<string> {
  const initData = signInitData(700_000_000 + Math.floor(Math.random() * 1e8), 'CatalogQA');
  const r = await fetch(`${GATEWAY}/api/v1/seller/telegram-auth/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ initData }),
  });
  expect(r.status).toBe(200);
  return ((await r.json()) as Json).enrolmentTicket as string;
}

async function telegramSeller(): Promise<AppSeller> {
  const r = await fetch(`${GATEWAY}/api/v1/seller/telegram-auth/registrations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enrolmentTicket: await launch(), acceptedTermsVersion: 'provisional-2026-12' }),
  });
  expect(r.status).toBe(201);
  return new AppSeller(((await r.json()) as Json).accessToken as string);
}

async function newStore(s: AppSeller) {
  const slug = `qa-c${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`.slice(0, 30);
  return s.ok('POST', '/seller/stores', { name: 'QA Catalog Shop', slug, primaryCurrency: 'USD' }, idem());
}

test('a Telegram seller manages products, categories, options and stock through the gateway', async () => {
  const s = await telegramSeller();
  const store = (await newStore(s)).storeId as string;
  const base = `/seller/stores/${store}`;

  // 1. A simple product as a draft, then edited and added to the store.
  const key = crypto.randomUUID();
  const draftBody = { name: { en: 'QA Tea' }, price: usd('2.50'), initialStock: 3, intent: 'DRAFT' };
  const draft = await s.ok('POST', `${base}/quick-products`, draftBody, { 'Idempotency-Key': key });
  expect(draft.outcome).toBe('SAVED_AS_DRAFT');
  const tea = draft.product.productId as string;
  const replay = await s.ok('POST', `${base}/quick-products`, draftBody, { 'Idempotency-Key': key });
  expect(replay.product.productId).toBe(tea);
  const edited = await s.ok(
    'PATCH',
    `${base}/products/${tea}`,
    { name: { en: 'QA Green Tea', km: 'តែបៃតង' }, basePrice: usd('2.75') },
    { 'If-Match': `"${draft.product.version}"` },
  );
  expect(edited.name.en).toBe('QA Green Tea');
  // A stale version is refused instead of overwriting the newer change.
  const stale = await s.call(
    'PATCH',
    `${base}/products/${tea}`,
    { name: { en: 'Old' } },
    { 'If-Match': `"${draft.product.version}"` },
  );
  expect(stale.status).toBe(412);
  expect(
    (await s.ok('POST', `${base}/products/${tea}/status-transitions`, { action: 'ACTIVATE' })).status,
  ).toBe('ACTIVE');

  // 3. A category with a subcategory, assigned to the product.
  const drinks = await s.ok('POST', `${base}/categories`, { name: { en: 'QA Drinks' } });
  const hot = await s.ok('POST', `${base}/categories`, {
    name: { en: 'QA Hot' },
    parentId: drinks.categoryId,
  });
  const current = await s.ok('GET', `${base}/products/${tea}`);
  await s.ok(
    'PATCH',
    `${base}/products/${tea}`,
    { categoryId: hot.categoryId },
    { 'If-Match': `"${current.version}"` },
  );
  const filtered = await s.ok('GET', `${base}/products?categoryId=${hot.categoryId}`);
  expect(filtered.items.map((p: Json) => p.productId)).toEqual([tea]);
  // A category in use cannot be removed.
  expect((await s.call('DELETE', `${base}/categories/${hot.categoryId}`)).status).toBe(409);

  // 4–5. A product with options in one step, then stock per option.
  const shirt = await s.ok(
    'POST',
    `${base}/products`,
    { type: 'VARIABLE', name: { en: 'QA Shirt' }, basePrice: usd('10') },
    idem(),
  );
  const configured = await s.ok(
    'POST',
    `${base}/products/${shirt.productId}/variant-configuration`,
    {
      attributes: [{ name: { en: 'Size' }, values: [{ en: 'S' }, { en: 'M' }] }],
      variants: [
        { attributeValues: [{ en: 'S' }], initialStock: 2 },
        { attributeValues: [{ en: 'M' }], price: usd('12'), initialStock: 0 },
      ],
    },
    { ...idem(), 'If-Match': `"${shirt.version}"` },
  );
  const [small, medium] = configured.variants as [Json, Json];
  await s.ok(
    'POST',
    `${base}/inventory/adjustments`,
    { skuId: medium.skuId, type: 'RESTOCK', quantityDelta: '4', reasonNote: 'New stock arrived' },
    idem(),
  );
  await s.ok(
    'POST',
    `${base}/inventory/adjustments`,
    { skuId: small.skuId, type: 'EXTERNAL_SALE', quantityDelta: '1' },
    idem(),
  );
  const tooMany = await s.call(
    'POST',
    `${base}/inventory/adjustments`,
    { skuId: small.skuId, type: 'EXTERNAL_SALE', quantityDelta: '9' },
    idem(),
  );
  expect([409, 422]).toContain(tooMany.status);
  const stock = await s.ok('GET', `${base}/inventory?productId=${shirt.productId}`);
  const bySku = Object.fromEntries((stock.items as Json[]).map((b) => [b.skuId, b.onHand]));
  expect(bySku[small.skuId]).toBe(1);
  expect(bySku[medium.skuId]).toBe(4);
  const history = await s.ok('GET', `${base}/inventory/movements?skuId=${medium.skuId}`);
  expect(history.items[0].productName.en).toBe('QA Shirt');

  // 6–7. Hide and show; archive keeps the product and its history.
  await s.ok('POST', `${base}/products/${shirt.productId}/status-transitions`, { action: 'ACTIVATE' });
  expect(
    (await s.ok('POST', `${base}/products/${shirt.productId}/status-transitions`, { action: 'HIDE' })).status,
  ).toBe('HIDDEN');
  expect(
    (await s.ok('POST', `${base}/products/${shirt.productId}/status-transitions`, { action: 'UNHIDE' }))
      .status,
  ).toBe('ACTIVE');
  expect(
    (await s.ok('POST', `${base}/products/${tea}/status-transitions`, { action: 'ARCHIVE' })).status,
  ).toBe('ARCHIVED');
  expect((await s.ok('GET', `${base}/products/${tea}`)).status).toBe('ARCHIVED');

  // 10. The store is still a draft: an active product does not publish it, and publishing stays gated.
  const publish = await s.call('POST', `${base}/publication`, {});
  expect(publish.status).toBeGreaterThanOrEqual(400);
  expect((await s.ok('GET', base)).status).toBe('DRAFT');

  // 11. Uploads stay closed with a valid credential, and a multipart quick product never reaches the backend.
  for (const [method, path, type] of [
    ['POST', `${base}/products/${shirt.productId}/images`, 'multipart/form-data; boundary=x'],
    ['POST', `${base}/quick-products`, 'multipart/form-data; boundary=x'],
    ['DELETE', `${base}/products/${shirt.productId}/images/${crypto.randomUUID()}`, 'application/json'],
    ['POST', `${base}/inventory/bulk-adjustments`, 'application/json'],
  ] as const) {
    const r = await s.call(method, path, undefined, { 'Content-Type': type });
    expect(r.status, `${method} ${path}`).toBe(404);
    expect(r.body.correlationId, `${method} ${path}`).toBeUndefined();
  }
});

test('8. two Telegram sellers cannot reach each other’s catalog or stock', async () => {
  const a = await telegramSeller();
  const b = await telegramSeller();
  const storeA = (await newStore(a)).storeId as string;
  const storeB = (await newStore(b)).storeId as string;
  const made = await a.ok(
    'POST',
    `/seller/stores/${storeA}/quick-products`,
    { name: { en: 'QA Private' }, price: usd('4'), initialStock: 2, intent: 'ADD_TO_STORE' },
    idem(),
  );
  const productId = made.product.productId as string;
  const skuId = made.product.variants[0].skuId as string;
  for (const [method, path, body] of [
    ['GET', `/seller/stores/${storeA}/products`, undefined],
    ['GET', `/seller/stores/${storeA}/products/${productId}`, undefined],
    ['GET', `/seller/stores/${storeA}/inventory`, undefined],
    ['GET', `/seller/stores/${storeA}/categories`, undefined],
    ['POST', `/seller/stores/${storeA}/products/${productId}/status-transitions`, { action: 'HIDE' }],
    [
      'POST',
      `/seller/stores/${storeA}/inventory/adjustments`,
      { skuId, type: 'RESTOCK', quantityDelta: '5', reasonNote: 'x' },
    ],
    ['GET', `/seller/stores/${storeB}/products/${productId}`, undefined],
    [
      'POST',
      `/seller/stores/${storeB}/inventory/adjustments`,
      { skuId, type: 'RESTOCK', quantityDelta: '5', reasonNote: 'x' },
    ],
  ] as const) {
    const r = await b.call(method, path, body, method === 'POST' ? idem() : {});
    expect([403, 404], `${method} ${path}`).toContain(r.status);
    expect(JSON.stringify(r.body)).not.toContain('QA Private');
  }
  const still = await a.ok('GET', `/seller/stores/${storeA}/inventory?productId=${productId}`);
  expect(still.items[0].onHand).toBe(2);
});

test('9. the seller website and the Seller Mini App see the same catalog and stock', async ({ page }) => {
  const website = await new SellerApi(page).register();
  const store = (await website.store('USD', 'QA Shared Shop')).storeId as string;
  // The same seller connects Telegram sign-in with the website username and password.
  const r = await fetch(`${GATEWAY}/api/v1/seller/telegram-auth/account-links`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      enrolmentTicket: await launch(),
      username: website.username,
      password: STRONG_PASSWORD,
    }),
  });
  expect(r.status).toBe(201);
  const app = new AppSeller(((await r.json()) as Json).accessToken as string);
  const base = `/seller/stores/${store}`;

  // Made in Telegram, seen on the website.
  const made = await app.ok(
    'POST',
    `${base}/quick-products`,
    { name: { en: 'QA Basket' }, price: usd('6'), initialStock: 4, intent: 'ADD_TO_STORE' },
    idem(),
  );
  const productId = made.product.productId as string;
  const category = await app.ok('POST', `${base}/categories`, { name: { en: 'QA Home' } });
  await app.ok(
    'PATCH',
    `${base}/products/${productId}`,
    { categoryId: category.categoryId },
    { 'If-Match': `"${made.product.version}"` },
  );
  const seen = await website.call('GET', `${base}/products/${productId}`);
  expect(seen.status).toBe('ACTIVE');
  expect(seen.categoryId).toBe(category.categoryId);
  expect((await website.call('GET', `${base}/categories`)).items as Json[]).toEqual(
    expect.arrayContaining([expect.objectContaining({ categoryId: category.categoryId })]),
  );
  const [balance] = (await website.call('GET', `${base}/inventory?productId=${productId}`)).items as [Json];
  expect(balance.onHand).toBe(4);

  // Changed on the website, seen in Telegram.
  await website.call(
    'PATCH',
    `${base}/products/${productId}`,
    { name: { en: 'QA Basket Large' } },
    { 'If-Match': `"${seen.version}"` },
  );
  await website.adjust(store, String(balance.skuId), 'RESTOCK', '2', 'Website restock');
  await website.transition(store, productId, 'HIDE');
  const inApp = await app.ok('GET', `${base}/products/${productId}`);
  expect(inApp.name.en).toBe('QA Basket Large');
  expect(inApp.status).toBe('HIDDEN');
  expect((await app.ok('GET', `${base}/inventory?productId=${productId}`)).items[0].onHand).toBe(6);
});
