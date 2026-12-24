import { cambodiaTime } from './orderLogic';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from '../App';
import { CustomerContext, type CustomerContextValue } from '../customer/useCustomer';
import { resources } from '../locales';
import { parentOf } from './logic';
import { forgetSubmission, submissionKey } from './orderLogic';

/** PROMPT-016A checkout and order requests. Synthetic data only (AGENTS.md §8). */
const outside = {
  insideTelegram: false,
  platform: null,
  version: null,
  colorScheme: null,
  languageCode: null,
  startParam: null,
} as const;
const usd = (amount: string) => ({ amount, currency: 'USD' });
const value = (en: string) => ({ en });
const SKU = '00000000-0000-4000-8000-0000000000c1';
const POLICY = '00000000-0000-4000-8000-0000000000d1';
const STORE = {
  storeId: '00000000-0000-4000-8000-0000000000a1',
  slug: 'demo-store',
  canonicalSlug: 'demo-store',
  name: 'Demo Store',
  status: 'PUBLISHED',
  acceptingOrders: true,
  primaryCurrency: 'USD',
  attribution: 'Powered by TeleCart',
};
const line = {
  skuId: SKU,
  productId: '00000000-0000-4000-8000-0000000000b1',
  productName: value('Classic Cotton T-Shirt'),
  variantLabel: value('M / Black'),
  quantity: 2,
  unitPrice: usd('14.50'),
  lineTotal: usd('29.00'),
  purchasable: true,
};
const cart = {
  storeId: STORE.storeId,
  cartId: 'c',
  items: [line],
  subtotal: usd('29.00'),
  warnings: [],
  itemCount: 2,
  acceptingOrders: true,
};
const quote = {
  storeName: 'Demo Store',
  currency: 'USD',
  items: [line],
  merchandiseTotal: usd('29.00'),
  itemCount: 2,
  fulfillmentOptions: [
    { method: 'PICKUP', paymentMethods: ['CASH_ON_PICKUP'] },
    { method: 'DELIVERY_BY_APP', paymentMethods: ['CASH_ON_DELIVERY'] },
    { method: 'DELIVERY_BY_STORE', paymentMethods: ['CASH_ON_DELIVERY'] },
  ],
  pickup: { location: 'Synthetic stall 12' },
  policyVersionId: POLICY,
  savedContact: { name: 'Sokha Synthetic' },
  confirmationHours: 24,
  blockers: [],
  warnings: [],
};
const order = (over: Record<string, unknown> = {}) => ({
  orderId: '00000000-0000-4000-8000-0000000000e1',
  reference: 'TC-ABCD2345',
  storeName: 'Demo Store',
  storeSlug: 'demo-store',
  status: 'PENDING_CONFIRMATION',
  lines: [{ ...line, lineId: 'l1' }],
  merchandiseTotal: usd('29.00'),
  deliveryFeeStatus: 'PENDING',
  fulfillment: { method: 'DELIVERY_BY_APP', deliveryAddress: 'Street 2004, Synthetic Village' },
  paymentMethod: 'CASH_ON_DELIVERY',
  contactName: 'Sokha Synthetic',
  contactPhone: '+85512345678',
  confirmationDeadline: '2026-12-25T09:00:00Z',
  createdAt: '2026-12-24T09:00:00Z',
  cancellable: true,
  history: [],
  ...over,
});

interface Backend {
  calls: { method: string; path: string; body?: unknown; key?: string | null }[];
  submit?: (n: number) => Response | Promise<Response>;
  current?: ReturnType<typeof order>;
}

function backend(state: Backend): typeof fetch {
  let submits = 0;
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://test');
    const method = init?.method ?? 'GET';
    const headers = new Headers(init?.headers);
    state.calls.push({
      method,
      path: url.pathname,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      key: headers.get('Idempotency-Key'),
    });
    const json = (body: unknown, status = 200) => Response.json(body, { status });
    const path = url.pathname;
    if (path.endsWith('/checkout/quotes')) return json(quote);
    if (path.endsWith('/orders') && method === 'POST') {
      submits += 1;
      if (state.submit) return state.submit(submits);
      state.current = order();
      return json(state.current, 201);
    }
    if (path.endsWith('/cancellation')) {
      state.current = order({ status: 'CANCELLED', endReason: 'CUSTOMER_CANCELLED', cancellable: false });
      return json(state.current);
    }
    if (path.endsWith('/orders/TC-ABCD2345')) return json(state.current ?? order());
    if (path.endsWith('/orders')) {
      return json({
        items: [
          {
            reference: 'TC-ABCD2345',
            status: 'EXPIRED',
            merchandiseTotal: usd('29.00'),
            deliveryFeeStatus: 'PENDING',
            fulfillmentMethod: 'DELIVERY_BY_STORE',
            itemCount: 2,
            createdAt: '2026-12-24T09:00:00Z',
            confirmationDeadline: '2026-12-25T09:00:00Z',
          },
        ],
        nextCursor: null,
      });
    }
    if (path.endsWith('/cart')) return json(cart);
    if (path.endsWith('/policies')) return json({}, 404);
    if (path.endsWith('/categories')) return json({ items: [] });
    if (path.endsWith('/products')) return json({ items: [], nextCursor: null });
    if (path.endsWith('/stores/demo-store')) return json(STORE);
    return json({ maintenanceScheduled: false });
  }) as unknown as typeof fetch;
}

