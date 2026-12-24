import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from '../App';
import { CustomerContext, type CustomerContextValue } from '../customer/useCustomer';
import { resources } from '../locales';
import { timeLeft, writeAccess } from './progressLogic';

/** PROMPT-016C customer payment, progress, pickup code and Telegram updates. Synthetic data only. */
const outside = {
  insideTelegram: false,
  platform: null,
  version: null,
  colorScheme: null,
  languageCode: null,
  startParam: null,
} as const;
const usd = (amount: string) => ({ amount, currency: 'USD' });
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
  lineId: 'l1',
  skuId: '00000000-0000-4000-8000-0000000000c1',
  productId: '00000000-0000-4000-8000-0000000000b1',
  productName: { en: 'Classic Cotton T-Shirt' },
  variantLabel: { en: 'M / Black' },
  quantity: 2,
  unitPrice: usd('14.50'),
  lineTotal: usd('29.00'),
};
const FUTURE = new Date(Date.now() + (2 * 60 + 5) * 60_000).toISOString();

const order = (over: Record<string, unknown> = {}) => ({
  orderId: '00000000-0000-4000-8000-0000000000e1',
  reference: 'TC-ABCD2345',
  storeName: 'Demo Store',
  storeSlug: 'demo-store',
  status: 'CONFIRMED',
  lines: [line],
  merchandiseTotal: usd('29.00'),
  deliveryFeeStatus: 'QUOTED',
  deliveryFee: usd('1.50'),
  total: usd('30.50'),
  fulfillment: { method: 'DELIVERY_BY_STORE', deliveryAddress: 'Street 2004, Synthetic Village' },
  paymentMethod: 'KHQR',
  contactName: 'Sokha Synthetic',
  contactPhone: '+85512345678',
  confirmationDeadline: '2026-12-25T09:00:00Z',
  confirmedAt: '2026-12-24T09:30:00Z',
  createdAt: '2026-12-24T09:00:00Z',
  cancellable: false,
  payment: { status: 'AWAITING_PAYMENT', method: 'KHQR', amountDue: usd('30.50'), deadline: FUTURE },
  fulfillmentProgress: { status: 'NOT_STARTED' },
  mayReportPayment: true,
  history: [],
  ...over,
});

const khqrInstructions = {
  method: 'KHQR',
  accountName: 'Synthetic Shop Account',
  khqrImageAvailable: true,
  amount: usd('30.50'),
  reference: 'TC-ABCD2345',
  deadline: FUTURE,
  snapshotId: '00000000-0000-4000-8000-0000000000f1',
};
const bankInstructions = {
  method: 'BANK_TRANSFER',
  accountName: 'Synthetic Shop Account',
  bankName: 'Synthetic Bank',
  accountNumberMasked: '•••• 6789',
  accountNumber: '000123456789',
  amount: usd('30.50'),
  reference: 'TC-ABCD2345',
  deadline: FUTURE,
  snapshotId: '00000000-0000-4000-8000-0000000000f2',
};

type Reply = { status: number; body?: unknown } | 'network' | Response;
interface Backend {
  calls: { method: string; path: string; body?: unknown; key: string | null }[];
  routes: Record<string, (n: number, method: string) => Reply | undefined>;
}

function backend(state: Backend): typeof fetch {
  const counts: Record<string, number> = {};
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://test');
    const method = init?.method ?? 'GET';
    const path = url.pathname;
    state.calls.push({
      method,
      path,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      key: new Headers(init?.headers).get('Idempotency-Key'),
    });
    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
      });
    for (const [suffix, route] of Object.entries(state.routes)) {
      if (!path.endsWith(suffix)) continue;
      const k = `${method} ${suffix}`;
      counts[k] = (counts[k] ?? 0) + 1;
      const reply = route(counts[k], method);
      if (reply === undefined) continue;
      if (reply === 'network') throw new TypeError('network down');
      if (reply instanceof Response) return reply;
      return json(reply.body ?? {}, reply.status);
    }
    if (path.endsWith('/cart'))
      return json({
        storeId: STORE.storeId,
        cartId: 'c',
        items: [],
        subtotal: usd('0.00'),
        warnings: [],
        itemCount: 0,
        acceptingOrders: true,
      });
    if (path.endsWith('/policies')) return json({}, 404);
    if (path.endsWith('/categories')) return json({ items: [] });
    if (path.endsWith('/products')) return json({ items: [], nextCursor: null });
    if (path.endsWith('/stores/demo-store')) return json(STORE);
    if (path.endsWith('/notification-permission')) return json({ status: 'DECLINED', mayPrompt: false });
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

