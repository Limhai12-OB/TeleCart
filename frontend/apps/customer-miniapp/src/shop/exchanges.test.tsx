import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from '../App';
import { CustomerContext, type CustomerContextValue } from '../customer/useCustomer';
import { resources } from '../locales';
import {
  acceptanceBody,
  checkFaultClaim,
  claimLines,
  faultClaimReasons,
  needsPaymentMethod,
} from './exchangeLogic';

/** PROMPT-017.1 customer exchange proposals, faulty-product claims, replacement orders and refund breakdowns. Synthetic data only. */
const outside = {
  insideTelegram: false,
  platform: null,
  version: null,
  colorScheme: null,
  languageCode: null,
  startParam: null,
} as const;
const usd = (amount: string) => ({ amount, currency: 'USD' as const });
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
  calls: { method: string; path: string; body?: unknown; key: string | null; type: string | null }[];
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
      type: new Headers(init?.headers).get('Content-Type'),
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

const RETURN_ID = '00000000-0000-4000-8000-0000000000f1';
const PROPOSAL_ID = '00000000-0000-4000-8000-0000000000f2';
const proposal = (over: Record<string, unknown> = {}) => ({
  proposalId: PROPOSAL_ID,
  number: 1,
  status: 'OPEN',
  items: [
    {
      skuId: '00000000-0000-4000-8000-0000000000c2',
      productName: { en: 'Classic Cotton T-Shirt', km: 'អាវយឺត' },
      variantLabel: { en: 'L / Black' },
      quantity: 1,
      unitPrice: usd('15.40'),
      lineTotal: usd('15.40'),
    },
  ],
  creditValue: usd('14.50'),
  replacementValue: usd('15.40'),
  deliveryFee: usd('0.00'),
  additionalPayment: usd('0.90'),
  refundDifference: usd('0.00'),
  fulfillmentMethod: 'DELIVERY_BY_STORE',
  paymentMethods: ['KHQR', 'BANK_TRANSFER'],
  issuedAt: '2026-12-26T03:00:00Z',
  expiresAt: '2026-12-26T05:00:00Z',
  allowedActions: ['ACCEPT', 'DECLINE'],
  ...over,
});
const exchange = (over: Record<string, unknown> = {}) => ({
  returnId: RETURN_ID,
  orderId: '00000000-0000-4000-8000-0000000000e1',
  orderReference: 'TC-ABCD2345',
  kind: 'EXCHANGE',
  status: 'INSPECTED',
  reasonCode: 'WRONG_ITEM',
  basis: 'STANDARD_RULES',
  eligibleUntil: '2027-01-01T16:59:59Z',
  items: [{ lineId: 'l1', quantity: 1, receivedQuantity: 1, sellableQuantity: 1, notSellableQuantity: 0 }],
  createdAt: '2026-12-26T01:00:00Z',
  proposals: [proposal()],
  ...over,
});
const withExchange = (over: Record<string, unknown> = {}) =>
  completed({
    returnEligibility: { eligible: false, notEligibleReason: 'OPEN_REQUEST' },
    returnRequests: [exchange(over)],
  });

