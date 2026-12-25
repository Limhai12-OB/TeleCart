import { request as httpRequest } from 'node:http';
import { expect, test } from '@playwright/test';
import { signInitData } from './support';

/**
 * Security tests for the seller-only Telegram gateway (infrastructure/telegram/seller.Caddyfile,
 * PROMPT-014A batch C). Run when TELECART_E2E_SELLER_GATEWAY_URL is set (scripts/qa.sh; CI e2e
 * job). Requests are sent with node:http so paths reach the gateway exactly as written.
 */
const GATEWAY = process.env.TELECART_E2E_SELLER_GATEWAY_URL;

test.skip(
  !GATEWAY,
  'TELECART_E2E_SELLER_GATEWAY_URL not set (start it with scripts/dev.sh seller-gateway-up)',
);
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, testInfo) =>
  test.skip(testInfo.project.name !== 'desktop', 'HTTP-level checks run once'),
);

function raw(method: string, path: string, headers: Record<string, string> = {}, body?: string) {
  const base = new URL(GATEWAY ?? 'http://127.0.0.1:3200');
  return new Promise<{
    status: number;
    headers: Record<string, string | string[] | undefined>;
    body: string;
  }>((resolve, reject) => {
    const req = httpRequest(
      {
        host: base.hostname,
        port: base.port,
        method,
        path,
        headers: { ...headers, ...(body ? { 'Content-Length': Buffer.byteLength(body) } : {}) },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => (data += c.toString()));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: data }));
      },
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

const JSON_TYPE = { 'Content-Type': 'application/json' };

test('serves the Seller Mini App with a restrictive content security policy', async () => {
  const r = await raw('GET', '/');
  expect(r.status).toBe(200);
  expect(r.body).toContain('<title>TeleCart Seller</title>');
  const csp = String(r.headers['content-security-policy']);
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("script-src 'self' https://telegram.org");
  expect(csp).toContain('frame-ancestors https://web.telegram.org');
  expect(r.headers['x-content-type-options']).toBe('nosniff');
  expect(r.headers.server).toBeUndefined();
  expect((await raw('GET', '/account')).status).toBe(200); // SPA route
});

test('forwards the seller app sign-in and account routes to the backend', async () => {
  const invalid = await raw(
    'POST',
    '/api/v1/seller/telegram-auth/sessions',
    JSON_TYPE,
    JSON.stringify({ initData: 'auth_date=1&hash=00' }),
  );
  expect(invalid.status).toBe(401);
  expect(JSON.parse(invalid.body).code).toBe('TELEGRAM_INIT_DATA_INVALID');
  const identity = await raw('GET', '/api/v1/seller/account/identity');
  expect(identity.status).toBe(401);
  expect(JSON.parse(identity.body).correlationId).toBeTruthy();
  const stores = await raw('GET', '/api/v1/seller/stores');
  expect(stores.status).toBe(401);
  expect(JSON.parse(stores.body).correlationId).toBeTruthy();
});

test('signed Telegram data registers a seller through the gateway; cookies never pass either way', async () => {
  test.skip(!process.env.TELECART_TELEGRAM_BOT_TOKEN, 'bot token of the running backend not provided');
  const initData = signInitData(700_000_000 + Math.floor(Math.random() * 1e8), 'SellerGateway');
  const launch = JSON.stringify({ initData });
  const start = await raw('POST', '/api/v1/seller/telegram-auth/sessions', JSON_TYPE, launch);
  expect(start.status).toBe(200);
  expect(start.headers['set-cookie']).toBeUndefined();
  const ticket = JSON.parse(start.body).enrolmentTicket as string;

  const registered = await raw(
    'POST',
    '/api/v1/seller/telegram-auth/registrations',
    JSON_TYPE,
    JSON.stringify({ enrolmentTicket: ticket, acceptedTermsVersion: 'provisional-2026-12' }),
  );
  expect(registered.status).toBe(201);
  expect(registered.headers['set-cookie']).toBeUndefined();
  const token = JSON.parse(registered.body).accessToken as string;
  const bearer = { Authorization: `Bearer ${token}` };

  const identity = await raw('GET', '/api/v1/seller/account/identity', bearer);
  expect(identity.status).toBe(200);
  expect(JSON.parse(identity.body)).toMatchObject({ passwordSet: false });
  expect(identity.headers['set-cookie']).toBeUndefined();

  // Store requests are bounded at 256 KB. Sent with a valid credential so the backend reads the body
  // (with an invalid one it may refuse before reading, and the limit would not be exercised).
  const tooBig = await raw(
    'POST',
    '/api/v1/seller/stores',
    { ...JSON_TYPE, ...bearer, 'Idempotency-Key': crypto.randomUUID() },
    JSON.stringify({ name: 'x'.repeat(300_000) }),
  );
  expect(tooBig.status).toBe(413);

  // A cookie sent by the browser is removed by the gateway, so the bearer request keeps its CSRF
  // exemption; sent straight to the backend the same request would need a CSRF token.
  const signOut = await raw('DELETE', '/api/v1/seller/telegram-auth/session', {
    ...bearer,
    Cookie: 'TELECART_SELLER_SESSION=synthetic-cookie-value; XSRF=synthetic',
  });
  expect(signOut.status).toBe(204);
  expect((await raw('GET', '/api/v1/seller/account/identity', bearer)).status).toBe(401);

  const replay = await raw('POST', '/api/v1/seller/telegram-auth/sessions', JSON_TYPE, launch);
  expect(JSON.parse(replay.body).code).toBe('TELEGRAM_INIT_DATA_REPLAYED');
});

