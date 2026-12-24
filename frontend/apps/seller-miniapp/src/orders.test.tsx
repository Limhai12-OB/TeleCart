import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from './App';
import { setAccessToken } from './api';
import { resources } from './locales';
import { SellerSessionProvider } from './session';
import { addAmounts, parseFee } from './orders/money';

// PROMPT-016B: seller order confirmation, rejection and delivery quotes; Orders tab (OI-091).
// All data is synthetic (AGENTS.md §8).

const environment = {
  insideTelegram: true,
  platform: 'ios',
  version: '8.0',
  colorScheme: 'light',
  languageCode: 'en',
  startParam: null,
} as const;

type Call = { method: string; path: string; body: unknown; key: string | null };
type Reply = [number, unknown?] | 'network';
type Handler = (method: string, path: string, body: unknown) => Reply | undefined;

const STORE = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4b01';
const ORDER = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4f01';
const BASE = `/seller/stores/${STORE}`;
const ORDER_PATH = `${BASE}/orders/${ORDER}`;
const usd = (amount: string) => ({ amount, currency: 'USD' });
const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
  });
const problem = (status: number, code: string): Reply => [status, { status, code, title: code }];

const quote = (version: number, status: string, fee: string, total: string, over = {}) => ({
  version,
  status,
  merchandiseTotal: usd('5.10'),
  deliveryFee: usd(fee),
  total: usd(total),
  issuedAt: '2026-12-24T09:00:00Z',
  expiresAt: '2026-12-24T11:00:00Z',
  ...over,
});

const order = (over: Record<string, unknown> = {}) => ({
  orderId: ORDER,
  reference: 'TC-ABCD2345',
  status: 'PENDING_CONFIRMATION',
  lines: [
    {
      lineId: 'l1',
      productName: { en: 'Synthetic Tea', km: 'តែសាកល្បង' },
      variantLabel: { en: 'Large' },
      quantity: 2,
      unitPrice: usd('2.55'),
      lineTotal: usd('5.10'),
    },
  ],
  merchandiseTotal: usd('5.10'),
  deliveryFeeStatus: 'PENDING',
  fulfillment: { method: 'DELIVERY_BY_STORE', deliveryAddress: 'Street 2004, Synthetic Village' },
  paymentMethod: 'CASH_ON_DELIVERY',
  contactName: 'Sokha Synthetic',
  contactPhone: '+85512345678',
  confirmationDeadline: '2026-12-25T03:00:00Z',
  createdAt: '2026-12-24T09:00:00Z',
  history: [],
  allowedActions: ['QUOTE', 'REJECT'],
  version: 4,
  ...over,
});

const pickup = (over: Record<string, unknown> = {}) =>
  order({
    deliveryFeeStatus: 'NOT_APPLICABLE',
    total: usd('5.10'),
    fulfillment: { method: 'PICKUP', pickup: { location: 'Synthetic stall 12' } },
    paymentMethod: 'CASH_ON_PICKUP',
    allowedActions: ['CONFIRM', 'REJECT'],
    ...over,
  });

const summary = (status: string, over = {}) => ({
  orderId: ORDER,
  reference: 'TC-ABCD2345',
  status,
  merchandiseTotal: usd('5.10'),
  fulfillmentMethod: 'DELIVERY_BY_STORE',
  itemCount: 2,
  contactName: 'Sokha Synthetic',
  createdAt: '2026-12-24T09:00:00Z',
  confirmationDeadline: '2026-12-25T03:00:00Z',
  ...over,
});

function server(handler: Handler) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const path = String(input).replace(/^.*\/api\/v1/, '');
      const method = init.method ?? 'GET';
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ method, path, body, key: new Headers(init.headers).get('Idempotency-Key') });
      const own = handler(method, path, body);
      if (own === 'network') throw new TypeError('network down');
      if (own) return json(own[0], own[1]);
      if (path === '/seller/telegram-auth/sessions')
        return json(201, {
          state: 'SIGNED_IN',
          accessToken: 'synthetic-access-token-0000000000000000000000',
          expiresAt: '2026-12-24T12:00:00Z',
          idleTimeoutSeconds: 1800,
          sellerId: '00000000-0000-4000-8000-000000000001',
        });
      if (path === '/seller/stores' && method === 'GET')
        return json(200, {
          items: [{ storeId: STORE, name: 'Shop 1', slug: 'shop-1', status: 'PUBLISHED', counted: true }],
        });
      if (path === BASE && method === 'GET')
        return json(200, {
          storeId: STORE,
          name: 'Shop 1',
          slug: 'shop-1',
          status: 'PUBLISHED',
          primaryCurrency: 'USD',
          version: 1,
        });
      if (path === `${BASE}/publication-checklist`) return json(200, { ready: true, items: [] });
      if (path === '/seller/quotas')
        return json(200, { stores: { counted: 1, limit: 3, overrideApplied: false } });
      if (path === '/seller/account/identity')
        return json(200, { passwordSet: true, recoveryEmailVerified: true, restriction: 'ACTIVE' });
      if (path.startsWith(`${BASE}/orders?`) || path === `${BASE}/orders`)
        return json(200, { items: [], nextCursor: null, pendingCount: 0 });
      return json(404, { status: 404, code: 'NOT_FOUND' });
    }),
  );
  return calls;
}