describe('exchange and claim rules (PROMPT-017.1 logic)', () => {
  it('asks for a payment method only when something is left to pay', () => {
    expect(needsPaymentMethod({ additionalPayment: usd('0.00') })).toBe(false);
    expect(needsPaymentMethod({ additionalPayment: usd('0.90') })).toBe(true);
    const free = { additionalPayment: usd('0'), paymentMethods: [] };
    expect(acceptanceBody(free, null)).toEqual({ body: {} });
    const paid = { additionalPayment: usd('0.90'), paymentMethods: ['KHQR' as const] };
    expect(acceptanceBody(paid, null)).toEqual({ problem: 'CHOOSE_METHOD' });
    expect(acceptanceBody(paid, 'BANK_TRANSFER')).toEqual({ problem: 'CHOOSE_METHOD' });
    expect(acceptanceBody(paid, 'KHQR')).toEqual({ body: { paymentMethod: 'KHQR' } });
  });

  it('offers a faulty-product claim only when available, with a required description', () => {
    expect(faultClaimReasons({ returnEligibility: { eligible: false } })).toEqual([]);
    expect(
      faultClaimReasons({
        returnEligibility: { eligible: false, faultClaim: { available: false, reasonCodes: ['DEFECTIVE'] } },
      }),
    ).toEqual([]);
    expect(
      faultClaimReasons({
        returnEligibility: { eligible: false, faultClaim: { available: true, reasonCodes: ['DEFECTIVE'] } },
      }),
    ).toEqual(['DEFECTIVE']);
    expect(claimLines({ lines: [{ ...line }], returnEligibility: { eligible: false } })).toEqual([
      { lineId: 'l1', max: 2 },
    ]);
    const empty = checkFaultClaim({ reason: null, note: '  ', quantities: {} });
    expect(empty.errors).toEqual({ reason: 'REQUIRED', note: 'REQUIRED', items: 'REQUIRED' });
    expect(
      checkFaultClaim({ reason: 'DEFECTIVE', note: 'x'.repeat(501), quantities: { l1: 1 } }).errors,
    ).toEqual({
      note: 'TOO_LONG',
    });
    expect(
      checkFaultClaim({ reason: 'DEFECTIVE', note: ' Broken zip ', quantities: { l1: 1, l2: 0 } }).body,
    ).toEqual({
      kind: 'FAULT_CLAIM',
      reasonCode: 'DEFECTIVE',
      note: 'Broken zip',
      items: [{ lineId: 'l1', quantity: 1 }],
    });
  });
});

