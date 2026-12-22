import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { routes } from '../router';
import { resources } from '../locales';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const problem = (status: number, code: string) =>
  new Response(JSON.stringify({ type: 'urn:x', title: 'x', status, code, correlationId: 'corr-1' }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });

const ACTIVE = {
  state: 'ACTIVE',
  sellerId: '0190a0b0-0000-7000-8000-000000000001',
  username: 'dara.shop',
  emailVerified: true,
  idleExpiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
  csrfToken: 'csrf-active',
  remembered: false,
};
const ACCOUNT = {
  sellerId: ACTIVE.sellerId,
  username: 'dara.shop',
  recoveryEmailVerified: true,
  verification: 'NOT_SUBMITTED',
  restriction: 'ACTIVE',
  telegramVerified: true,
  phoneVerified: false,
};
const STORE = {
  storeId: '0190a0b0-0000-7000-8000-0000000000aa',
  name: 'Dara Shop',
  slug: 'dara-shop',
  status: 'DRAFT',
  primaryCurrency: 'KHR',
  version: 0,
};

type Handler = (body: unknown, init: RequestInit) => Response;
function backend(routes: Record<string, Handler>) {
  const calls: { key: string; init: RequestInit; body: unknown }[] = [];
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const key = `${init.method ?? 'GET'} ${url.pathname.replace('/api/v1', '')}`;
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
    calls.push({ key, init, body });
    const handler = routes[key];
    if (handler) return handler(body, init);
    if (key === 'GET /seller/auth/session') return json(ACTIVE);
    if (key.endsWith('/publication-checklist')) return json({ ready: false, items: [] });
    return json({ maintenanceScheduled: false });
  });
  return { fetchImpl, calls };
}

async function renderAt(path: string, fetchImpl: typeof fetch) {
  vi.stubGlobal('fetch', fetchImpl);
  const i18n = await createI18n('en', resources);
  render(
    <I18nextProvider i18n={i18n}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </I18nextProvider>,
  );
}

const header = (init: RequestInit, name: string) => (init.headers as Record<string, string>)[name];

