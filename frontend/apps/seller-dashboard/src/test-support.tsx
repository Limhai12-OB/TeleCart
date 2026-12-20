import { render, type RenderResult } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { routes } from './router';
import { resources } from './locales';

/** Shared test backend for the seller dashboard (synthetic data only, no network). */
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const problem = (status: number, code: string, extra: object = {}) =>
  new Response(JSON.stringify({ type: 'urn:x', title: 'x', status, code, correlationId: 'c', ...extra }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });

export const SESSION = {
  state: 'ACTIVE',
  sellerId: '0190a0b0-0000-7000-8000-000000000001',
  username: 'dara.shop',
  emailVerified: true,
  idleExpiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
  csrfToken: 'csrf',
  remembered: false,
};
export const SID = '0190a0b0-0000-7000-8000-0000000000aa';
export const SID2 = '0190a0b0-0000-7000-8000-0000000000bb';
export const STORE = {
  storeId: SID,
  name: 'Dara Shop',
  slug: 'dara-shop',
  status: 'DRAFT',
  primaryCurrency: 'USD',
  version: 0,
};
export const OTHER = { ...STORE, storeId: SID2, name: 'Second Shop', slug: 'second-shop' };

export type Call = { key: string; init: RequestInit; body: unknown };
export type Handler = (body: unknown, calls: Call[]) => Response | Promise<Response>;

/** An answer the test sends when it wants to. */
export function later() {
  let send: (r: Response) => void = () => undefined;
  const answer = new Promise<Response>((resolve) => (send = resolve));
  return { answer, send: (r: Response) => send(r) };
}

/** Lets late answers and their effects finish before checking that nothing happened. */
export const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

/** Answers "METHOD /path"; the session, stores and checklist have defaults. */
export function backend(handlers: Record<string, Handler>, stores: ReadonlyArray<typeof STORE> = [STORE]) {
  const calls: Call[] = [];
  const defaults: Record<string, Handler> = {
    'GET /seller/auth/session': () => json(SESSION),
    'GET /seller/account': () =>
      json({
        sellerId: SESSION.sellerId,
        username: 'dara.shop',
        recoveryEmailVerified: true,
        verification: 'APPROVED',
        restriction: 'ACTIVE',
      }),
    'GET /seller/stores': () => json({ items: stores.map((s) => ({ ...s, counted: true })) }),
    'GET /seller/attribute-templates': () => json({ items: [] }),
  };
  for (const s of stores) {
    defaults[`GET /seller/stores/${s.storeId}`] = () => json(s);
    defaults[`GET /seller/stores/${s.storeId}/categories`] = () => json({ items: [] });
    defaults[`GET /seller/stores/${s.storeId}/products`] = () => json({ items: [], total: 0 });
    defaults[`GET /seller/stores/${s.storeId}/inventory/movements`] = () => json({ items: [] });
    defaults[`GET /seller/stores/${s.storeId}/publication-checklist`] = () =>
      json({ ready: false, items: [] });
  }
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const key = `${init.method ?? 'GET'} ${url.pathname.replace('/api/v1', '')}`;
    const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
    calls.push({ key, init, body });
    const handler = handlers[key] ?? defaults[key];
    return handler ? handler(body, calls) : json({ maintenanceScheduled: false });
  });
  vi.stubGlobal('fetch', fetchImpl);
  return { calls, count: (key: string) => calls.filter((c) => c.key === key).length };
}

export async function renderAt(path: string, language: 'en' | 'km' = 'en') {
  const i18n = await createI18n(language, resources);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view: RenderResult = render(
    <I18nextProvider i18n={i18n}>
      <RouterProvider router={router} />
    </I18nextProvider>,
  );
  return { router, view };
}