test('website-only, customer, administrator, management and unknown routes are not reachable', async () => {
  for (const [method, path] of [
    // website-only seller flows (password sign-in, reset, links, unlock, deletion)
    ['POST', '/api/v1/seller/auth/login'],
    ['POST', '/api/v1/seller/auth/logout'],
    ['GET', '/api/v1/seller/auth/session'],
    ['POST', '/api/v1/seller/auth/session/unlock'],
    ['POST', '/api/v1/seller/auth/password-reset-requests'],
    ['POST', '/api/v1/seller/auth/password-resets'],
    ['POST', '/api/v1/seller/registrations'],
    ['POST', '/api/v1/seller/account/password'],
    ['PUT', '/api/v1/seller/account/recovery-email'],
    ['POST', '/api/v1/seller/account/recovery-email/confirmations'],
    ['POST', '/api/v1/seller/account/deletion-requests'],
    ['POST', '/api/v1/seller/telegram-link/tokens'],
    ['GET', '/api/v1/seller/support-cases'],
    // customer, administrator, public, webhook and tooling
    ['POST', '/api/v1/customer/auth/telegram-sessions'],
    ['GET', '/api/v1/customer/me'],
    ['GET', '/api/v1/admin/auth/session'],
    ['POST', '/api/v1/admin/auth/login'],
    ['GET', '/api/v1/admin/payment-configuration-reviews'],
    ['GET', '/api/v1/admin/evidence-files/some-token'],
    ['GET', '/api/v1/public/platform-status'],
    ['GET', '/api/v1/public/stores/demo-store'],
    ['POST', '/api/v1/integrations/telegram/webhook'],
    ['GET', '/api/v1/messages'],
    ['GET', '/API/V1/SELLER/STORES'],
    ['GET', '/api/v1/seller/stores/a/b/c/d/e/f/g/h/i'],
  ] as const) {
    const r = await raw(method, path);
    expect(r.status, `${method} ${path}`).toBe(404);
    expect(r.body).not.toContain('csrfToken');
  }
  for (const path of [
    '/actuator/health',
    '/actuator/health/readiness',
    '/management/health',
    '/mailpit/',
    '/admin',
  ]) {
    const r = await raw('GET', path);
    expect(r.status, path).toBe(404);
    expect(r.body, path).not.toContain('"status":"UP"');
  }
});

