import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from '../App';
import { CustomerContext, type CustomerContextValue } from '../customer/useCustomer';
import { resources } from '../locales';

/** PROMPT-017 customer cancellation requests, returns, refunds and payment exceptions. Synthetic data only. */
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
  payment: { status: 'VERIFIED', method: 'KHQR', amountDue: usd('30.50') },
  fulfillmentProgress: { status: 'PREPARING' },
  mayReportPayment: false,
  history: [],
  ...over,
});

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
const line2 = {
  lineId: 'l2',
  productName: { en: 'Synthetic Mug', km: 'ពែងសាកល្បង' },
  quantity: 1,
  unitPrice: usd('5.00'),
  lineTotal: usd('5.00'),
};
const posts = (state: Backend, suffix: string) =>
  state.calls.filter((c) => c.method === 'POST' && c.path.endsWith(suffix));
const completed = (over: Record<string, unknown> = {}) =>
  order({
    status: 'COMPLETED',
    lines: [line, line2],
    completedAt: '2026-12-25T16:30:00Z',
    fulfillmentProgress: { status: 'DELIVERED', deliveredAt: '2026-12-25T16:30:00Z' },
    returnEligibility: {
      eligible: true,
      eligibleUntil: '2027-01-01T16:59:59Z',
      kinds: ['RETURN', 'EXCHANGE'],
      reasonCodes: ['DEFECTIVE', 'WRONG_ITEM', 'NOT_AS_DESCRIBED', 'MISSING_PARTS'],
      lines: [
        { lineId: 'l1', returnableQuantity: 2 },
        { lineId: 'l2', returnableQuantity: 0 },
      ],
    },
    ...over,
  });
const refund = (over: Record<string, unknown> = {}) => ({
  refundId: '00000000-0000-4000-8000-0000000000r1',
  orderId: '00000000-0000-4000-8000-0000000000e1',
  orderReference: 'TC-ABCD2345',
  reason: 'CANCELLATION',
  status: 'COMPLETED',
  amount: usd('30.50'),
  method: 'BANK_TRANSFER',
  refundedOn: '2026-12-26',
  reference: 'SYN-RF-9',
  createdAt: '2026-12-25T10:00:00Z',
  acknowledgeDueAt: '2026-12-26T10:00:00Z',
  overdue: false,
  disputeOpen: false,
  sellerReported: true,
  allowedActions: ['ACKNOWLEDGE_RECEIPT', 'DISPUTE'],
  ...over,
});