const signedIn: CustomerContextValue = {
  status: 'signed-in',
  profile: null,
  errorCode: null,
  retry: () => undefined,
  webApp: null,
};

async function open(path: string, state: Backend) {
  vi.stubGlobal('fetch', backend(state));
  const i18n = await createI18n('en', resources);
  render(
    <I18nextProvider i18n={i18n}>
      <CustomerContext.Provider value={signedIn}>
        <MemoryRouter initialEntries={[path]}>
          <App telegram={outside} />
        </MemoryRouter>
      </CustomerContext.Provider>
    </I18nextProvider>,
  );
}

const posts = (state: Backend) =>
  state.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/orders'));

describe('checkout and order requests (PROMPT-016A)', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('opens checkout from the cart and offers only the store methods, with no delivery fee shown as zero', async () => {
    const state: Backend = { calls: [] };
    await open('/s/demo-store/cart', state);
    await userEvent.click(await screen.findByRole('button', { name: 'Continue to checkout' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Checkout' })).toBeInTheDocument();
    const methods = screen.getByRole('group', { name: 'How do you want to receive your order?' });
    expect(within(methods).getAllByRole('radio')).toHaveLength(3);
    // Saved contact is reused.
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Sokha Synthetic');

    await userEvent.click(screen.getByRole('radio', { name: /Delivery by app/ }));
    expect(screen.getByLabelText(/^Delivery address/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Preferred delivery app/)).toBeInTheDocument();
    expect(screen.getByText('Seller will confirm')).toBeInTheDocument();
    expect(screen.queryByText('Total')).not.toBeInTheDocument();
    expect(screen.queryByText(/\$0\.00/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: /Store pickup/ }));
    expect(screen.queryByLabelText(/^Delivery address/)).not.toBeInTheDocument();
    expect(screen.getByText('Synthetic stall 12')).toBeInTheDocument();
    expect(screen.getByText('No delivery fee')).toBeInTheDocument();
    expect(screen.getByText('Total')).toBeInTheDocument();
  });

  it('validates required details before sending anything', async () => {
    const state: Backend = { calls: [] };
    await open('/s/demo-store/checkout', state);
    await userEvent.click(await screen.findByRole('radio', { name: /Delivery by store/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm order request' }));
    expect(screen.getByText('Enter a Cambodian phone number, for example 012 345 678.')).toBeInTheDocument();
    expect(screen.getByText('Enter the delivery address (at least 10 characters).')).toBeInTheDocument();
    expect(posts(state)).toHaveLength(0);
  });

  it('sends one request with a key, shows "Order requested" and the deadline, and reuses the key after a lost answer', async () => {
    const state: Backend = {
      calls: [],
      submit: async (n) => {
        if (n === 1) throw new TypeError('network down');
        await new Promise((r) => setTimeout(r, 50));
        state.current = order();
        return Response.json(state.current, { status: 201 });
      },
    };
    await open('/s/demo-store/checkout', state);
    await userEvent.click(await screen.findByRole('radio', { name: /Delivery by app/ }));
    await userEvent.type(screen.getByLabelText(/^Phone number/), '012 345 678');
    await userEvent.type(screen.getByLabelText(/^Delivery address/), 'Street 2004, Synthetic Village');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm order request' }));
    expect(await screen.findByText('No connection')).toBeInTheDocument();
    expect(posts(state)).toHaveLength(1);

    // A double tap while the request is on its way sends it once.
    await userEvent.dblClick(screen.getByRole('button', { name: 'Confirm order request' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Order TC-ABCD2345' })).toBeInTheDocument();
    expect(posts(state)).toHaveLength(2);
    const [first, second] = posts(state);
    expect(first?.key).toMatch(/^[0-9a-f-]{36}$/);
    expect(second?.key).toBe(first?.key);
    expect(second?.body).toMatchObject({
      fulfillmentMethod: 'DELIVERY_BY_APP',
      paymentMethod: 'CASH_ON_DELIVERY',
      reviewedSubtotal: usd('29.00'),
      acceptedPolicyVersionId: POLICY,
    });
    expect(screen.getByText('Order requested')).toBeInTheDocument();
    // PROMPT-016B wording for PENDING_CONFIRMATION.
    expect(screen.getByText('Waiting for the store')).toBeInTheDocument();
    expect(screen.getByText(/If the seller does not confirm by .* \(Cambodia time\)/)).toBeInTheDocument();
    expect(screen.queryByText('Total')).not.toBeInTheDocument();
  });

  it('asks the customer to review again when the price changed, without sending a second request on its own', async () => {
    const state: Backend = {
      calls: [],
      submit: () =>
        new Response(JSON.stringify({ code: 'PRICE_CHANGED', status: 409, title: 'Price changed' }), {
          status: 409,
          headers: { 'Content-Type': 'application/problem+json' },
        }),
    };
    await open('/s/demo-store/checkout', state);
    await userEvent.click(await screen.findByRole('radio', { name: /Store pickup/ }));
    await userEvent.type(screen.getByLabelText(/^Phone number/), '012 345 678');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm order request' }));
    expect(await screen.findByText('A price changed')).toBeInTheDocument();
    await waitFor(() =>
      expect(state.calls.filter((c) => c.path.endsWith('/checkout/quotes')).length).toBe(2),
    );
    expect(posts(state)).toHaveLength(1);
  });

  it('cancels a pending request after confirmation and shows that nothing is due', async () => {
    const state: Backend = { calls: [] };
    await open('/s/demo-store/orders/TC-ABCD2345', state);
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel order request' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.selectOptions(within(dialog).getByRole('combobox'), 'CHANGED_MIND');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel request' }));
    expect(await screen.findByText('Cancelled')).toBeInTheDocument();
    expect(screen.getByText('You cancelled this request. Nothing is due.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel order request' })).not.toBeInTheDocument();
    expect(state.calls.find((c) => c.path.endsWith('/cancellation'))?.body).toEqual({
      reasonCode: 'CHANGED_MIND',
    });
  });

  it('lists the customer orders of this store', async () => {
    const state: Backend = { calls: [] };
    await open('/s/demo-store/orders', state);
    expect(await screen.findByRole('heading', { level: 1, name: 'My orders' })).toBeInTheDocument();
    expect(screen.getByText('Expired')).toBeInTheDocument();
    expect(screen.getByText(/2 items · \$29\.00 · Delivery by store/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /My orders/ })).toBeInTheDocument();
  });

  it('goes back from checkout to the cart and from an order to the list', () => {
    expect(parentOf('/s/demo-store/checkout')).toBe('/s/demo-store/cart');
    expect(parentOf('/s/demo-store/orders/TC-ABCD2345')).toBe('/s/demo-store/orders');
    expect(parentOf('/s/demo-store/orders')).toBe('/s/demo-store');
  });

  it('keeps one submission key per exact request body', () => {
    const body = { fulfillmentMethod: 'PICKUP' } as never;
    let n = 0;
    const next = () => `00000000-0000-4000-8000-00000000000${++n}`;
    const a = submissionKey('demo-store', body, next);
    expect(submissionKey('demo-store', body, next)).toBe(a);
    expect(submissionKey('demo-store', { fulfillmentMethod: 'DELIVERY_BY_APP' } as never, next)).not.toBe(a);
    forgetSubmission('demo-store');
    expect(submissionKey('demo-store', body, next)).not.toBe(a);
  });

  it('shows order times in Cambodia time with Khmer month names in Khmer (regression)', () => {
    // 2026-12-25T03:00:00Z is 10:00 in Phnom Penh (UTC+7); no browser Khmer locale data is needed.
    expect(cambodiaTime('2026-12-25T03:00:00Z', 'en')).toBe('25 Dec 2026, 10:00');
    expect(cambodiaTime('2026-12-25T03:00:00Z', 'km')).toMatch(/^25 \S+ 2026, 10:00$/);
    expect(cambodiaTime('2026-12-25T03:00:00Z', 'km')).not.toContain('Dec');
  });
});