test('PROMPT-014B store, verification and business profile routes and PROMPT-014C catalog routes reach the backend; others stay closed', async () => {
  const store = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5b';
  const media = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5c';
  // Forwarded: without a credential the backend answers with its own problem body (401, or 403 from
  // its CSRF check for writes without a bearer); the gateway's own refusal is a 404 without one.
  for (const [method, path] of [
    ['GET', '/api/v1/seller/stores'],
    ['POST', '/api/v1/seller/stores'],
    ['GET', `/api/v1/seller/stores/${store}`],
    ['PATCH', `/api/v1/seller/stores/${store}`],
    ['PUT', `/api/v1/seller/stores/${store}/slug`],
    ['GET', `/api/v1/seller/stores/${store}/publication-checklist`],
    ['POST', `/api/v1/seller/stores/${store}/publication`],
    ['POST', `/api/v1/seller/stores/${store}/pause`],
    ['POST', `/api/v1/seller/stores/${store}/resumption`],
    ['GET', `/api/v1/seller/stores/${store}/policies`],
    ['POST', `/api/v1/seller/stores/${store}/policies`],
    ['GET', `/api/v1/seller/stores/${store}/payment-settings`],
    ['PUT', `/api/v1/seller/stores/${store}/payment-settings/methods/BANK_TRANSFER`],
    ['PUT', `/api/v1/seller/stores/${store}/payment-settings/methods/KHQR`],
    ['PUT', `/api/v1/seller/stores/${store}/payment-settings/methods/CASH_ON_DELIVERY`],
    ['GET', `/api/v1/seller/stores/${store}/fulfillment-settings`],
    ['PUT', `/api/v1/seller/stores/${store}/fulfillment-settings`],
    ['GET', `/api/v1/seller/stores/${store}/disclosures`],
    ['PUT', `/api/v1/seller/stores/${store}/disclosures`],
    ['GET', `/api/v1/seller/stores/${store}/media/${media}`],
    ['POST', '/api/v1/seller/verification/phone-challenges'],
    ['POST', '/api/v1/seller/verification/submissions'],
    ['GET', '/api/v1/seller/business-profile'],
    ['PUT', '/api/v1/seller/business-profile'],
    ['GET', '/api/v1/seller/store-slug-availability?slug=my-shop'],
    // PROMPT-014B.1 (RD-O01): platform policies and their acknowledgment.
    ['GET', `/api/v1/seller/stores/${store}/platform-policies`],
    ['POST', `/api/v1/seller/stores/${store}/platform-policies/acknowledgment`],
    // PROMPT-014C: catalog and stock, JSON only.
    ['GET', `/api/v1/seller/stores/${store}/categories`],
    ['POST', `/api/v1/seller/stores/${store}/categories`],
    ['PATCH', `/api/v1/seller/stores/${store}/categories/${media}`],
    ['DELETE', `/api/v1/seller/stores/${store}/categories/${media}`],
    ['GET', `/api/v1/seller/stores/${store}/products`],
    ['POST', `/api/v1/seller/stores/${store}/products`],
    ['GET', `/api/v1/seller/stores/${store}/products/${media}`],
    ['PATCH', `/api/v1/seller/stores/${store}/products/${media}`],
    ['POST', `/api/v1/seller/stores/${store}/products/${media}/status-transitions`],
    ['POST', `/api/v1/seller/stores/${store}/products/${media}/variants`],
    ['PATCH', `/api/v1/seller/stores/${store}/products/${media}/variants/${media}`],
    ['POST', `/api/v1/seller/stores/${store}/products/${media}/variant-configuration`],
    ['POST', `/api/v1/seller/stores/${store}/quick-products`],
    ['GET', `/api/v1/seller/stores/${store}/inventory`],
    ['POST', `/api/v1/seller/stores/${store}/inventory/adjustments`],
    ['GET', `/api/v1/seller/stores/${store}/inventory/movements`],
    // PROMPT-016A: read-only order requests
    ['GET', `/api/v1/seller/stores/${store}/orders`],
    ['GET', `/api/v1/seller/stores/${store}/orders/${media}`],
    // PROMPT-016B: confirm, reject and delivery quotes, POST and JSON only.
    ['POST', `/api/v1/seller/stores/${store}/orders/${media}/acceptance`],
    ['POST', `/api/v1/seller/stores/${store}/orders/${media}/rejection`],
    ['POST', `/api/v1/seller/stores/${store}/orders/${media}/quotes`],
    // PROMPT-016C: payment verification and fulfillment actions, POST and JSON only.
    ...[
      'payment/verification',
      'payment/evidence-rejection',
      'payment/mismatch',
      'payment/mismatch-cancellation',
      'payment/late-payment',
      'payment/cash-collection',
      'fulfillment/preparation',
      'fulfillment/ready-for-pickup',
      'fulfillment/collection',
      'fulfillment/uncollected-cancellation',
      'fulfillment/dispatch',
      'fulfillment/out-for-delivery',
      'fulfillment/delivery',
      'fulfillment/delivery-failure',
      'fulfillment/redelivery-attempts',
      'fulfillment/return-to-seller',
      // PROMPT-017: missing stock, undelivered inspection and cash differences.
      'missing-stock-cancellation',
      'undelivered-goods-inspection',
      'payment/cash-adjustments',
    ].map((a) => ['POST', `/api/v1/seller/stores/${store}/orders/${media}/${a}`] as const),
    // PROMPT-017: aftersales queues (GET) and actions (POST, JSON only).
    ['GET', `/api/v1/seller/stores/${store}/cancellation-requests`],
    ['GET', `/api/v1/seller/stores/${store}/return-requests`],
    ['GET', `/api/v1/seller/stores/${store}/refunds`],
    ['POST', `/api/v1/seller/stores/${store}/cancellation-requests/${media}/approval`],
    ['POST', `/api/v1/seller/stores/${store}/cancellation-requests/${media}/decline`],
    ...['decision', 'receipt', 'inspection', 'resolution', 'proposals'].map(
      (a) => ['POST', `/api/v1/seller/stores/${store}/return-requests/${media}/${a}`] as const,
    ),
    ...['progress', 'completion', 'dispute-resolution', 'corrections'].map(
      (a) => ['POST', `/api/v1/seller/stores/${store}/refunds/${media}/${a}`] as const,
    ),
  ] as const) {
    const r = await raw(method, path, method === 'GET' ? {} : JSON_TYPE, method === 'GET' ? undefined : '{}');
    expect([401, 403], `${method} ${path}`).toContain(r.status);
    expect(JSON.parse(r.body).correlationId, `${method} ${path}`).toBeTruthy();
  }
  // Closed: uploads (RD-N01), closure (RD-N05), catalog and inventory (PROMPT-014C), other methods.
  for (const [method, path] of [
    ['POST', `/api/v1/seller/stores/${store}/branding-images`],
    ['POST', `/api/v1/seller/stores/${store}/payment-settings/khqr-images`],
    ['POST', `/api/v1/seller/stores/${store}/payment-settings/methods/BANK_TRANSFER/ownership-evidence`],
    ['POST', `/api/v1/seller/stores/${store}/closure`],
    ['POST', `/api/v1/seller/stores/${store}/closure/finalization`],
    ['POST', `/api/v1/seller/stores/${store}/closure/cancellation`],
    ['GET', `/api/v1/seller/stores/${store}/closure-obligations`],
    // PROMPT-014C keeps closed: image upload, change and removal (OI-076), draft deletion, bulk stock
    // and low-stock settings (release deferrals), and catalog methods that are not listed.
    ['POST', `/api/v1/seller/stores/${store}/products/${media}/images`],
    ['PATCH', `/api/v1/seller/stores/${store}/products/${media}/images/${media}`],
    ['DELETE', `/api/v1/seller/stores/${store}/products/${media}/images/${media}`],
    ['DELETE', `/api/v1/seller/stores/${store}/products/${media}`],
    ['POST', `/api/v1/seller/stores/${store}/inventory/bulk-adjustments`],
    ['GET', `/api/v1/seller/stores/${store}/inventory/low-stock-settings`],
    ['PUT', `/api/v1/seller/stores/${store}/inventory/low-stock-settings`],
    ['PUT', `/api/v1/seller/stores/${store}/products/${media}`],
    ['PUT', `/api/v1/seller/stores/${store}/categories/${media}`],
    ['DELETE', `/api/v1/seller/stores/${store}/products/${media}/variants/${media}`],
    ['GET', `/api/v1/seller/stores/${store}/products/${media}/images`],
    ['PUT', `/api/v1/seller/stores/${store}/payment-settings/methods/SIMULATED`],
    // PROMPT-016B/C open only the listed POST order actions; other order writes and methods stay closed,
    // including the evidence link (no evidence is uploaded, OI-076) and unknown payment or fulfillment paths.
    ['POST', `/api/v1/seller/stores/${store}/orders`],
    ['GET', `/api/v1/seller/stores/${store}/orders/${media}/payment`],
    ['GET', `/api/v1/seller/stores/${store}/orders/${media}/payment/verification`],
    ['PUT', `/api/v1/seller/stores/${store}/orders/${media}/fulfillment/dispatch`],
    ['POST', `/api/v1/seller/stores/${store}/orders/${media}/fulfillment/undelivered-inspection`],
    ['POST', `/api/v1/seller/stores/${store}/orders/${media}/payment/refund`],
    ['GET', `/api/v1/seller/stores/${store}/orders/${media}/payment-submissions/${media}/evidence-link`],
    ['GET', `/api/v1/seller/stores/${store}/orders/${media}/quotes`],
    // PROMPT-017 opens only the listed aftersales paths and methods.
    ['GET', `/api/v1/seller/stores/${store}/cancellation-requests/${media}`],
    ['POST', `/api/v1/seller/stores/${store}/return-requests`],
    ['GET', `/api/v1/seller/stores/${store}/refunds/${media}`],
    ['POST', `/api/v1/seller/stores/${store}/refunds/${media}/evidence`],
    ['PUT', `/api/v1/seller/stores/${store}/refunds/${media}/completion`],
    // PROMPT-017.1: proposals and corrections are POST only; no other path under them.
    ['GET', `/api/v1/seller/stores/${store}/return-requests/${media}/proposals`],
    ['POST', `/api/v1/seller/stores/${store}/return-requests/${media}/proposals/${media}`],
    ['GET', `/api/v1/seller/stores/${store}/refunds/${media}/corrections`],
    ['GET', `/api/v1/seller/stores/${store}/orders/${media}/payment/cash-adjustments`],
    ['PUT', `/api/v1/seller/stores/${store}/orders/${media}/acceptance`],
    ['DELETE', `/api/v1/seller/stores/${store}/orders/${media}/quotes`],
    ['POST', `/api/v1/seller/stores/${store}/orders/${media}/quotes/${media}`],
    ['POST', `/api/v1/seller/stores/${store}/orders/${media}/dispatch`],
    ['POST', `/api/v1/seller/stores/${store}/orders/TC-ABCD2345/acceptance`],
    ['PATCH', `/api/v1/seller/stores/${store}/orders/${media}`],
    ['DELETE', `/api/v1/seller/stores/${store}/orders/${media}`],
    ['GET', `/api/v1/seller/stores/${store}/orders/TC-ABCD2345`],
    ['DELETE', `/api/v1/seller/stores/${store}`],
    ['PATCH', '/api/v1/seller/stores'],
    ['GET', '/api/v1/seller/stores/not-a-store-id'],
    ['POST', '/api/v1/seller/verification/telegram-links'],
    ['DELETE', '/api/v1/seller/business-profile'],
    // Platform policy content is never writable, and the public copy is not served by the seller gateway.
    ['PUT', `/api/v1/seller/stores/${store}/platform-policies`],
    ['POST', `/api/v1/seller/stores/${store}/platform-policies`],
    ['GET', '/api/v1/public/platform-policies'],
  ] as const) {
    const r = await raw(method, path, method === 'GET' ? {} : JSON_TYPE, method === 'GET' ? undefined : '{}');
    expect(r.status, `${method} ${path}`).toBe(404);
    expect(r.body, `${method} ${path}`).not.toContain('correlationId');
  }
  // Catalog writes must be JSON: a multipart body (an upload) is refused by the gateway on every
  // catalog path, including one-step product creation, whose website form accepts a photo.
  const multipart = { 'Content-Type': 'multipart/form-data; boundary=x' };
  for (const path of [
    `/api/v1/seller/stores/${store}/quick-products`,
    `/api/v1/seller/stores/${store}/products`,
    `/api/v1/seller/stores/${store}/categories`,
    `/api/v1/seller/stores/${store}/inventory/adjustments`,
    `/api/v1/seller/stores/${store}/products/${media}/variants`,
  ]) {
    const r = await raw(
      'POST',
      path,
      multipart,
      '--x\r\nContent-Disposition: form-data; name="photo"\r\n\r\nA\r\n--x--',
    );
    expect(r.status, `multipart ${path}`).toBe(404);
    expect(r.body, `multipart ${path}`).not.toContain('correlationId');
  }
  for (const path of [
    `/api/v1/seller/stores/${store}/quick-products`,
    `/api/v1/seller/stores/${store}/products/${media}`,
  ]) {
    const noType = await raw(path.endsWith('quick-products') ? 'POST' : 'PATCH', path, {}, '{}');
    expect(noType.status, `untyped ${path}`).toBe(404);
  }
});