describe('customer after-sales (PROMPT-017)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('asks the seller to cancel a confirmed order with a reason, a note for Other, and one Idempotency-Key', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/cancellation-requests': () => ({
          status: 201,
          body: order({
            mayRequestCancellation: false,
            cancellationRequest: {
              requestId: 'q1',
              orderId: 'o1',
              status: 'SUBMITTED',
              reasonCode: 'OTHER',
              note: 'Moving house',
              createdAt: '2026-12-25T02:00:00Z',
            },
          }),
        }),
        '/orders/TC-ABCD2345': () => ({ status: 200, body: order({ mayRequestCancellation: true }) }),
      },
    };
    await open(ORDER_URL, state);
    const card = await screen.findByTestId('customer-cancellation');
    // The pending-order direct cancel is not offered for a confirmed order.
    expect(screen.queryByRole('button', { name: 'Cancel request' })).not.toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'Ask to cancel' }));
    await userEvent.click(within(card).getByRole('button', { name: 'Send request' }));
    expect(within(card).getByText('Choose a reason.')).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('radio', { name: 'Other reason' }));
    await userEvent.click(within(card).getByRole('button', { name: 'Send request' }));
    expect(within(card).getByText('Write a short note (up to 500 characters).')).toBeInTheDocument();
    expect(posts(state, '/cancellation-requests')).toHaveLength(0);
    await userEvent.type(within(card).getByLabelText(/^Note for the seller/), 'Moving house');
    await userEvent.click(within(card).getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText('Cancellation request sent to the seller.')).toBeInTheDocument();
    const [sent] = posts(state, '/cancellation-requests');
    expect(sent?.path).toBe('/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/cancellation-requests');
    expect(sent?.body).toEqual({ reasonCode: 'OTHER', note: 'Moving house' });
    expect(sent?.key).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.getByText('Waiting for the seller')).toBeInTheDocument();
  });

  it('shows a declined cancellation with the seller’s reason and reloads on CANCELLATION_NOT_ALLOWED_AFTER_HANDOVER', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/cancellation-requests': () => ({
          status: 409,
          body: { status: 409, code: 'CANCELLATION_NOT_ALLOWED_AFTER_HANDOVER', title: 'x' },
        }),
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: order({
            mayRequestCancellation: true,
            cancellationRequest: {
              requestId: 'q0',
              orderId: 'o1',
              status: 'DECLINED',
              reasonCode: 'CHANGED_MIND',
              decisionNote: 'Already packed',
              createdAt: '2026-12-25T01:00:00Z',
            },
          }),
        }),
      },
    };
    await open(ORDER_URL, state);
    const card = await screen.findByTestId('customer-cancellation');
    expect(within(card).getByText('Declined')).toBeInTheDocument();
    expect(within(card).getByText('Seller’s reason: Already packed')).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'Ask to cancel' }));
    await userEvent.click(within(card).getByRole('radio', { name: 'I changed my mind' }));
    await userEvent.click(within(card).getByRole('button', { name: 'Send request' }));
    expect(
      await screen.findByText(/already handed over, so it can no longer be cancelled/),
    ).toBeInTheDocument();
  });

  it('offers a return within the server window with only the listed kinds, reasons and returnable quantities', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/return-requests': () => ({
          status: 201,
          body: completed({
            returnEligibility: { eligible: false, notEligibleReason: 'OPEN_REQUEST' },
            returnRequests: [
              {
                returnId: 'r1',
                orderId: 'o1',
                orderReference: 'TC-ABCD2345',
                kind: 'EXCHANGE',
                status: 'REQUESTED',
                reasonCode: 'DEFECTIVE',
                basis: 'STANDARD_RULES',
                eligibleUntil: '2027-01-01T16:59:59Z',
                items: [{ lineId: 'l1', quantity: 2 }],
                createdAt: '2026-12-26T02:00:00Z',
              },
            ],
          }),
        }),
        '/orders/TC-ABCD2345': () => ({ status: 200, body: completed() }),
      },
    };
    await open(ORDER_URL, state);
    const card = await screen.findByTestId('customer-returns');
    expect(
      within(card).getByText('Return or exchange until 01 Jan 2027, 23:59 (Cambodia time)'),
    ).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'Ask for a return or exchange' }));
    const form = screen.getByTestId('return-form');
    expect(within(form).queryByRole('radio', { name: 'I changed my mind' })).not.toBeInTheDocument();
    expect(within(form).queryByText('Synthetic Mug')).not.toBeInTheDocument();
    await userEvent.click(within(form).getByRole('button', { name: 'Send request' }));
    expect(within(form).getByText('Choose return or exchange.')).toBeInTheDocument();
    expect(within(form).getByText('Choose at least one item.')).toBeInTheDocument();
    await userEvent.click(within(form).getByRole('radio', { name: 'Exchange' }));
    await userEvent.click(within(form).getByRole('radio', { name: 'Defective' }));
    const more = within(form).getByRole('button', { name: 'One more Classic Cotton T-Shirt — M / Black' });
    await userEvent.click(more);
    await userEvent.click(more);
    expect(more).toBeDisabled();
    expect(within(form).getByText(/Photos cannot be sent here yet/)).toBeInTheDocument();
    await userEvent.click(within(form).getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText('Request sent to the seller.')).toBeInTheDocument();
    const [sent] = posts(state, '/return-requests');
    expect(sent?.body).toEqual({
      kind: 'EXCHANGE',
      reasonCode: 'DEFECTIVE',
      items: [{ lineId: 'l1', quantity: 2 }],
    });
    expect(sent?.key).toMatch(/^[0-9a-f-]{36}$/);
    const after = screen.getByTestId('customer-returns');
    expect(within(after).getByText('You already have an open request for this order.')).toBeInTheDocument();
    expect(within(after).getByText('Waiting for the seller')).toBeInTheDocument();
  });

  it('explains why a return is not possible and shows resolved return results with the refund link', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: completed({
            returnEligibility: { eligible: false, notEligibleReason: 'WINDOW_ENDED' },
            returnRequests: [
              {
                returnId: 'r1',
                orderId: 'o1',
                orderReference: 'TC-ABCD2345',
                kind: 'RETURN',
                status: 'RESOLVED',
                reasonCode: 'WRONG_ITEM',
                basis: 'STANDARD_RULES',
                eligibleUntil: '2027-01-01T16:59:59Z',
                items: [
                  {
                    lineId: 'l1',
                    quantity: 2,
                    receivedQuantity: 2,
                    sellableQuantity: 1,
                    notSellableQuantity: 1,
                  },
                ],
                createdAt: '2026-12-26T02:00:00Z',
                resolution: 'REFUND',
                refundId: '00000000-0000-4000-8000-0000000000r1',
              },
            ],
            refunds: [
              refund({
                reason: 'RETURN',
                status: 'REQUIRED',
                allowedActions: [],
                method: undefined,
                refundedOn: undefined,
                reference: undefined,
                sellerReported: undefined,
              }),
            ],
          }),
        }),
      },
    };
    await open(ORDER_URL, state);
    const card = await screen.findByTestId('customer-returns');
    expect(within(card).getByText('The return period for this order has ended.')).toBeInTheDocument();
    expect(
      within(card).queryByRole('button', { name: 'Ask for a return or exchange' }),
    ).not.toBeInTheDocument();
    expect(
      within(card).getByText(/2 received by the seller · 1 resellable, 1 not resellable/),
    ).toBeInTheDocument();
    expect(within(card).getByText('Resolved: the seller owes you a refund.')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'See your refund' })).toHaveAttribute(
      'href',
      '#refund-00000000-0000-4000-8000-0000000000r1',
    );
    const refunds = screen.getByTestId('customer-refunds');
    expect(within(refunds).getByText('Refund owed')).toBeInTheDocument();
    expect(within(refunds).queryByRole('button', { name: 'I received the refund' })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Seller says refunded/);
  });

  it('acknowledges a refund the seller recorded, worded as the seller’s record, not a bank confirmation', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/acknowledgement': () => ({
          status: 200,
          body: order({
            status: 'CANCELLED',
            endReason: 'CANCELLATION_APPROVED',
            refunds: [refund({ status: 'CLOSED', allowedActions: [] })],
          }),
        }),
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: order({ status: 'CANCELLED', endReason: 'CANCELLATION_APPROVED', refunds: [refund()] }),
        }),
      },
    };
    await open(ORDER_URL, state);
    const card = await screen.findByTestId('customer-refunds');
    expect(within(card).getByText('Seller says refunded')).toBeInTheDocument();
    expect(within(card).getByText(/Recorded by the seller, not a bank confirmation/)).toBeInTheDocument();
    expect(within(card).getByText('SYN-RF-9')).toBeInTheDocument();
    expect(
      screen.getByText('The seller accepted your cancellation request, so this order ended.'),
    ).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'I received the refund' }));
    expect(await screen.findByText('Thank you. The refund is closed.')).toBeInTheDocument();
    const [sent] = posts(state, '/acknowledgement');
    expect(sent?.path).toBe(
      '/api/v1/customer/stores/demo-store/orders/TC-ABCD2345/refunds/00000000-0000-4000-8000-0000000000r1/acknowledgement',
    );
    expect(sent?.key).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('disputes a refund with a reason and keeps the key for a retry after no answer', async () => {
    let first = true;
    const state: Backend = {
      calls: [],
      routes: {
        '/disputes': () => {
          if (first) {
            first = false;
            return 'network';
          }
          return {
            status: 200,
            body: order({
              refunds: [refund({ status: 'DISPUTED', disputeReason: 'NOT_RECEIVED', allowedActions: [] })],
            }),
          };
        },
        '/orders/TC-ABCD2345': () => ({ status: 200, body: order({ refunds: [refund()] }) }),
      },
    };
    await open(ORDER_URL, state);
    const card = await screen.findByTestId('customer-refunds');
    await userEvent.click(within(card).getByRole('button', { name: 'I have a problem with this refund' }));
    await userEvent.click(within(card).getByRole('radio', { name: 'I did not receive it' }));
    await userEvent.click(within(card).getByRole('button', { name: 'Send' }));
    expect(await within(card).findByText(/No connection/)).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'Send' }));
    expect(
      await screen.findByText('Your problem was sent. The seller will look into it.'),
    ).toBeInTheDocument();
    const sent = posts(state, '/disputes');
    expect(sent).toHaveLength(2);
    expect(sent[0]?.body).toEqual({ reasonCode: 'NOT_RECEIVED' });
    expect(sent[1]?.key).toBe(sent[0]?.key);
    expect(screen.getByText('Problem reported')).toBeInTheDocument();
  });

  it('explains released items after the maximum hold without claiming a payment or refund', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: order({
            payment: { status: 'PENDING_VERIFICATION', method: 'KHQR', amountDue: usd('30.50') },
            stockReleasedAt: '2026-12-27T03:00:00Z',
          }),
        }),
      },
    };
    await open(ORDER_URL, state);
    expect(await screen.findByText('Items released on 27 Dec 2026, 10:00')).toBeInTheDocument();
    expect(screen.getByText(/not confirmed within 48 hours/)).toBeInTheDocument();
    expect(screen.queryByTestId('customer-refunds')).not.toBeInTheDocument();
  });

  it('renders the return section in Khmer', async () => {
    const state: Backend = {
      calls: [],
      routes: { '/orders/TC-ABCD2345': () => ({ status: 200, body: completed() }) },
    };
    await open(ORDER_URL, state, 'km');
    const card = await screen.findByTestId('customer-returns');
    expect(within(card).getByRole('heading', { name: 'ការប្រគល់វិញ ការប្តូរ និងការទាមទារ' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'ស្នើសុំប្រគល់វិញ ឬប្តូរ' })).toBeInTheDocument();
  });
});
