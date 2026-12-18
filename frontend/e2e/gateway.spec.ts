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