describe('seller stores and verification (IM2)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('creates a store with an Idempotency-Key and the proposed link name', async () => {
    const { fetchImpl, calls } = backend({
      'GET /seller/stores': () => json({ items: [] }),
      'GET /seller/quotas': () => json({ stores: { counted: 0, limit: 3, overrideApplied: false } }),
      'POST /seller/stores': () => json(STORE, 201),
      [`GET /seller/stores/${STORE.storeId}`]: () => json(STORE),
    });
    await renderAt('/stores', fetchImpl);
    expect(await screen.findByText('0 of 3 stores used')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Store name'), 'Dara Shop');
    expect(screen.getByLabelText('Link name')).toHaveValue('dara-shop');
    await userEvent.click(screen.getByRole('button', { name: 'Create store' }));
    // The store workspace is titled by its section; the store name is shown above it (IA V2).
    const title = await screen.findByRole('heading', { level: 1, name: 'Store settings' });
    expect(title.closest('header')).toHaveTextContent('Dara Shop');
    const create = calls.find((c) => c.key === 'POST /seller/stores');
    expect(header(create?.init ?? {}, 'Idempotency-Key')).toMatch(/.{8,}/);
    expect(create?.body).toEqual({ name: 'Dara Shop', slug: 'dara-shop', primaryCurrency: 'USD' });
  });

  it('shows the quota error and disables creation when the limit is reached', async () => {
    const { fetchImpl } = backend({
      'GET /seller/stores': () =>
        json({ items: [{ storeId: 's1', name: 'A', slug: 'aaa', status: 'DRAFT', counted: true }] }),
      'GET /seller/quotas': () => json({ stores: { counted: 3, limit: 3, overrideApplied: false } }),
    });
    await renderAt('/stores', fetchImpl);
    expect(await screen.findByText('You have reached your store limit.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create store' })).toBeDisabled();
  });

  it('explains that phone verification is unavailable instead of pretending to verify', async () => {
    const { fetchImpl } = backend({
      'GET /seller/account': () => json(ACCOUNT),
      'GET /seller/telegram-link': () => json({ linked: false }),
      'POST /seller/verification/phone-challenges': () => problem(503, 'PROVIDER_UNAVAILABLE'),
    });
    await renderAt('/verification', fetchImpl);
    expect(await screen.findByText('Telegram account verified')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/^Phone number/), '012 345 678');
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }));
    expect(await screen.findByText(/Phone verification is not available yet/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit for review' })).toBeDisabled();
  });

  it('shows that publication is blocked until a product exists and legal approval is recorded', async () => {
    const { fetchImpl } = backend({
      [`GET /seller/stores/${STORE.storeId}`]: () => json(STORE),
      [`GET /seller/stores/${STORE.storeId}/publication-checklist`]: () =>
        json({
          ready: false,
          items: [
            { code: 'SELLER_VERIFIED', satisfied: false },
            { code: 'ACTIVE_PRODUCT', satisfied: false },
            { code: 'LEGAL_APPROVAL', satisfied: false, blockedBy: 'OI-019' },
          ],
        }),
    });
    await renderAt(`/stores/${STORE.storeId}/publication`, fetchImpl);
    expect(await screen.findByText('At least one product in your store with a price')).toBeInTheDocument();
    expect(screen.getByText('Legal check by TeleCart')).toBeInTheDocument();
    expect(
      screen.getByText('Waiting for TeleCart — we are completing legal checks. Nothing to do on your side.'),
    ).toBeInTheDocument();
    // Internal issue identifiers never reach sellers (UX-05).
    expect(document.body).not.toHaveTextContent('OI-019');
    expect(screen.getByRole('button', { name: 'Publish store' })).toBeDisabled();
    // A step the seller can complete leads to the place where it is done; TeleCart's step does not.
    expect(
      screen.getByRole('link', { name: 'At least one product in your store with a price' }),
    ).toHaveAttribute('href', `/stores/${STORE.storeId}/products`);
    expect(screen.queryByRole('link', { name: 'Legal check by TeleCart' })).not.toBeInTheDocument();
    // Closing is not offered beside going live (AUD-05).
    expect(screen.queryByRole('button', { name: 'Close store' })).not.toBeInTheDocument();
  });

  it('verifies the phone through Telegram: opens the bot link instead of asking for a code', async () => {
    const open = vi.fn();
    vi.stubGlobal('open', open);
    const { fetchImpl } = backend({
      'GET /seller/account': () => json(ACCOUNT),
      'GET /seller/telegram-link': () => json({ linked: false }),
      'POST /seller/verification/phone-challenges': () =>
        json({
          challengeId: 'c1',
          expiresAt: '2099-01-01T00:00:00Z',
          method: 'TELEGRAM_CONTACT',
          telegramLink: 'https://t.me/bot?start=p_x',
        }),
    });
    await renderAt('/verification', fetchImpl);
    await userEvent.type(await screen.findByLabelText(/^Phone number/), '012 345 678');
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }));
    expect(await screen.findByText('Share your number in Telegram')).toBeInTheDocument();
    expect(open).toHaveBeenCalledWith('https://t.me/bot?start=p_x', '_blank', 'noopener,noreferrer');
    expect(screen.queryByLabelText('Code')).not.toBeInTheDocument();
  });

  it('the store selector lists only the server-provided stores and switches keeping the section', async () => {
    const other = {
      ...STORE,
      storeId: '0190a0b0-0000-7000-8000-0000000000bb',
      name: 'Second Shop',
      slug: 'second-shop',
    };
    const { fetchImpl } = backend({
      'GET /seller/stores': () =>
        json({
          items: [
            { storeId: STORE.storeId, name: STORE.name, slug: STORE.slug, status: 'DRAFT', counted: true },
            { storeId: other.storeId, name: other.name, slug: other.slug, status: 'DRAFT', counted: true },
          ],
        }),
      [`GET /seller/stores/${STORE.storeId}`]: () => json(STORE),
      [`GET /seller/stores/${other.storeId}`]: () => json(other),
      [`GET /seller/stores/${STORE.storeId}/policies`]: () => json({ items: [] }),
      [`GET /seller/stores/${other.storeId}/policies`]: () => json({ items: [] }),
      [`GET /seller/stores/${STORE.storeId}/platform-policies`]: () =>
        json({ items: [], allAcknowledged: false, status: 'UNAVAILABLE' }),
      [`GET /seller/stores/${other.storeId}/platform-policies`]: () =>
        json({ items: [], allAcknowledged: false, status: 'UNAVAILABLE' }),
    });
    await renderAt(`/stores/${STORE.storeId}/policies`, fetchImpl);
    const selector = await screen.findByRole('combobox', { name: 'Active store' });
    expect(selector).toHaveValue(STORE.storeId);
    await userEvent.selectOptions(selector, other.storeId);
    const title = await screen.findByRole('heading', { level: 1, name: 'Store settings' });
    await waitFor(() => expect(title.closest('header')).toHaveTextContent('Second Shop'));
    expect(screen.getByRole('link', { name: 'Returns and refunds' })).toHaveAttribute('aria-current', 'page');
    expect(localStorage.getItem('telecart.seller.activeStore')).toBe(other.storeId);
  });

  describe('store selector persistence (A6)', () => {
    const SUMMARY = {
      storeId: STORE.storeId,
      name: STORE.name,
      slug: STORE.slug,
      status: 'DRAFT',
      counted: true,
    };
    beforeEach(() => localStorage.clear());

    it('restores the remembered store after a refresh outside store pages', async () => {
      localStorage.setItem('telecart.seller.activeStore', STORE.storeId);
      const { fetchImpl } = backend({
        'GET /seller/stores': () => json({ items: [SUMMARY] }),
        'GET /seller/account': () => json(ACCOUNT),
      });
      await renderAt('/', fetchImpl);
      expect(await screen.findByRole('combobox', { name: 'Active store' })).toHaveValue(STORE.storeId);
    });

    it("drops a remembered store that is no longer in the seller's list and shows only server stores", async () => {
      const removed = '0190a0b0-0000-7000-8000-0000000000ff';
      localStorage.setItem('telecart.seller.activeStore', removed);
      const { fetchImpl } = backend({
        'GET /seller/stores': () => json({ items: [SUMMARY] }),
        'GET /seller/account': () => json(ACCOUNT),
      });
      await renderAt('/', fetchImpl);
      const selector = await screen.findByRole('combobox', { name: 'Active store' });
      await waitFor(() => expect(localStorage.getItem('telecart.seller.activeStore')).toBeNull());
      expect(selector).toHaveValue('');
      const values = Array.from((selector as HTMLSelectElement).options).map((o) => o.value);
      expect(values).toEqual(['', STORE.storeId]);
      expect(values).not.toContain(removed);
    });

    it('ignores a tampered value and forgets the store on sign-out', async () => {
      localStorage.setItem('telecart.seller.activeStore', "x'; alert(1)");
      const { fetchImpl, calls } = backend({
        'GET /seller/stores': () => json({ items: [SUMMARY] }),
        'GET /seller/account': () => json(ACCOUNT),
        'POST /seller/auth/logout': () => new Response(null, { status: 204 }),
      });
      await renderAt('/', fetchImpl);
      const selector = await screen.findByRole('combobox', { name: 'Active store' });
      expect(selector).toHaveValue('');
      await userEvent.selectOptions(selector, STORE.storeId);
      expect(localStorage.getItem('telecart.seller.activeStore')).toBe(STORE.storeId);
      await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
      await waitFor(() => expect(calls.some((c) => c.key === 'POST /seller/auth/logout')).toBe(true));
      await waitFor(() => expect(localStorage.getItem('telecart.seller.activeStore')).toBeNull());
    });
  });
});
