import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from '../App';
import { CustomerContext, type CustomerContextValue } from '../customer/useCustomer';
import { resources } from '../locales';

/** PROMPT-016B delivery quote decisions, order states and the open-request limit. Synthetic data only. */
const outside = {
  insideTelegram: false,
  platform: null,
  version: null,
  colorScheme: null,
  languageCode: null,
  startParam: null,
} as const;
const usd = (amount: string) => ({ amount, currency: 'USD' });
const SKU = '00000000-0000-4000-8000-0000000000c1';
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
  productName: { en: 'Classic Cotton T-Shirt', km: 'អាវយឺតកប្បាស' },
  quantity: 2,
  unitPrice: usd('14.50'),
  lineTotal: usd('29.00'),
  purchasable: true,
};
const quote = (version: number, status: string, fee: string, total: string, over = {}) => ({
  version,
  status,
  merchandiseTotal: usd('29.00'),
  deliveryFee: usd(fee),
  total: usd(total),
  issuedAt: '2026-12-24T09:00:00Z',
  expiresAt: '2026-12-24T11:00:00Z',
  ...over,
});
const order = (over: Record<string, unknown> = {}) => ({
  orderId: '00000000-0000-4000-8000-0000000000e1',
  reference: 'TC-ABCD2345',
  storeName: 'Demo Store',
  storeSlug: 'demo-store',
  status: 'PENDING_CONFIRMATION',
  lines: [{ ...line, lineId: 'l1' }],
  merchandiseTotal: usd('29.00'),
  deliveryFeeStatus: 'PENDING',
  fulfillment: { method: 'DELIVERY_BY_STORE', deliveryAddress: 'Street 2004, Synthetic Village' },
  paymentMethod: 'CASH_ON_DELIVERY',
  contactName: 'Sokha Synthetic',
  contactPhone: '+85512345678',
  confirmationDeadline: '2026-12-25T09:00:00Z',
  createdAt: '2026-12-24T09:00:00Z',
  cancellable: false,
  history: [],
  ...over,
});
const awaiting = (over: Record<string, unknown> = {}) =>
  order({
    status: 'AWAITING_ACCEPTANCE',
    deliveryFeeStatus: 'QUOTED',
    quotes: [
      quote(1, 'SUPERSEDED', '1.00', '30.00'),
      quote(2, 'OPEN', '1.50', '30.50', { estimate: 'Today before 6 pm' }),
    ],
    quoteExpiresAt: '2026-12-24T11:00:00Z',
    ...over,
  });

type Reply = { status: number; body: unknown } | 'network';
interface Backend {
  calls: { method: string; path: string; body?: unknown }[];
  reads: unknown[];
  routes: Record<string, (n: number) => Reply>;
}

function backend(state: Backend): typeof fetch {
  let readCount = 0;
  const counts: Record<string, number> = {};
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://test');
    const method = init?.method ?? 'GET';
    const path = url.pathname;
    state.calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
      });
    for (const [suffix, route] of Object.entries(state.routes)) {
      if (path.endsWith(suffix) && method === 'POST') {
        counts[suffix] = (counts[suffix] ?? 0) + 1;
        const reply = route(counts[suffix]);
        if (reply === 'network') throw new TypeError('network down');
        return json(reply.body, reply.status);
      }
    }
    if (path.endsWith('/orders/TC-ABCD2345')) {
      const body = state.reads[Math.min(readCount, state.reads.length - 1)];
      readCount += 1;
      return json(body);
    }
    if (path.endsWith('/orders') && method === 'GET')
      return json({
        items: [
          {
            reference: 'TC-ABCD2345',
            status: 'AWAITING_ACCEPTANCE',
            merchandiseTotal: usd('29.00'),
            deliveryFeeStatus: 'QUOTED',
            total: usd('30.50'),
            fulfillmentMethod: 'DELIVERY_BY_STORE',
            itemCount: 2,
            createdAt: '2026-12-24T09:00:00Z',
            quoteExpiresAt: '2026-12-24T11:00:00Z',
            confirmationDeadline: '2026-12-25T09:00:00Z',
          },
        ],
        nextCursor: null,
      });
    if (path.endsWith('/checkout/quotes'))
      return json({
        storeName: 'Demo Store',
        currency: 'USD',
        items: [line],
        merchandiseTotal: usd('29.00'),
        itemCount: 2,
        fulfillmentOptions: [{ method: 'PICKUP', paymentMethods: ['CASH_ON_PICKUP'] }],
        pickup: { location: 'Synthetic stall 12' },
        policyVersionId: '00000000-0000-4000-8000-0000000000d1',
        savedContact: { name: 'Sokha Synthetic' },
        confirmationHours: 24,
        blockers: [],
        warnings: [],
      });
    if (path.endsWith('/cart'))
      return json({
        storeId: STORE.storeId,
        cartId: 'c',
        items: [line],
        subtotal: usd('29.00'),
        warnings: [],
        itemCount: 2,
        acceptingOrders: true,
      });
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