async function open(path: string | { pathname: string; state: unknown }, state: Backend, language = 'en') {
  vi.stubGlobal('fetch', backend(state));
  const i18n = await createI18n(language as 'en' | 'km', resources);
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
const reports = (state: Backend) =>
  state.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/payment-submissions'));
const permissionUpdates = (state: Backend) =>
  state.calls.filter((c) => c.method === 'PUT' && c.path.endsWith('/notification-permission'));

describe('customer payment (PROMPT-016C)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows the exact amount, the deadline, the KHQR image from a blob and the payment reference', async () => {
    const createObjectURL = vi.fn(() => 'blob:synthetic-khqr');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({ status: 200, body: order() }),
        '/payment-instructions': () => ({ status: 200, body: khqrInstructions }),
        '/khqr-image': () => new Response(new Blob(['synthetic'], { type: 'image/png' }), { status: 200 }),
      },
    };
    const view = await open(ORDER_URL, state);
    const card = await screen.findByTestId('customer-payment');
    expect(within(card).getByText('To pay')).toBeInTheDocument();
    expect(within(card).getByText('$30.50')).toBeInTheDocument();
    expect(within(card).getByText(/^Pay by .* \(Cambodia time\)$/)).toBeInTheDocument();
    expect(
      within(card).getByText(/About 2 h \d+ min left\. The deadline above does not change\./),
    ).toBeInTheDocument();
    expect(
      within(card).getByText('Pay the seller directly — TeleCart never holds your money.'),
    ).toBeInTheDocument();
    const image = await within(card).findByRole('img', {
      name: 'KHQR code of Synthetic Shop Account for this order',
    });
    expect(image).toHaveAttribute('src', 'blob:synthetic-khqr');
    expect(within(card).getByLabelText('Payment reference')).toHaveValue('TC-ABCD2345');
    expect(within(card).getByText('Put this in the transfer note.')).toBeInTheDocument();
    expect(state.calls.some((c) => c.path.endsWith('/payment-instructions/khqr-image'))).toBe(true);
    view.unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:synthetic-khqr');
  });

  it('shows bank transfer details with the full account number and copy buttons', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: order({
            paymentMethod: 'BANK_TRANSFER',
            payment: {
              status: 'AWAITING_PAYMENT',
              method: 'BANK_TRANSFER',
              amountDue: usd('30.50'),
              deadline: FUTURE,
            },
          }),
        }),
        '/payment-instructions': () => ({ status: 200, body: bankInstructions }),
      },
    };
    await open(ORDER_URL, state);
    const instructions = await screen.findByTestId('payment-instructions');
    expect(within(instructions).getByText('Synthetic Shop Account')).toBeInTheDocument();
    expect(within(instructions).getByText('Synthetic Bank')).toBeInTheDocument();
    expect(within(instructions).getByLabelText('Account number')).toHaveValue('000123456789');
    expect(within(instructions).queryByText('•••• 6789')).not.toBeInTheDocument();
    expect(within(instructions).queryByRole('img')).not.toBeInTheDocument();
    const copies = within(instructions).getAllByRole('button', { name: 'Copy' });
    expect(copies).toHaveLength(2);
    await userEvent.click(copies[0] as HTMLElement);
    expect(writeText).toHaveBeenCalledWith('000123456789');
    await userEvent.click(copies[1] as HTMLElement);
    expect(writeText).toHaveBeenCalledWith('TC-ABCD2345');
  });

  it('reports "I have paid" once, reusing the idempotency key after a lost answer, and never says "paid"', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({ status: 200, body: order() }),
        '/payment-instructions': () => ({
          status: 200,
          body: { ...khqrInstructions, khqrImageAvailable: false },
        }),
        '/payment-submissions': (n) =>
          n === 1
            ? 'network'
            : {
                status: 200,
                body: order({
                  payment: {
                    status: 'PENDING_VERIFICATION',
                    method: 'KHQR',
                    amountDue: usd('30.50'),
                    deadline: FUTURE,
                    reportedAt: '2026-12-24T10:00:00Z',
                    reportedReference: 'SYN-TX-42',
                  },
                  mayReportPayment: false,
                }),
              },
      },
    };
    await open(ORDER_URL, state);
    await userEvent.click(await screen.findByTestId('report-payment'));
    expect(screen.getByRole('heading', { name: 'Tell the seller you paid' })).toBeInTheDocument();
    expect(screen.getByText(/This is not proof of payment/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/^Transaction reference/), 'SYN-TX-42');
    await userEvent.click(screen.getByRole('button', { name: 'Send to the seller' }));
    expect(await screen.findByText(/No connection\. Press “Send to the seller” again/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Send to the seller' }));
    expect(await screen.findByText('Sent. Waiting for the seller to check the payment.')).toBeInTheDocument();
    const [first, second] = reports(state);
    expect(first?.key).toMatch(/^[0-9a-f-]{36}$/);
    expect(second?.key).toBe(first?.key);
    expect(second?.body).toEqual({ transactionReference: 'SYN-TX-42' });
    expect(screen.getByText('Waiting for the seller to check the payment.')).toBeInTheDocument();
    expect(screen.getByText('Reference you gave: SYN-TX-42')).toBeInTheDocument();
    expect(screen.queryByTestId('report-payment')).not.toBeInTheDocument();
    expect(screen.queryByText(/^Paid$/)).not.toBeInTheDocument();
  });

  it('sends a double tap on "Send to the seller" once', async () => {
    let release: (r: Response) => void = () => undefined;
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({ status: 200, body: order() }),
        '/payment-instructions': () => ({
          status: 200,
          body: { ...khqrInstructions, khqrImageAvailable: false },
        }),
      },
    };
    await open(ORDER_URL, state);
    // A slow answer: the second tap arrives while the first report is on its way.
    const slow = new Promise<Response>((resolve) => {
      release = resolve;
    });
    const fetchMock = globalThis.fetch as unknown as ReturnType<typeof vi.fn>;
    const original = fetchMock.getMockImplementation() as (
      input: RequestInfo | URL,
      init?: RequestInit,
    ) => Promise<Response>;
    fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/payment-submissions')) {
        state.calls.push({ method: 'POST', path: '/payment-submissions', key: null });
        return slow;
      }
      return original(input, init);
    });
    await userEvent.click(await screen.findByTestId('report-payment'));
    await userEvent.dblClick(screen.getByRole('button', { name: 'Send to the seller' }));
    release(
      Response.json(
        order({
          payment: { status: 'PENDING_VERIFICATION', method: 'KHQR', amountDue: usd('30.50') },
          mayReportPayment: false,
        }),
      ),
    );
    expect(await screen.findByText('Sent. Waiting for the seller to check the payment.')).toBeInTheDocument();
    expect(state.calls.filter((c) => c.path.endsWith('/payment-submissions'))).toHaveLength(1);
  });

  it('explains a payment the seller could not find and lets the customer report again', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: order({
            payment: {
              status: 'VERIFICATION_FAILED',
              method: 'KHQR',
              amountDue: usd('30.50'),
              deadline: FUTURE,
              rejectionReason: 'NOT_RECEIVED',
            },
          }),
        }),
        '/payment-instructions': () => ({
          status: 200,
          body: { ...khqrInstructions, khqrImageAvailable: false },
        }),
      },
    };
    await open(ORDER_URL, state);
    expect(
      await screen.findByText('The seller could not find your payment: it has not arrived.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/then tell the seller again/)).toBeInTheDocument();
    expect(screen.getByTestId('report-payment')).toBeInTheDocument();
  });

  it('shows the cash amount without instructions or a report button', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: order({
            paymentMethod: 'CASH_ON_DELIVERY',
            payment: { status: 'CASH_DUE', method: 'CASH_ON_DELIVERY', amountDue: usd('30.50') },
            mayReportPayment: false,
          }),
        }),
      },
    };
    await open(ORDER_URL, state);
    expect(await screen.findByText('Pay cash on delivery: $30.50')).toBeInTheDocument();
    expect(screen.queryByTestId('payment-instructions')).not.toBeInTheDocument();
    expect(screen.queryByTestId('report-payment')).not.toBeInTheDocument();
    expect(state.calls.some((c) => c.path.endsWith('/payment-instructions'))).toBe(false);
    expect(screen.getByText('Your order is confirmed. The total is $30.50.')).toBeInTheDocument();
  });

  it('says the seller owes a refund without promising when', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: order({
            status: 'EXPIRED',
            endReason: 'PAYMENT_EXPIRED',
            payment: {
              status: 'REFUND_PENDING',
              method: 'KHQR',
              amountDue: usd('30.50'),
              refundObligation: {
                amount: usd('30.50'),
                reason: 'LATE_PAYMENT',
                createdAt: '2026-12-24T13:00:00Z',
              },
            },
            fulfillmentProgress: { status: 'CANCELLED' },
            mayReportPayment: false,
          }),
        }),
      },
    };
    await open(ORDER_URL, state);
    expect(await screen.findByText('The seller owes you a refund of $30.50.')).toBeInTheDocument();
    expect(screen.getByText(/TeleCart does not hold money/)).toBeInTheDocument();
    expect(screen.getByText(/The payment time ended before a payment was confirmed/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/within \d|days|guarantee/i);
  });
});

