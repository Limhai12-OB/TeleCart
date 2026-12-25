import { request as httpRequest } from 'node:http';
import { expect, test } from '@playwright/test';
import { signInitData } from './support';

/**
 * Security tests for the customer-only Telegram gateway (infrastructure/telegram/Caddyfile).
 * Run when TELECART_E2E_GATEWAY_URL is set (scripts/dev.sh telegram-up; CI e2e job). Requests
 * are sent with node:http so paths reach the gateway exactly as written (no URL normalization).
 */
const GATEWAY = process.env.TELECART_E2E_GATEWAY_URL;

test.skip(!GATEWAY, 'TELECART_E2E_GATEWAY_URL not set (start the gateway with scripts/dev.sh telegram-up)');
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, testInfo) =>
  test.skip(testInfo.project.name !== 'desktop', 'HTTP-level checks run once'),
);

function raw(method: string, path: string, headers: Record<string, string> = {}, body?: string) {
  const base = new URL(GATEWAY ?? 'http://127.0.0.1:3100');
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

test('serves the customer Mini App with a restrictive content security policy', async () => {
  const r = await raw('GET', '/');
  expect(r.status).toBe(200);
  expect(r.body).toContain('<div id="root">');
  const csp = String(r.headers['content-security-policy']);
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("script-src 'self' https://telegram.org");
  expect(csp).toContain('frame-ancestors https://web.telegram.org');
  expect(r.headers['x-content-type-options']).toBe('nosniff');
  expect(r.headers.server).toBeUndefined();
  expect((await raw('GET', '/s/demo-store')).status).toBe(200); // SPA route
});

test('forwards only the allowlisted customer operations to the backend', async () => {
  const invalid = await raw(
    'POST',
    '/api/v1/customer/auth/telegram-sessions',
    { 'Content-Type': 'application/json' },
    JSON.stringify({ initData: 'auth_date=1&hash=00' }),
  );
  expect(invalid.status).toBe(401);
  expect(JSON.parse(invalid.body).code).toBe('TELEGRAM_INIT_DATA_INVALID');
  const me = await raw('GET', '/api/v1/customer/me');
  expect(me.status).toBe(401);
  expect(JSON.parse(me.body).code).toBe('AUTHENTICATION_REQUIRED');
  expect((await raw('DELETE', '/api/v1/customer/auth/session')).status).toBe(204);
});

test('signed Telegram data creates a session through the gateway and a replay is refused', async () => {
  test.skip(!process.env.TELECART_TELEGRAM_BOT_TOKEN, 'bot token of the running backend not provided');
  const initData = signInitData(800_000_000 + Math.floor(Math.random() * 1e8), 'Gateway');
  const body = JSON.stringify({ initData });
  const first = await raw(
    'POST',
    '/api/v1/customer/auth/telegram-sessions',
    { 'Content-Type': 'application/json' },
    body,
  );
  expect(first.status).toBe(201);
  expect(first.headers['set-cookie']).toBeUndefined();
  const token = JSON.parse(first.body).accessToken as string;
  const me = await raw('GET', '/api/v1/customer/me', { Authorization: `Bearer ${token}` });
  expect(me.status).toBe(200);
  const replay = await raw(
    'POST',
    '/api/v1/customer/auth/telegram-sessions',
    { 'Content-Type': 'application/json' },
    body,
  );
  expect(JSON.parse(replay.body).code).toBe('TELEGRAM_INIT_DATA_REPLAYED');
});

test('seller, administrator, management and unknown API routes are not reachable', async () => {
  for (const [method, path] of [
    ['GET', '/api/v1/seller/auth/session'],
    ['POST', '/api/v1/seller/auth/login'],
    ['POST', '/api/v1/seller/registrations'],
    ['GET', '/api/v1/admin/auth/session'],
    ['POST', '/api/v1/admin/auth/login'],
    ['GET', '/api/v1/public/platform-status'],
    ['GET', '/api/v1/messages'], // Mailpit API path
    ['POST', '/api/v1/telegram/webhook'],
    ['GET', '/API/V1/SELLER/AUTH/SESSION'],
    // IM2: seller, administrator and evidence routes stay closed
    ['GET', '/api/v1/seller/stores'],
    ['POST', '/api/v1/seller/stores'],
    [
      'GET',
      '/api/v1/seller/stores/0190a0b0-0000-7000-8000-000000000001/media/0190a0b0-0000-7000-8000-000000000002',
    ],
    ['GET', '/api/v1/admin/payment-configuration-reviews'],
    ['GET', '/api/v1/admin/evidence-files/some-token'],
    ['GET', '/api/v1/seller/verification/telegram-links'],
    ['GET', '/api/v1/public/stores/UPPER-CASE'],
    ['GET', '/api/v1/public/stores/ab'],
    // PROMPT-015: only the exact catalog and cart paths below are open (see the next tests)
    ['POST', '/api/v1/public/stores/demo-store/products'],
    ['GET', '/api/v1/public/stores/demo-store/products/not-a-uuid'],
    ['GET', '/api/v1/public/stores/demo-store/products/0190a0b0-0000-7000-8000-000000000003/images'],
    ['GET', '/api/v1/public/stores/demo-store/categories/0190a0b0-0000-7000-8000-000000000003'],
    ['GET', '/api/v1/public/stores/demo-store/inventory'],
    ['GET', '/api/v1/customer/stores/demo-store/cart/items'],
    ['GET', '/api/v1/customer/stores/demo-store/cart/items/0190a0b0-0000-7000-8000-000000000003'],
    ['POST', '/api/v1/customer/stores/demo-store/cart/items/0190a0b0-0000-7000-8000-000000000003'],
    ['PUT', '/api/v1/customer/stores/demo-store/cart'],
    ['POST', '/api/v1/customer/stores/demo-store/cart'],
    ['PUT', '/api/v1/customer/stores/demo-store/cart/items/not-a-uuid'],
    ['GET', '/api/v1/customer/stores/UPPER/cart'],
    ['GET', '/api/v1/customer/orders'],
    ['POST', '/api/v1/customer/stores/demo-store/checkout'],
    // PROMPT-016A: only the exact checkout and order paths and methods are open
    ['GET', '/api/v1/customer/stores/demo-store/checkout/quotes'],
    ['PUT', '/api/v1/customer/stores/demo-store/orders'],
    ['DELETE', '/api/v1/customer/stores/demo-store/orders'],
    ['POST', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345'],
    ['PATCH', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345'],
    ['GET', '/api/v1/customer/stores/demo-store/orders/tc-abcd2345'],
    ['GET', '/api/v1/customer/stores/demo-store/orders/0190a0b0-0000-7000-8000-000000000003'],
    ['GET', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/cancellation'],
    ['POST', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/acceptance'],
    ['POST', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/payments'],
    ['GET', '/api/v1/seller/stores/0190a0b0-0000-7000-8000-000000000001/orders'],
    [
      'POST',
      '/api/v1/seller/stores/0190a0b0-0000-7000-8000-000000000001/products/0190a0b0-0000-7000-8000-000000000002/images',
    ],
    ['GET', '/api/v1/public/media/not-a-uuid'],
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
    '/seller/',
  ]) {
    const r = await raw('GET', path);
    expect(r.status, path).toBe(404);
    expect(r.body, path).not.toContain('"status":"UP"');
  }
});

test('IM2: public store reads and the bot webhook reach the backend; the webhook needs its secret', async () => {
  const store = await raw('GET', '/api/v1/public/stores/no-such-store-e2e');
  expect(store.status).toBe(404);
  // answered by the backend (correlation id), not by the gateway fallback
  expect(JSON.parse(store.body).correlationId).toBeTruthy();
  const policies = await raw('GET', '/api/v1/public/stores/no-such-store-e2e/policies');
  expect(policies.status).toBe(404);
  expect(JSON.parse(policies.body).correlationId).toBeTruthy();
  const media = await raw('GET', '/api/v1/public/media/0190a0b0-0000-7000-8000-000000000009');
  expect(media.status).toBe(404);
  expect(JSON.parse(media.body).correlationId).toBeTruthy();
  const webhook = await raw(
    'POST',
    '/api/v1/integrations/telegram/webhook',
    { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 'wrong-secret-value-000000' },
    JSON.stringify({ update_id: 1 }),
  );
  expect([401, 404]).toContain(webhook.status);
  expect(JSON.parse(webhook.body).correlationId).toBeTruthy();
  // only POST is forwarded to the webhook
  expect((await raw('GET', '/api/v1/integrations/telegram/webhook')).status).toBe(404);
});

test('PROMPT-015: catalog reads and cart calls reach the backend; the cart needs a customer session', async () => {
  const sku = '0190a0b0-0000-7000-8000-000000000004';
  for (const path of [
    '/api/v1/public/stores/no-such-store-e2e/categories',
    '/api/v1/public/stores/no-such-store-e2e/products',
    '/api/v1/public/stores/no-such-store-e2e/products?q=shirt&inStock=true&limit=20',
    `/api/v1/public/stores/no-such-store-e2e/products/${sku}`,
  ]) {
    const r = await raw('GET', path);
    expect(r.status, path).toBe(404);
    expect(JSON.parse(r.body).correlationId, path).toBeTruthy(); // answered by the backend
  }
  // A seller or administrator bearer sent to a public read is dropped by the gateway.
  const withBearer = await raw('GET', '/api/v1/public/stores/no-such-store-e2e/products', {
    Authorization: 'Bearer not-a-real-token',
  });
  expect(withBearer.status).toBe(404);
  for (const [method, path] of [
    ['GET', '/api/v1/customer/stores/no-such-store-e2e/cart'],
    ['DELETE', '/api/v1/customer/stores/no-such-store-e2e/cart'],
    ['PUT', `/api/v1/customer/stores/no-such-store-e2e/cart/items/${sku}`],
    ['DELETE', `/api/v1/customer/stores/no-such-store-e2e/cart/items/${sku}`],
  ] as const) {
    const r = await raw(
      method,
      path,
      method === 'PUT' ? { 'Content-Type': 'application/json' } : {},
      method === 'PUT' ? JSON.stringify({ quantity: 1 }) : undefined,
    );
    expect(r.status, `${method} ${path}`).toBe(401);
    expect(JSON.parse(r.body).correlationId, path).toBeTruthy();
  }
  // Encoded or traversal variants of the cart paths never reach another route.
  for (const path of [
    '/api/v1/customer/stores/demo-store/cart/..%2F..%2F..%2Fseller%2Fstores',
    '/api/v1/customer/stores/demo-store/cart/items/%2e%2e%2f%2e%2e',
    '/api/v1/customer/stores/demo-store%2Fcart',
    '/api/v1/public/stores/demo-store/products/..%2F..%2F..%2Fseller',
  ]) {
    const r = await raw('GET', path);
    expect([400, 404], path).toContain(r.status);
    expect(r.body, path).not.toContain('csrfToken');
  }
  // A signed-in customer's oversized cart body is refused by the gateway's size limit. (Without a
  // session the backend refuses the request as unauthenticated before reading the body.)
  const session = await raw(
    'POST',
    '/api/v1/customer/auth/telegram-sessions',
    { 'Content-Type': 'application/json' },
    JSON.stringify({ initData: signInitData(800_000_000 + Math.floor(Math.random() * 1e8), 'Gateway') }),
  );
  expect(session.status).toBe(201);
  const bearer = String(JSON.parse(session.body).accessToken);
  const big = await raw(
    'PUT',
    `/api/v1/customer/stores/no-such-store-e2e/cart/items/${sku}`,
    { 'Content-Type': 'application/json', Authorization: `Bearer ${bearer}` },
    JSON.stringify({ quantity: 1, padding: 'x'.repeat(20_000) }),
  );
  expect(big.status).toBe(413);
  const unauthenticated = await raw(
    'PUT',
    `/api/v1/customer/stores/no-such-store-e2e/cart/items/${sku}`,
    { 'Content-Type': 'application/json' },
    JSON.stringify({ quantity: 1, padding: 'x'.repeat(20_000) }),
  );
  expect([401, 413]).toContain(unauthenticated.status);
});

test('PROMPT-016A: checkout and order calls reach the backend and need a customer session', async () => {
  for (const [method, path] of [
    ['POST', '/api/v1/customer/stores/no-such-store-e2e/checkout/quotes'],
    ['POST', '/api/v1/customer/stores/no-such-store-e2e/orders'],
    ['GET', '/api/v1/customer/stores/no-such-store-e2e/orders'],
    ['GET', '/api/v1/customer/stores/no-such-store-e2e/orders/TC-ABCD2345'],
    ['POST', '/api/v1/customer/stores/no-such-store-e2e/orders/TC-ABCD2345/cancellation'],
    // PROMPT-016B: the customer's answer to a delivery quote.
    ['POST', '/api/v1/customer/stores/no-such-store-e2e/orders/TC-ABCD2345/quote-acceptance'],
    ['POST', '/api/v1/customer/stores/no-such-store-e2e/orders/TC-ABCD2345/quote-decline'],
    // PROMPT-016C: payment instructions, KHQR image and the payment report (JSON, no upload).
    ['GET', '/api/v1/customer/stores/no-such-store-e2e/orders/TC-ABCD2345/payment-instructions'],
    ['GET', '/api/v1/customer/stores/no-such-store-e2e/orders/TC-ABCD2345/payment-instructions/khqr-image'],
    ['POST', '/api/v1/customer/stores/no-such-store-e2e/orders/TC-ABCD2345/payment-submissions'],
    ['GET', '/api/v1/customer/notification-permission'],
    // PROMPT-017: cancellation and return requests, refunds (JSON only, no upload).
    ['POST', '/api/v1/customer/stores/no-such-store-e2e/orders/TC-ABCD2345/cancellation-requests'],
    ['POST', '/api/v1/customer/stores/no-such-store-e2e/orders/TC-ABCD2345/return-requests'],
    ['GET', '/api/v1/customer/stores/no-such-store-e2e/orders/TC-ABCD2345/refunds'],
    [
      'POST',
      '/api/v1/customer/stores/no-such-store-e2e/orders/TC-ABCD2345/refunds/00000000-0000-4000-8000-000000000001/acknowledgement',
    ],
    [
      'POST',
      '/api/v1/customer/stores/no-such-store-e2e/orders/TC-ABCD2345/refunds/00000000-0000-4000-8000-000000000001/disputes',
    ],
    // PROMPT-017.1: the customer's answer to an exchange proposal (JSON only).
    ...['acceptance', 'decline'].map(
      (a) =>
        [
          'POST',
          `/api/v1/customer/stores/no-such-store-e2e/orders/TC-ABCD2345/return-requests/00000000-0000-4000-8000-000000000001/proposals/00000000-0000-4000-8000-000000000001/${a}`,
        ] as const,
    ),
  ] as const) {
    const r = await raw(
      method,
      path,
      method === 'POST' ? { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() } : {},
      method === 'POST' ? '{}' : undefined,
    );
    expect(r.status, `${method} ${path}`).toBe(401);
    expect(JSON.parse(r.body).correlationId, path).toBeTruthy(); // answered by the backend
  }
  for (const path of [
    '/api/v1/customer/stores/demo-store/orders/..%2F..%2F..%2Fseller%2Fstores',
    '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345%2Fcancellation',
    '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/../../cart',
  ]) {
    const r = await raw('GET', path);
    expect([400, 404], path).toContain(r.status);
  }
  // Only POST reaches the quote answers, and only for a well-formed order reference.
  for (const [method, path] of [
    ['GET', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/quote-acceptance'],
    ['PUT', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/quote-decline'],
    ['POST', '/api/v1/customer/stores/demo-store/orders/not-a-ref/quote-acceptance'],
    ['POST', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/quotes'],
    ['POST', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345%2Fquote-acceptance'],
    // PROMPT-016C: only GET instructions, POST JSON report and GET/PUT messaging choice.
    ['POST', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/payment-instructions'],
    ['GET', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/payment-submissions'],
    ['GET', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/payment-instructions/other'],
    ['DELETE', '/api/v1/customer/notification-permission'],
    ['POST', '/api/v1/customer/notification-permission'],
    // PROMPT-017: only the listed methods and well-formed refund ids; no other aftersales path.
    ['GET', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/cancellation-requests'],
    ['PUT', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/return-requests'],
    ['POST', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/refunds'],
    ['POST', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/refunds/not-a-uuid/disputes'],
    ['POST', '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/return-requests/photos'],
    // PROMPT-017.1: only POST answers to well-formed proposal ids; no listing or upload under a proposal.
    [
      'GET',
      '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/return-requests/00000000-0000-4000-8000-000000000001/proposals',
    ],
    [
      'PUT',
      '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/return-requests/00000000-0000-4000-8000-000000000001/proposals/00000000-0000-4000-8000-000000000001/acceptance',
    ],
    [
      'POST',
      '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/return-requests/00000000-0000-4000-8000-000000000001/proposals/not-a-uuid/acceptance',
    ],
    [
      'POST',
      '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/return-requests/00000000-0000-4000-8000-000000000001/proposals/00000000-0000-4000-8000-000000000001/photos',
    ],
  ] as const) {
    const r = await raw(
      method,
      path,
      method === 'GET' ? {} : { 'Content-Type': 'application/json' },
      method === 'GET' ? undefined : '{}',
    );
    expect([400, 404, 405], `${method} ${path}`).toContain(r.status);
    expect(r.body, `${method} ${path}`).not.toContain('correlationId');
  }
  // An oversized order body from a signed-in customer is refused by the gateway's size limit.
  const session = await raw(
    'POST',
    '/api/v1/customer/auth/telegram-sessions',
    { 'Content-Type': 'application/json' },
    JSON.stringify({ initData: signInitData(800_000_000 + Math.floor(Math.random() * 1e8), 'Gateway') }),
  );
  expect(session.status).toBe(201);
  const bearer = String(JSON.parse(session.body).accessToken);
  const big = await raw(
    'POST',
    '/api/v1/customer/stores/no-such-store-e2e/orders',
    {
      'Content-Type': 'application/json',
      'Idempotency-Key': crypto.randomUUID(),
      Authorization: `Bearer ${bearer}`,
    },
    JSON.stringify({ note: 'x'.repeat(20_000) }),
  );
  expect(big.status).toBe(413);
  // A forged forwarded address is not trusted: the gateway sets X-Forwarded-For itself.
  const forged = await raw('GET', '/api/v1/customer/stores/no-such-store-e2e/orders', {
    Authorization: `Bearer ${bearer}`,
    'X-Forwarded-For': '203.0.113.7',
  });
  expect(forged.status).toBe(404);
});

test('unexpected methods are refused', async () => {
  expect((await raw('PUT', '/api/v1/customer/me')).status).toBe(404);
  expect((await raw('GET', '/api/v1/customer/auth/telegram-sessions')).status).toBe(404);
  expect((await raw('DELETE', '/api/v1/customer/me')).status).toBe(404);
  expect((await raw('POST', '/')).status).toBe(405);
  expect((await raw('DELETE', '/index.html')).status).toBe(405);
  expect((await raw('TRACE', '/')).status).toBe(405);
});

test('encoded, traversal and ambiguous paths are rejected before routing', async () => {
  for (const path of [
    '/api/v1/customer/me/../../seller/auth/session',
    '/api/v1/customer/%2e%2e/seller/auth/session',
    '/api/v1/customer/%2E%2E%2Fseller%2Fauth%2Fsession',
    '/api/v1/customer/me%2F..%2F..%2Fseller',
    '//api/v1/seller/auth/session',
    '/api/v1/customer/me;jsessionid=1',
    '/api/v1/customer/me/..;/..;/seller/auth/session',
    '/..%5c..%5cetc/passwd',
    '/.env',
    '/.git/config',
    '/assets/../../../../etc/passwd',
  ]) {
    const r = await raw('GET', path);
    expect([400, 404], path).toContain(r.status);
    expect(r.body, path).not.toMatch(/csrfToken|root:|TELECART_|\[core\]/);
  }
});

test('oversized request bodies are refused', async () => {
  const big = JSON.stringify({ initData: 'x'.repeat(20_000) });
  const r = await raw(
    'POST',
    '/api/v1/customer/auth/telegram-sessions',
    { 'Content-Type': 'application/json' },
    big,
  );
  expect(r.status).toBe(413);
});