let launch = 0;
async function renderApp(path: string, language: 'en' | 'km' = 'en') {
  const i18n = await createI18n(language, resources);
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[path]}>
        <SellerSessionProvider initData={`query_id=orders-${++launch}&hash=00`}>
          <App telegram={environment} />
        </SellerSessionProvider>
      </MemoryRouter>
    </I18nextProvider>,
  );
}

const posts = (calls: Call[], suffix: string) =>
  calls.filter((c) => c.method === 'POST' && c.path === `${ORDER_PATH}/${suffix}`);

describe('seller order actions (PROMPT-016B)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
    localStorage.clear();
  });

  it('has Home, Products, Orders and Stock tabs and keeps every store setting reachable from Home', async () => {
    server(() => undefined);
    await renderApp('/');
    const manage = await screen.findByRole('navigation', { name: 'Manage' });
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toEqual(['Home', 'Products', 'Orders', 'Stock']);
    expect(within(nav).getByRole('link', { name: 'Orders' })).toHaveAttribute('href', '/orders');
    const targets = within(manage)
      .getAllByRole('link')
      .map((l) => l.getAttribute('href'));
    for (const to of [
      '/store/profile',
      '/store/categories',
      '/store/payments',
      '/store/delivery',
      '/store/policies',
      '/store/share',
      '/account/verification',
      '/account',
    ])
      expect(targets).toContain(to);
  });

  it('filters the list by status, shows the waiting count and the answer deadline, and drops the read-only note', async () => {
    const calls = server((m, p) => {
      if (m !== 'GET' || !p.startsWith(`${BASE}/orders`)) return undefined;
      if (p.includes('status=AWAITING_ACCEPTANCE'))
        return [
          200,
          {
            items: [summary('AWAITING_ACCEPTANCE', { quoteExpiresAt: '2026-12-24T11:00:00Z' })],
            nextCursor: null,
            pendingCount: 1,
          },
        ];
      return [200, { items: [summary('PENDING_CONFIRMATION')], nextCursor: null, pendingCount: 1 }];
    });
    await renderApp('/orders');
    expect(await screen.findByText('1 request waiting for you')).toBeInTheDocument();
    expect(screen.getByText(/Answer by 25 Dec 2026, 10:00/)).toBeInTheDocument();
    expect(screen.queryByText(/not available yet/)).not.toBeInTheDocument();
    const filters = screen.getByRole('group', { name: 'Show order requests' });
    expect(
      within(filters)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['All', 'Waiting for you1', 'Waiting for customer', 'Confirmed']);
    await userEvent.click(within(filters).getByRole('button', { name: 'Waiting for customer' }));
    expect(await screen.findByText(/Customer answers by 24 Dec 2026, 18:00/)).toBeInTheDocument();
    expect(calls.some((c) => c.path.includes('status=AWAITING_ACCEPTANCE'))).toBe(true);
    expect(calls.every((c) => !c.path.includes('/orders') || c.path.startsWith(BASE))).toBe(true);
  });

  it('confirms a pickup order after a confirmation dialog with the order version', async () => {
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET') return [200, pickup()];
      if (p === `${ORDER_PATH}/acceptance`)
        return [
          200,
          pickup({
            status: 'CONFIRMED',
            allowedActions: [],
            version: 5,
            confirmedAt: '2026-12-24T10:00:00Z',
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    expect(await screen.findByText(/Confirm or reject it by/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delivery fee/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm order' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/The total is \$5\.10/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm order' }));
    expect(await screen.findByText('Order confirmed.')).toBeInTheDocument();
    expect(screen.getByText('Confirmed. The total is fixed at $5.10.')).toBeInTheDocument();
    expect(screen.getByText(/not handled in TeleCart yet/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Confirm order|Reject order/ })).not.toBeInTheDocument();
    const [post] = posts(calls, 'acceptance');
    expect(post?.body).toEqual({ expectedVersion: 4 });
    expect(post?.key).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('validates the delivery fee, previews the exact total and sends the quote', async () => {
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET') return [200, order()];
      if (p === `${ORDER_PATH}/quotes`)
        return [
          200,
          order({
            status: 'AWAITING_ACCEPTANCE',
            deliveryFeeStatus: 'QUOTED',
            deliveryFee: usd('0.20'),
            total: usd('5.30'),
            quotes: [quote(1, 'OPEN', '0.20', '5.30', { estimate: 'Today before 6 pm' })],
            quoteExpiresAt: '2026-12-24T11:00:00Z',
            allowedActions: ['REVISE_QUOTE', 'REJECT'],
            version: 5,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    expect(screen.queryByRole('button', { name: 'Confirm order' })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Send delivery fee' }));
    const fee = screen.getByLabelText(/^Delivery fee \(USD\)/);
    await userEvent.type(fee, '1.234');
    await userEvent.click(screen.getByRole('button', { name: 'Send to customer' }));
    expect(
      screen.getByText('Enter an amount in US dollars with up to 2 decimals, for example 1.50.'),
    ).toBeInTheDocument();
    expect(posts(calls, 'quotes')).toHaveLength(0);
    await userEvent.clear(fee);
    await userEvent.type(fee, '0.2');
    // 5.10 + 0.20 is exactly 5.30 (no floating point drift).
    expect(screen.getByText('Products $5.10 + delivery $0.20 = total $5.30')).toBeInTheDocument();
    expect(screen.getByText(/The customer has 2 hours to accept/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/^Delivery estimate/), 'Today before 6 pm');
    await userEvent.click(screen.getByRole('button', { name: 'Send to customer' }));
    expect(
      await screen.findByText('Delivery fee sent. Waiting for the customer to accept it.'),
    ).toBeInTheDocument();
    expect(posts(calls, 'quotes')[0]?.body).toEqual({
      expectedVersion: 4,
      deliveryFee: '0.20',
      estimate: 'Today before 6 pm',
    });
    const quotes = screen.getByRole('region', { name: 'Delivery fees sent' });
    expect(within(quotes).getByText('Fee version 1')).toBeInTheDocument();
    expect(within(quotes).getByText('Open')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change delivery fee' })).toBeInTheDocument();
  });

  it('revises a quote, says how many changes remain and lists replaced versions', async () => {
    server((m, p) =>
      p === ORDER_PATH && m === 'GET'
        ? [
            200,
            order({
              status: 'AWAITING_ACCEPTANCE',
              deliveryFeeStatus: 'QUOTED',
              quotes: [quote(1, 'SUPERSEDED', '1.00', '6.10'), quote(2, 'OPEN', '1.50', '6.60')],
              quoteExpiresAt: '2026-12-24T11:00:00Z',
              allowedActions: ['REVISE_QUOTE', 'REJECT'],
            }),
          ]
        : undefined,
    );
    await renderApp(`/orders/${ORDER}`);
    expect(await screen.findByText('Replaced')).toBeInTheDocument();
    expect(screen.getByText(/Waiting for the customer to accept the delivery fee/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Change delivery fee' }));
    expect(screen.getByText(/replaces fee version 2.*This is your last change\./)).toBeInTheDocument();
  });

  it('rejects with a reason and requires a note for Other', async () => {
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET') return [200, order()];
      if (p === `${ORDER_PATH}/rejection`)
        return [
          200,
          order({
            status: 'REJECTED',
            endReason: 'SELLER_REJECTED',
            rejectionReason: 'OTHER',
            rejectionNote: 'Closed for a family event',
            allowedActions: [],
            version: 5,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Reject order' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject order' }));
    expect(within(dialog).getByText('Choose a reason.')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Other' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject order' }));
    expect(
      within(dialog).getByText(
        'Write a short note for your records (up to 500 characters). The customer does not see it.',
      ),
    ).toBeInTheDocument();
    expect(posts(calls, 'rejection')).toHaveLength(0);
    await userEvent.type(
      within(dialog).getByLabelText(/^Note for your records/),
      'Closed for a family event',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reject order' }));
    expect(await screen.findByText('Order rejected. The reserved items were released.')).toBeInTheDocument();
    expect(posts(calls, 'rejection')[0]?.body).toEqual({
      expectedVersion: 4,
      reason: 'OTHER',
      note: 'Closed for a family event',
    });
    expect(screen.getByText('Reason: Other')).toBeInTheDocument();
    expect(screen.getAllByText('Rejected').length).toBeGreaterThan(0);
  });

  it('explains ORDER_CHANGED and reloads the current order', async () => {
    let reads = 0;
    server((m, p) => {
      if (p === ORDER_PATH && m === 'GET') {
        reads += 1;
        return [
          200,
          reads === 1
            ? pickup()
            : pickup({
                status: 'CANCELLED',
                endReason: 'CUSTOMER_CANCELLED',
                allowedActions: [],
                version: 5,
              }),
        ];
      }
      if (p === `${ORDER_PATH}/acceptance`) return problem(409, 'ORDER_CHANGED');
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm order' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm order' }));
    expect(await screen.findByText(/This order changed while you were looking at it/)).toBeInTheDocument();
    expect(await screen.findByText(/The customer cancelled this request/)).toBeInTheDocument();
    expect(reads).toBe(2);
    expect(screen.queryByRole('button', { name: 'Confirm order' })).not.toBeInTheDocument();
  });

  it('reuses the idempotency key when retrying after a network failure and renews it after a change', async () => {
    let attempt = 0;
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET') return [200, order()];
      if (p === `${ORDER_PATH}/quotes`) {
        attempt += 1;
        if (attempt <= 2) return 'network';
        return [200, order({ status: 'AWAITING_ACCEPTANCE', allowedActions: [], version: 5 })];
      }
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Send delivery fee' }));
    const fee = screen.getByLabelText(/^Delivery fee \(USD\)/);
    await userEvent.type(fee, '1.5');
    await userEvent.click(screen.getByRole('button', { name: 'Send to customer' }));
    expect(
      await screen.findByText(/No connection\. We could not tell whether this was saved/),
    ).toBeInTheDocument();
    // Same input again: same key.
    await userEvent.click(screen.getByRole('button', { name: 'Send to customer' }));
    await waitFor(() => expect(posts(calls, 'quotes')).toHaveLength(2));
    // Changed input: a new attempt with a new key.
    await userEvent.clear(fee);
    await userEvent.type(fee, '2');
    await userEvent.click(screen.getByRole('button', { name: 'Send to customer' }));
    expect(
      await screen.findByText('Delivery fee sent. Waiting for the customer to accept it.'),
    ).toBeInTheDocument();
    const [first, second, third] = posts(calls, 'quotes');
    expect(first?.key).toMatch(/^[0-9a-f-]{36}$/);
    expect(second?.key).toBe(first?.key);
    expect(third?.key).not.toBe(first?.key);
    expect(third?.body).toEqual({ expectedVersion: 4, deliveryFee: '2.00' });
  });

  it('shows an order screen in Khmer without English fallbacks', async () => {
    server((m, p) => (p === ORDER_PATH && m === 'GET' ? [200, pickup()] : undefined));
    await renderApp(`/orders/${ORDER}`, 'km');
    expect(await screen.findByRole('button', { name: 'បញ្ជាក់ការបញ្ជាទិញ' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'បដិសេធការបញ្ជាទិញ' })).toBeInTheDocument();
    expect(screen.getByText('កំពុងរង់ចាំអ្នក')).toBeInTheDocument();
    expect(screen.getByText('តែសាកល្បង')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/orders016|Confirm order|Reject order|Waiting for you/);
  });
});

describe('order quote decimals', () => {
  it('parses fees per currency and adds amounts exactly', () => {
    expect(parseFee('1.5', 'USD')).toBe('1.50');
    expect(parseFee(' 2 ', 'USD')).toBe('2.00');
    expect(parseFee('1.234', 'USD')).toBeNull();
    expect(parseFee('-1', 'USD')).toBeNull();
    expect(parseFee('1,000', 'USD')).toBeNull();
    expect(parseFee('5000', 'KHR')).toBe('5000');
    expect(parseFee('5000.5', 'KHR')).toBeNull();
    expect(addAmounts('0.10', '0.20', 'USD')).toBe('0.30');
    expect(addAmounts('5.1', '0.2', 'USD')).toBe('5.30');
    expect(addAmounts('20000', '5000', 'KHR')).toBe('25000');
    expect(addAmounts('20000.00', '5000', 'KHR')).toBe('25000');
  });
});