async function open(path: string, state: Backend, language: 'en' | 'km' = 'en') {
  vi.stubGlobal('fetch', backend(state));
  const i18n = await createI18n(language, resources);
  return render(
    <I18nextProvider i18n={i18n}>
      <CustomerContext.Provider value={signedIn}>
        <MemoryRouter initialEntries={[path]}>
          <App telegram={outside} />
        </MemoryRouter>
      </CustomerContext.Provider>
    </I18nextProvider>,
  );
}

const ORDER_URL = '/s/demo-store/orders/TC-ABCD2345';
const problem = (code: string, status = 409): Reply => ({ status, body: { status, code, title: code } });
const decisions = (state: Backend, suffix: string) =>
  state.calls.filter((c) => c.method === 'POST' && c.path.endsWith(suffix));

describe('delivery quotes and order states (PROMPT-016B)', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('shows the latest open quote with its expiry and accepts exactly that version once', async () => {
    const state: Backend = {
      calls: [],
      reads: [awaiting()],
      routes: {
        '/quote-acceptance': (n) =>
          n === 1
            ? 'network'
            : {
                status: 200,
                body: order({
                  status: 'CONFIRMED',
                  deliveryFeeStatus: 'QUOTED',
                  deliveryFee: usd('1.50'),
                  total: usd('30.50'),
                  quotes: [quote(1, 'SUPERSEDED', '1.00', '30.00'), quote(2, 'ACCEPTED', '1.50', '30.50')],
                }),
              },
      },
    };
    await open(ORDER_URL, state);
    const card = await screen.findByRole('region', { name: 'Delivery fee from the store' });
    expect(within(card).getByText('$1.50')).toBeInTheDocument();
    expect(within(card).getByText('$30.50')).toBeInTheDocument();
    expect(within(card).getByText('Today before 6 pm')).toBeInTheDocument();
    expect(within(card).getByText(/Accept by 24 Dec 2026, 18:00 \(Cambodia time\)/)).toBeInTheDocument();
    expect(
      within(card).getByText('The store changed the delivery fee. This is the new amount.'),
    ).toBeInTheDocument();
    // The earlier version is listed as replaced, without its own actions.
    expect(within(card).getByText('Replaced')).toBeInTheDocument();
    expect(within(card).getAllByRole('button')).toHaveLength(2);
    expect(screen.getAllByText('Delivery fee to accept').length).toBeGreaterThan(0);

    await userEvent.click(within(card).getByRole('button', { name: 'Accept and confirm order' }));
    expect(await screen.findByText(/No connection/)).toBeInTheDocument();
    await userEvent.dblClick(screen.getByRole('button', { name: 'Accept and confirm order' }));
    expect(
      await screen.findByText('You accepted the delivery fee. Your order is confirmed.'),
    ).toBeInTheDocument();
    expect(decisions(state, '/quote-acceptance')).toHaveLength(2);
    expect(
      decisions(state, '/quote-acceptance').every(
        (c) => (c.body as { quoteVersion: number }).quoteVersion === 2,
      ),
    ).toBe(true);
    expect(
      screen.getByText(
        'Your order is confirmed. The total is $30.50. The store will contact you about payment and delivery.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Accept and confirm order' })).not.toBeInTheDocument();
    expect(screen.queryByText(/pay now|paid/i)).not.toBeInTheDocument();
  });

  it('declines only after confirmation', async () => {
    const state: Backend = {
      calls: [],
      reads: [awaiting()],
      routes: {
        '/quote-decline': () => ({
          status: 200,
          body: order({
            status: 'CANCELLED',
            endReason: 'QUOTE_DECLINED',
            quotes: [quote(2, 'DECLINED', '1.50', '30.50')],
          }),
        }),
      },
    };
    await open(ORDER_URL, state);
    await userEvent.click(await screen.findByRole('button', { name: 'Decline delivery fee' }));
    const dialog = screen.getByRole('dialog');
    expect(decisions(state, '/quote-decline')).toHaveLength(0);
    // The footer button (the close icon has the same name).
    const back = within(dialog).getAllByRole('button', { name: 'Go back' });
    await userEvent.click(back[back.length - 1] as HTMLElement);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Decline delivery fee' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Decline delivery fee' }),
    );
    expect(await screen.findByText('Declined by you')).toBeInTheDocument();
    expect(
      screen.getByText('You declined the delivery fee, so this request ended. Nothing is due.'),
    ).toBeInTheDocument();
    expect(decisions(state, '/quote-decline')[0]?.body).toEqual({ quoteVersion: 2 });
  });

  it('explains a replaced quote and shows the new amount', async () => {
    const state: Backend = {
      calls: [],
      reads: [
        awaiting(),
        awaiting({
          quotes: [
            quote(1, 'SUPERSEDED', '1.00', '30.00'),
            quote(2, 'SUPERSEDED', '1.50', '30.50'),
            quote(3, 'OPEN', '2.00', '31.00'),
          ],
        }),
      ],
      routes: { '/quote-acceptance': () => problem('QUOTE_SUPERSEDED') },
    };
    await open(ORDER_URL, state);
    await userEvent.click(await screen.findByRole('button', { name: 'Accept and confirm order' }));
    expect(
      await screen.findByText('The store changed the delivery fee — check the new amount.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('$31.00')).toBeInTheDocument();
    expect(screen.getAllByText('Replaced')).toHaveLength(2);
  });

  it('explains an expired quote and shows that the request ended', async () => {
    const state: Backend = {
      calls: [],
      reads: [
        awaiting(),
        order({
          status: 'EXPIRED',
          endReason: 'QUOTE_EXPIRED',
          quotes: [quote(2, 'EXPIRED', '1.50', '30.50')],
        }),
      ],
      routes: { '/quote-acceptance': () => problem('QUOTE_EXPIRED') },
    };
    await open(ORDER_URL, state);
    await userEvent.click(await screen.findByRole('button', { name: 'Accept and confirm order' }));
    expect(await screen.findByText('This quote has expired.')).toBeInTheDocument();
    expect(
      await screen.findByText(
        'You did not accept the delivery fee in time, so this request ended. Nothing is due.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Accept and confirm order' })).not.toBeInTheDocument();
  });

  it.each([
    [order(), 'Waiting for the store', /If the seller does not confirm by/],
    [
      order({
        status: 'CONFIRMED',
        fulfillment: { method: 'PICKUP', pickup: { location: 'Stall 12' } },
        deliveryFeeStatus: 'NOT_APPLICABLE',
        total: usd('29.00'),
      }),
      'Confirmed',
      /The total is \$29\.00\. The store will contact you about payment and pickup\./,
    ],
    [
      order({ status: 'REJECTED', endReason: 'SELLER_REJECTED', rejectionReason: 'CANNOT_DELIVER_TO_AREA' }),
      'Rejected by the store',
      /Reason: The store cannot deliver to your area/,
    ],
    [
      order({ status: 'REJECTED', endReason: 'SELLER_REJECTED', rejectionReason: 'OUT_OF_STOCK' }),
      'Rejected by the store',
      /Reason: An item is out of stock/,
    ],
    [
      order({ status: 'REJECTED', endReason: 'SELLER_REJECTED', rejectionReason: 'OTHER' }),
      'Rejected by the store',
      /Reason: Another reason/,
    ],
    [
      order({ status: 'CANCELLED', endReason: 'QUOTE_DECLINED' }),
      'Declined by you',
      /You declined the delivery fee/,
    ],
    [
      order({ status: 'EXPIRED', endReason: 'QUOTE_EXPIRED' }),
      'Expired',
      /You did not accept the delivery fee in time/,
    ],
    [
      order({ status: 'EXPIRED', endReason: 'CONFIRMATION_DEADLINE_PASSED' }),
      'Expired',
      /The store did not confirm in time/,
    ],
    [
      order({ status: 'CANCELLED', endReason: 'CUSTOMER_CANCELLED' }),
      'Cancelled',
      /You cancelled this request/,
    ],
  ])('labels and explains every state (%#)', async (current, label, text) => {
    const state: Backend = { calls: [], reads: [current], routes: {} };
    await open(ORDER_URL, state);
    expect(await screen.findByText(label)).toBeInTheDocument();
    expect(screen.getByText(text)).toBeInTheDocument();
    // An unknown delivery fee is never shown as zero.
    expect(screen.queryByText('$0.00')).not.toBeInTheDocument();
  });

  it('shows the quote deadline in My orders', async () => {
    const state: Backend = { calls: [], reads: [order()], routes: {} };
    await open('/s/demo-store/orders', state);
    expect(await screen.findByText('Delivery fee to accept')).toBeInTheDocument();
    expect(screen.getByText('Accept the delivery fee by 24 Dec 2026, 18:00')).toBeInTheDocument();
  });

  it('explains the open-request limit at checkout, links to My orders and keeps the cart', async () => {
    const state: Backend = {
      calls: [],
      reads: [order()],
      routes: {
        '/stores/demo-store/orders': () => problem('PENDING_ORDER_LIMIT'),
      },
    };
    await open('/s/demo-store/checkout', state);
    await userEvent.click(await screen.findByRole('radio', { name: /Store pickup/ }));
    await userEvent.type(screen.getByLabelText(/^Phone number/), '012 345 678');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm order request' }));
    expect(
      await screen.findByText('You already have the maximum number of open order requests in this store'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Your cart is kept\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to My orders' })).toHaveAttribute(
      'href',
      '/s/demo-store/orders',
    );
    expect(state.calls.some((c) => c.method === 'DELETE')).toBe(false);
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'Checkout' })).toBeInTheDocument(),
    );
  });

  it('shows the quote decision in Khmer without English fallbacks', async () => {
    const state: Backend = { calls: [], reads: [awaiting()], routes: {} };
    await open(ORDER_URL, state, 'km');
    expect(await screen.findByRole('button', { name: 'ទទួលយក និងបញ្ជាក់ការបញ្ជាទិញ' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'ថ្លៃដឹកជញ្ជូនពីហាង' })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/order016|Accept and confirm|Delivery fee|Replaced/);
  });
});