describe('customer exchanges and claims (PROMPT-017.1 screens)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows the proposal money and expiry, and accepts it with a payment method', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/acceptance': () => ({
          status: 200,
          body: withExchange({
            proposals: [
              proposal({ status: 'ACCEPTED', allowedActions: [], decidedAt: '2026-12-26T03:30:00Z' }),
            ],
            replacementOrder: {
              orderId: '00000000-0000-4000-8000-0000000000e2',
              orderReference: 'TC-REPL2345',
              status: 'CONFIRMED',
              paymentStatus: 'AWAITING_PAYMENT',
              returnId: RETURN_ID,
            },
          }),
        }),
        '/orders/TC-ABCD2345': () => ({ status: 200, body: withExchange() }),
      },
    };
    await open(ORDER_URL, state);
    const card = await screen.findByTestId('customer-exchange-proposal');
    expect(within(card).getByText('Waiting for your answer')).toBeInTheDocument();
    expect(within(card).getByText('Answer by 26 Dec 2026, 12:00 (Cambodia time)')).toBeInTheDocument();
    const money = within(card).getByTestId('customer-proposal-money');
    expect(within(money).getByText('− $14.50')).toBeInTheDocument();
    expect(within(money).getByText('Free')).toBeInTheDocument();
    expect(within(money).getByText('$0.90')).toBeInTheDocument();
    expect(within(card).getByText(/not paid out in cash/)).toBeInTheDocument();
    await userEvent.click(within(card).getByTestId('accept-exchange'));
    expect(within(card).getByText('Choose how you will pay.')).toBeInTheDocument();
    expect(posts(state, '/acceptance')).toHaveLength(0);
    await userEvent.click(within(card).getByRole('radio', { name: 'KHQR' }));
    await userEvent.click(within(card).getByTestId('accept-exchange'));
    expect(
      await screen.findByText('Proposal accepted. Your replacement order was created.'),
    ).toBeInTheDocument();
    const [sent] = posts(state, `/return-requests/${RETURN_ID}/proposals/${PROPOSAL_ID}/acceptance`);
    expect(sent?.body).toEqual({ paymentMethod: 'KHQR' });
    expect(sent?.type).toBe('application/json');
    expect(sent?.key).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.getByTestId('customer-replacement-link')).toHaveAttribute(
      'href',
      '/s/demo-store/orders/TC-REPL2345',
    );
  });

  it('sends an empty JSON body when nothing is left to pay and explains REPLACEMENT_UNAVAILABLE', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/acceptance': () => ({ status: 409, body: { status: 409, code: 'REPLACEMENT_UNAVAILABLE' } }),
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: withExchange({
            proposals: [
              proposal({
                additionalPayment: usd('0.00'),
                refundDifference: usd('1.10'),
                replacementValue: usd('13.40'),
                paymentMethods: undefined,
              }),
            ],
          }),
        }),
      },
    };
    await open(ORDER_URL, state);
    const card = await screen.findByTestId('customer-exchange-proposal');
    expect(within(card).getByText('Nothing to pay')).toBeInTheDocument();
    expect(within(card).getByText('$1.10')).toBeInTheDocument();
    expect(within(card).queryByRole('radio')).not.toBeInTheDocument();
    await userEvent.click(within(card).getByTestId('accept-exchange'));
    expect(await within(card).findByText(/no longer in stock, so nothing was reserved/)).toBeInTheDocument();
    const [sent] = posts(state, '/acceptance');
    expect(sent?.body).toEqual({});
    expect(sent?.type).toBe('application/json');
  });

  it('declines a proposal with a JSON body and reloads on PROPOSAL_EXPIRED', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/decline': () => ({ status: 409, body: { status: 409, code: 'PROPOSAL_EXPIRED' } }),
        '/orders/TC-ABCD2345': () => ({ status: 200, body: withExchange() }),
      },
    };
    await open(ORDER_URL, state);
    const card = await screen.findByTestId('customer-exchange-proposal');
    await userEvent.click(within(card).getByRole('button', { name: 'Decline' }));
    await userEvent.click(within(card).getByTestId('decline-exchange'));
    expect(await screen.findByText(/This proposal expired before your answer/)).toBeInTheDocument();
    const [sent] = posts(state, '/decline');
    expect(sent?.body).toEqual({});
    expect(sent?.type).toBe('application/json');
    expect(
      state.calls.filter((c) => c.method === 'GET' && c.path.endsWith('/orders/TC-ABCD2345')).length,
    ).toBe(2);
  });

  it('submits a text-only faulty-product claim after the return period', async () => {
    const claimed = completed({
      returnEligibility: { eligible: false, notEligibleReason: 'OPEN_REQUEST' },
      returnRequests: [
        {
          ...exchange(),
          kind: 'FAULT_CLAIM',
          status: 'REQUESTED',
          reasonCode: 'DEFECTIVE',
          eligibleUntil: undefined,
          note: 'Seam split after one wash',
          proposals: [],
          items: [{ lineId: 'l1', quantity: 1 }],
        },
      ],
    });
    const state: Backend = {
      calls: [],
      routes: {
        '/return-requests': (_n, method) => (method === 'POST' ? { status: 201, body: claimed } : undefined),
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: completed({
            returnEligibility: {
              eligible: false,
              notEligibleReason: 'WINDOW_ENDED',
              faultClaim: { available: true, reasonCodes: ['DEFECTIVE', 'MISSING_PARTS'] },
            },
          }),
        }),
      },
    };
    await open(ORDER_URL, state);
    const entry = await screen.findByTestId('fault-claim-entry');
    expect(screen.queryByTestId('request-return')).not.toBeInTheDocument();
    await userEvent.click(within(entry).getByTestId('request-fault-claim'));
    const form = screen.getByTestId('fault-claim-form');
    expect(form.querySelector('input[type="file"]')).toBeNull();
    expect(within(form).queryByRole('radio', { name: 'I changed my mind' })).not.toBeInTheDocument();
    await userEvent.click(within(form).getByTestId('send-fault-claim'));
    expect(within(form).getByText('Choose a reason.')).toBeInTheDocument();
    expect(within(form).getByText(/Describe the fault in a few words/)).toBeInTheDocument();
    expect(within(form).getByText('Choose at least one item.')).toBeInTheDocument();
    await userEvent.click(within(form).getByRole('radio', { name: 'Defective' }));
    await userEvent.click(
      within(form).getByRole('button', { name: 'One more Classic Cotton T-Shirt — M / Black' }),
    );
    await userEvent.type(within(form).getByLabelText(/^Describe the fault/), 'Seam split after one wash');
    await userEvent.click(within(form).getByTestId('send-fault-claim'));
    expect(await screen.findByText('Claim sent to the seller.')).toBeInTheDocument();
    const [sent] = posts(state, '/return-requests');
    expect(sent?.body).toEqual({
      kind: 'FAULT_CLAIM',
      reasonCode: 'DEFECTIVE',
      note: 'Seam split after one wash',
      items: [{ lineId: 'l1', quantity: 1 }],
    });
    const item = screen.getByTestId('customer-return');
    expect(within(item).getByText('Faulty-product claim')).toBeInTheDocument();
    expect(within(item).getByText(/reported after the return period/)).toBeInTheDocument();
    expect(within(item).getByText('The seller will review your claim.')).toBeInTheDocument();
  });

  it('hides the claim entry when the server does not offer it', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: completed({
            returnEligibility: {
              eligible: false,
              notEligibleReason: 'WINDOW_ENDED',
              faultClaim: { available: false },
            },
          }),
        }),
      },
    };
    await open(ORDER_URL, state);
    await screen.findByTestId('customer-returns');
    expect(screen.queryByTestId('fault-claim-entry')).not.toBeInTheDocument();
  });

  it('labels a replacement order, links its original, shows the credit as credit and nothing to pay', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-REPL2345': () => ({
          status: 200,
          body: order({
            reference: 'TC-REPL2345',
            orderKind: 'REPLACEMENT',
            originOrderReference: 'TC-ABCD2345',
            merchandiseTotal: usd('14.50'),
            exchangeCredit: usd('14.50'),
            deliveryFee: usd('0.00'),
            total: usd('0.00'),
            paymentMethod: 'CASH_ON_DELIVERY',
            payment: { status: 'NOT_REQUIRED', method: 'CASH_ON_DELIVERY', amountDue: usd('0.00') },
            returnEligibility: { eligible: false, notEligibleReason: 'REPLACEMENT_ORDER' },
          }),
        }),
      },
    };
    await open('/s/demo-store/orders/TC-REPL2345', state);
    const label = await screen.findByTestId('customer-replacement-label');
    expect(within(label).getByRole('link', { name: 'Replacement for TC-ABCD2345' })).toHaveAttribute(
      'href',
      '/s/demo-store/orders/TC-ABCD2345',
    );
    expect(screen.getByTestId('customer-exchange-credit')).toHaveTextContent(
      'Exchange credit (not cash)− $14.50',
    );
    expect(screen.getByTestId('customer-payment-not-required')).toBeInTheDocument();
    expect(screen.getAllByText('Nothing to pay').length).toBeGreaterThan(0);
    expect(screen.getByText(/This is a replacement order/)).toBeInTheDocument();
  });

  it('shows the refund breakdown, the exchange reason labels and the excess cash still owed', async () => {
    const state: Backend = {
      calls: [],
      routes: {
        '/orders/TC-ABCD2345': () => ({
          status: 200,
          body: completed({
            paymentMethod: 'CASH_ON_DELIVERY',
            payment: {
              status: 'CASH_COLLECTED',
              method: 'CASH_ON_DELIVERY',
              amountDue: usd('30.50'),
              cashReceived: usd('32.00'),
              cashExcessOwed: usd('1.50'),
            },
            refunds: [
              refund({
                reason: 'RETURN',
                status: 'REQUIRED',
                amount: usd('15.25'),
                merchandiseAmount: usd('14.50'),
                deliveryFeeAmount: usd('0.75'),
                allowedActions: [],
              }),
              refund({
                refundId: '00000000-0000-4000-8000-0000000000r2',
                reason: 'EXCHANGE_DIFFERENCE',
                status: 'REQUIRED',
                amount: usd('1.10'),
                merchandiseAmount: usd('1.10'),
                deliveryFeeAmount: usd('0.00'),
                allowedActions: [],
              }),
            ],
          }),
        }),
      },
    };
    await open(ORDER_URL, state);
    const refunds = await screen.findAllByTestId('customer-refund');
    expect(within(refunds[0] as HTMLElement).getByTestId('customer-refund-breakdown')).toHaveTextContent(
      'Products$14.50Delivery fee$0.75',
    );
    expect(
      within(refunds[1] as HTMLElement).getByText(/worth less than the items you sent back/),
    ).toBeInTheDocument();
    expect(within(refunds[1] as HTMLElement).queryByText('Delivery fee')).not.toBeInTheDocument();
    expect(screen.getByTestId('customer-cash-excess-owed')).toHaveTextContent(
      'The seller still owes you $1.50 of extra cash you paid.',
    );
    expect(screen.queryByText('The seller recorded your cash payment.')).not.toBeInTheDocument();
  });
});