describe('customer progress and pickup code (PROMPT-016C)', () => {
  afterEach(() => vi.unstubAllGlobals());

  const ready = (over: Record<string, unknown> = {}) =>
    order({
      deliveryFeeStatus: 'NOT_APPLICABLE',
      deliveryFee: undefined,
      total: usd('29.00'),
      fulfillment: { method: 'PICKUP', pickup: { location: 'Synthetic stall 12' } },
      paymentMethod: 'CASH_ON_PICKUP',
      payment: { status: 'CASH_DUE', method: 'CASH_ON_PICKUP', amountDue: usd('29.00') },
      fulfillmentProgress: {
        status: 'READY_FOR_PICKUP',
        preparingAt: '2026-12-24T10:00:00Z',
        readyAt: '2026-12-24T11:00:00Z',
        collectionDeadline: '2026-12-27T11:00:00Z',
      },
      mayReportPayment: false,
      ...over,
    });

  it('shows the pickup code prominently while ready for pickup', async () => {
    const state: Backend = {
      calls: [],
      routes: { '/orders/TC-ABCD2345': () => ({ status: 200, body: ready({ pickupCode: '482913' }) }) },
    };
    await open(ORDER_URL, state);
    const code = await screen.findByTestId('pickup-code');
    expect(code).toHaveTextContent('482913');
    expect(within(code).getByText('Pickup code 4 8 2 9 1 3')).toBeInTheDocument();
    expect(screen.getByText('Show this code to the seller when you collect.')).toBeInTheDocument();
    expect(screen.getByText('Collect by 27 Dec 2026, 18:00 (Cambodia time)')).toBeInTheDocument();
    expect(screen.getByText('Pay cash at pickup: $29.00')).toBeInTheDocument();
    const steps = screen.getByRole('list', { name: 'Progress' });
    expect(within(steps).getByText('Ready for pickup')).toBeInTheDocument();
  });

  it('shows no pickup code when the server sends none, and says an online payment comes first', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: ready({
            paymentMethod: 'KHQR',
            payment: {
              status: 'PENDING_VERIFICATION',
              method: 'KHQR',
              amountDue: usd('29.00'),
              deadline: FUTURE,
            },
          }),
        }),
        '/payment-instructions': () => ({
          status: 200,
          body: { ...khqrInstructions, khqrImageAvailable: false },
        }),
      },
    };
    await open(ORDER_URL, state);
    expect(await screen.findByTestId('customer-progress')).toBeInTheDocument();
    expect(screen.queryByTestId('pickup-code')).not.toBeInTheDocument();
    expect(
      screen.getByText('The seller must confirm your payment before handing over the order.'),
    ).toBeInTheDocument();
  });

  it('shows the completion time and the return window as information only', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: order({
            status: 'COMPLETED',
            completedAt: '2026-12-24T12:00:00Z',
            returnWindowEndsAt: '2026-12-31T16:59:59Z',
            payment: { status: 'VERIFIED', method: 'KHQR', amountDue: usd('30.50') },
            fulfillmentProgress: {
              status: 'DELIVERED',
              dispatchedAt: '2026-12-24T10:00:00Z',
              deliveredAt: '2026-12-24T12:00:00Z',
            },
            mayReportPayment: false,
          }),
        }),
      },
    };
    await open(ORDER_URL, state);
    const done = await screen.findByTestId('order-completed');
    expect(within(done).getByText('Completed on 24 Dec 2026, 19:00 (Cambodia time).')).toBeInTheDocument();
    expect(within(done).getByText('Returns: until 31 Dec 2026, 23:59 (Cambodia time).')).toBeInTheDocument();
    expect(screen.getByText('The seller confirmed they received your payment.')).toBeInTheDocument();
    expect(screen.getAllByText('Completed').length).toBeGreaterThan(0);
  });

  it('shows payment and progress chips in My orders', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders': (_n, method) =>
          method === 'GET'
            ? {
                status: 200,
                body: {
                  items: [
                    {
                      reference: 'TC-ABCD2345',
                      status: 'CONFIRMED',
                      paymentStatus: 'AWAITING_PAYMENT',
                      fulfillmentStatus: 'NOT_STARTED',
                      merchandiseTotal: usd('29.00'),
                      deliveryFeeStatus: 'QUOTED',
                      total: usd('30.50'),
                      fulfillmentMethod: 'DELIVERY_BY_STORE',
                      itemCount: 2,
                      createdAt: '2026-12-24T09:00:00Z',
                      confirmationDeadline: '2026-12-25T09:00:00Z',
                    },
                    {
                      reference: 'TC-EFGH6789',
                      status: 'COMPLETED',
                      paymentStatus: 'CASH_COLLECTED',
                      fulfillmentStatus: 'COLLECTED',
                      merchandiseTotal: usd('29.00'),
                      deliveryFeeStatus: 'NOT_APPLICABLE',
                      total: usd('29.00'),
                      fulfillmentMethod: 'PICKUP',
                      itemCount: 2,
                      createdAt: '2026-12-24T09:00:00Z',
                      confirmationDeadline: '2026-12-25T09:00:00Z',
                    },
                  ],
                  nextCursor: null,
                },
              }
            : undefined,
      },
    };
    await open('/s/demo-store/orders', state);
    expect(await screen.findByText('Payment: To pay')).toBeInTheDocument();
    expect(screen.queryByText('Not started')).not.toBeInTheDocument();
    expect(screen.getByText('Payment: Cash paid')).toBeInTheDocument();
    expect(screen.getByText('Collected')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
  });

  it('shows the payment card in Khmer without English fallbacks', async () => {
    const state: Backend = {
      calls: [],
      routes: { '/orders/TC-ABCD2345': () => ({ status: 200, body: ready({ pickupCode: '482913' }) }) },
    };
    await open(ORDER_URL, state, 'km');
    expect(await screen.findByText('បង្ហាញលេខកូដនេះដល់អ្នកលក់ នៅពេលអ្នកមកយក។')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/order016c|Pickup code|Pay cash|Show this code/);
  });
});