test('unexpected methods are refused', async () => {
  expect((await raw('GET', '/api/v1/seller/telegram-auth/sessions')).status).toBe(404);
  expect((await raw('PUT', '/api/v1/seller/telegram-auth/registrations')).status).toBe(404);
  expect((await raw('POST', '/api/v1/seller/quotas')).status).toBe(404);
  expect((await raw('POST', '/')).status).toBe(405);
  expect((await raw('DELETE', '/index.html')).status).toBe(405);
  expect((await raw('TRACE', '/')).status).toBe(405);
  // PROMPT-014C catalog routes: only the listed method on each path is forwarded.
  const S = '/api/v1/seller/stores/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5b';
  const P = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5d';
  const closed: [string, string][] = [
    ['GET', `${S}/quick-products`],
    ['GET', `${S}/inventory/adjustments`],
    ['PATCH', `${S}/inventory/adjustments`],
    ['DELETE', `${S}/inventory`],
    ['PATCH', `${S}/products/${P}/status-transitions`],
    ['GET', `${S}/products/${P}/variant-configuration`],
    ['DELETE', `${S}/products/${P}/variants/${P}`],
    ['PUT', `${S}/products/${P}/variants/${P}`],
    ['POST', `${S}/products/${P}`],
    ['PATCH', `${S}/categories`],
  ];
  for (const [method, path] of closed) {
    const r = await raw(method, path, JSON_TYPE, '{}');
    expect(r.status, `${method} ${path}`).toBe(404);
    expect(r.body, `${method} ${path}`).not.toContain('correlationId');
  }
});

test('encoded, traversal and ambiguous paths are rejected before routing', async () => {
  for (const path of [
    '/api/v1/seller/stores/../../admin/auth/session',
    '/api/v1/seller/%2e%2e/admin/auth/session',
    '/api/v1/seller/stores%2F..%2F..%2Fadmin',
    '//api/v1/admin/auth/session',
    '/api/v1/seller/stores;jsessionid=1',
    '/api/v1/seller/stores/..;/..;/admin/auth/session',
    '/..%5c..%5cetc/passwd',
    '/.env',
    '/.git/config',
    '/assets/../../../../etc/passwd',
    // PROMPT-014C: catalog paths cannot be bent towards closed image, deletion or other-store routes.
    '/api/v1/seller/stores/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5b/products/../media/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5c',
    '/api/v1/seller/stores/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5b/products/%2e%2e/inventory',
    '/api/v1/seller/stores/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5b/products%2F0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5d',
    '/api/v1/seller/stores/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5b/products/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5d/',
    '/api/v1/seller/stores/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5b/products/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5d/images',
    '/api/v1/seller/stores/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5b/products/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5d;x=1',
    '/api/v1/seller/stores/not-a-store-id/products',
    '/api/v1/seller/stores/0198A4B2-1C3D-7E4F-8A9B-0C1D2E3F4A5B/inventory%00',
    '/api/v1/seller/stores/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5b/inventory/movements/../../../../admin/stores',
    // PROMPT-016C: payment and fulfillment actions cannot be reached through encoded separators.
    '/api/v1/seller/stores/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5b/orders/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5c/payment%2Fverification',
    '/api/v1/seller/stores/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5b/orders/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5c/fulfillment/../payment/verification',
  ]) {
    const r = await raw('GET', path);
    expect([400, 404], path).toContain(r.status);
    expect(r.body, path).not.toMatch(/csrfToken|root:|TELECART_|\[core\]/);
  }
});

test('oversized request bodies are refused', async () => {
  const big = JSON.stringify({ initData: 'x'.repeat(40_000) });
  const r = await raw('POST', '/api/v1/seller/telegram-auth/sessions', JSON_TYPE, big);
  expect(r.status).toBe(413);
  // PROMPT-014C: catalog writes take at most 64 KB, reads and deletion 1 KB.
  const S = '/api/v1/seller/stores/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5b';
  const name = JSON.stringify({ name: { en: 'x'.repeat(70_000) } });
  expect((await raw('POST', `${S}/quick-products`, JSON_TYPE, name)).status).toBe(413);
  expect(
    (await raw('PATCH', `${S}/categories/0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4a5d`, JSON_TYPE, name)).status,
  ).toBe(413);
  expect((await raw('GET', `${S}/products`, JSON_TYPE, 'x'.repeat(4_000))).status).toBe(413);
});