describe('optional Telegram order updates (RD-T01)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete (window as { Telegram?: unknown }).Telegram;
  });

  const justSent = { pathname: ORDER_URL, state: { justSent: true } };
  const pending = () =>
    order({
      status: 'PENDING_CONFIRMATION',
      payment: undefined,
      fulfillmentProgress: undefined,
      mayReportPayment: false,
    });
  const withTelegram = (answer: boolean | null) => {
    const requestWriteAccess = vi.fn((cb?: (allowed: boolean) => void) => {
      if (answer !== null) cb?.(answer);
    });
    (window as { Telegram?: unknown }).Telegram = {
      WebApp: { requestWriteAccess, isVersionAtLeast: (v: string) => Number(v) <= 8 },
    };
    return requestWriteAccess;
  };
  const permissionRoute =
    (status: string, mayPrompt: boolean) =>
    (_n: number, method: string): Reply =>
      method === 'GET'
        ? { status: 200, body: { status, mayPrompt } }
        : { status: 200, body: { status: 'ALLOWED', mayPrompt: false } };

  it('offers the prompt after the first order request and records "allowed"', async () => {
    const request = withTelegram(true);
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({ status: 200, body: pending() }),
        '/notification-permission': permissionRoute('NOT_ASKED', true),
      },
    };
    await open(justSent, state);
    const prompt = await screen.findByTestId('updates-prompt');
    expect(within(prompt).getByText(/Order updates only — no advertising/)).toBeInTheDocument();
    await userEvent.click(within(prompt).getByRole('button', { name: 'Allow' }));
    expect(request).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('You will get order updates in Telegram.')).toBeInTheDocument();
    expect(permissionUpdates(state).map((c) => c.body)).toEqual([{ decision: 'ALLOWED' }]);
    // The order request itself is unaffected.
    expect(screen.getByText('Order requested')).toBeInTheDocument();
  });

  it('records DECLINED when the customer cancels Telegram’s prompt', async () => {
    withTelegram(false);
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({ status: 200, body: pending() }),
        '/notification-permission': permissionRoute('NOT_ASKED', true),
      },
    };
    await open(justSent, state);
    await userEvent.click(await screen.findByRole('button', { name: 'Allow' }));
    expect(await screen.findByText(/No problem\. You can always check your orders/)).toBeInTheDocument();
    expect(permissionUpdates(state).map((c) => c.body)).toEqual([{ decision: 'DECLINED' }]);
  });

  it('records DECLINED for "Not now" without opening Telegram’s prompt', async () => {
    const request = withTelegram(true);
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({ status: 200, body: pending() }),
        '/notification-permission': permissionRoute('NOT_ASKED', true),
      },
    };
    await open(justSent, state);
    await userEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    await waitFor(() => expect(permissionUpdates(state)).toHaveLength(1));
    expect(permissionUpdates(state)[0]?.body).toEqual({ decision: 'DECLINED' });
    expect(request).not.toHaveBeenCalled();
  });

  it('does not prompt when Telegram has no write-access prompt', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({ status: 200, body: pending() }),
        '/notification-permission': permissionRoute('NOT_ASKED', true),
      },
    };
    await open(justSent, state);
    expect(await screen.findByText('Order requested')).toBeInTheDocument();
    expect(screen.queryByTestId('updates-prompt')).not.toBeInTheDocument();
    expect(state.calls.some((c) => c.path.endsWith('/notification-permission'))).toBe(false);
  });

  it('does not prompt again after a refusal', async () => {
    withTelegram(true);
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({ status: 200, body: pending() }),
        '/notification-permission': permissionRoute('DECLINED', false),
      },
    };
    await open(justSent, state);
    expect(await screen.findByText('Order requested')).toBeInTheDocument();
    await waitFor(() =>
      expect(state.calls.some((c) => c.path.endsWith('/notification-permission'))).toBe(true),
    );
    expect(screen.queryByTestId('updates-prompt')).not.toBeInTheDocument();
  });

  const list = (_n: number, method: string): Reply | undefined =>
    method === 'GET'
      ? {
          status: 200,
          body: {
            items: [
              {
                reference: 'TC-ABCD2345',
                status: 'CONFIRMED',
                merchandiseTotal: usd('29.00'),
                deliveryFeeStatus: 'QUOTED',
                total: usd('30.50'),
                fulfillmentMethod: 'DELIVERY_BY_STORE',
                itemCount: 2,
                createdAt: '2026-12-24T09:00:00Z',
                confirmationDeadline: '2026-12-25T09:00:00Z',
              },
            ],
            nextCursor: null,
          },
        }
      : undefined;

  it('turns updates off and on again from My orders', async () => {
    const request = withTelegram(true);
    let status = 'ALLOWED';
    const state: Backend = {
      calls: [],
      routes: {
        '/orders': list,
        '/notification-permission': (_n, method) => {
          if (method === 'PUT') {
            const last = state.calls[state.calls.length - 1]?.body as { decision: string };
            status = last.decision;
          }
          return { status: 200, body: { status, mayPrompt: false } };
        },
      },
    };
    await open('/s/demo-store/orders', state);
    const toggle = await screen.findByRole('switch', { name: 'Order updates in Telegram' });
    expect(toggle).toBeChecked();
    expect(screen.getByText(/Messages about your orders only — no advertising/)).toBeInTheDocument();
    await userEvent.click(toggle);
    await waitFor(() => expect(toggle).not.toBeChecked());
    expect(request).not.toHaveBeenCalled();
    await userEvent.click(toggle);
    await waitFor(() => expect(toggle).toBeChecked());
    expect(request).toHaveBeenCalledTimes(1);
    expect(permissionUpdates(state).map((c) => c.body)).toEqual([
      { decision: 'TURNED_OFF' },
      { decision: 'ALLOWED' },
    ]);
  });

  it('explains BLOCKED and an unavailable prompt in My orders', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders': list,
        '/notification-permission': () => ({ status: 200, body: { status: 'BLOCKED', mayPrompt: false } }),
      },
    };
    await open('/s/demo-store/orders', state);
    expect(
      await screen.findByText('Telegram can’t reach you — unblock the bot to get updates.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Order updates in Telegram' })).toBeDisabled();
    expect(screen.getByText(/Open the store in an up-to-date Telegram app/)).toBeInTheDocument();
  });
});

describe('progress helpers', () => {
  it('computes the time left without moving the deadline', () => {
    const now = Date.parse('2026-12-24T10:00:00Z');
    expect(timeLeft('2026-12-24T12:05:00Z', now)).toEqual({ hours: 2, minutes: 5 });
    expect(timeLeft('2026-12-24T10:00:30Z', now)).toEqual({ hours: 0, minutes: 1 });
    expect(timeLeft('2026-12-24T09:59:00Z', now)).toBeNull();
  });

  it('uses Telegram’s write-access prompt only from Bot API 6.9', () => {
    const requestWriteAccess = vi.fn();
    expect(writeAccess(null, {})).toBeNull();
    expect(
      writeAccess(null, { Telegram: { WebApp: { requestWriteAccess, isVersionAtLeast: () => false } } }),
    ).toBeNull();
    const request = writeAccess(null, {
      Telegram: { WebApp: { requestWriteAccess, isVersionAtLeast: () => true } },
    });
    expect(request).not.toBeNull();
    const cb = vi.fn();
    request?.(cb);
    expect(requestWriteAccess).toHaveBeenCalledWith(cb);
  });
});
