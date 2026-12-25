import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from './App';
import { setAccessToken } from './api';
import { resources } from './locales';
import { SellerSessionProvider } from './session';
import { cambodiaToday, parseQuantity } from './orders/aftersalesLogic';

// PROMPT-017: seller cancellation requests, returns, refunds, cash differences and payment exceptions.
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
type Reply = [number, unknown?] | 'network' | Promise<[number, unknown?]>;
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

function server(handler: Handler) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const path = String(input).replace(/^.*\/api\/v1/, '');
      const method = init.method ?? 'GET';
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ method, path, body, key: new Headers(init.headers).get('Idempotency-Key') });
      const own = await handler(method, path, body);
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
        <SellerSessionProvider initData={`query_id=aftersales-${++launch}&hash=00`}>
          <App telegram={environment} />
        </SellerSessionProvider>
      </MemoryRouter>
    </I18nextProvider>,
  );
}

const REQUEST = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f5a01';
const RETURN = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f5b01';
const REFUND = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f5c01';

const order = (over: Record<string, unknown> = {}) => ({
  orderId: ORDER,
  reference: 'TC-ABCD2345',
  status: 'CONFIRMED',
  lines: [
    {
      lineId: 'l1',
      productName: { en: 'Synthetic Tea', km: 'តែសាកល្បង' },
      quantity: 2,
      unitPrice: usd('2.55'),
      lineTotal: usd('5.10'),
    },
    {
      lineId: 'l2',
      productName: { en: 'Synthetic Cup', km: 'ពែងសាកល្បង' },
      quantity: 1,
      unitPrice: usd('3.00'),
      lineTotal: usd('3.00'),
    },
  ],
  merchandiseTotal: usd('8.10'),
  deliveryFeeStatus: 'QUOTED',
  deliveryFee: usd('1.00'),
  total: usd('9.10'),
  fulfillment: { method: 'DELIVERY_BY_STORE', deliveryAddress: 'Street 2004, Synthetic Village' },
  paymentMethod: 'KHQR',
  contactName: 'Sokha Synthetic',
  contactPhone: '+85512345678',
  confirmationDeadline: '2026-12-25T03:00:00Z',
  confirmedAt: '2026-12-24T09:30:00Z',
  createdAt: '2026-12-24T09:00:00Z',
  history: [],
  payment: { status: 'VERIFIED', method: 'KHQR', amountDue: usd('9.10'), verifiedAt: '2026-12-24T10:00:00Z' },
  fulfillmentProgress: { status: 'PREPARING', preparingAt: '2026-12-24T11:00:00Z' },
  allowedActions: [],
  version: 7,
  ...over,
});

const cancellation = (over: Record<string, unknown> = {}) => ({
  requestId: REQUEST,
  orderId: ORDER,
  status: 'SUBMITTED',
  reasonCode: 'FOUND_ELSEWHERE',
  createdAt: '2026-12-24T12:00:00Z',
  ...over,
});

const returnRequest = (over: Record<string, unknown> = {}) => ({
  returnId: RETURN,
  orderId: ORDER,
  orderReference: 'TC-ABCD2345',
  kind: 'RETURN',
  status: 'APPROVED',
  reasonCode: 'DEFECTIVE',
  basis: 'STANDARD_RULES',
  eligibleUntil: '2027-01-01T16:59:59Z',
  items: [
    { lineId: 'l1', quantity: 2 },
    { lineId: 'l2', quantity: 1 },
  ],
  createdAt: '2026-12-26T02:00:00Z',
  allowedActions: ['RECORD_RECEIPT'],
  ...over,
});

const refund = (over: Record<string, unknown> = {}) => ({
  refundId: REFUND,
  orderId: ORDER,
  orderReference: 'TC-ABCD2345',
  reason: 'CANCELLATION',
  status: 'INITIATED',
  amount: usd('9.10'),
  merchandiseAmount: usd('8.10'),
  deliveryFeeAmount: usd('1.00'),
  createdAt: '2026-12-24T12:30:00Z',
  acknowledgeDueAt: '2026-12-25T12:30:00Z',
  initiateDueAt: '2026-12-29T12:30:00Z',
  overdue: false,
  disputeOpen: false,
  allowedActions: ['RECORD_FAILURE', 'RECORD_COMPLETION'],
  ...over,
});

const at = (calls: Call[], path: string) => calls.filter((c) => c.method === 'POST' && c.path === path);

describe('seller after-sales (PROMPT-017)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
    localStorage.clear();
  });

  it('approves a cancellation request after explaining the stock release and the refund owed', async () => {
    const path = `${BASE}/cancellation-requests/${REQUEST}/approval`;
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          order({
            cancellationRequest: cancellation(),
            allowedActions: ['APPROVE_CANCELLATION', 'DECLINE_CANCELLATION'],
          }),
        ];
      if (p === path)
        return [
          200,
          order({
            status: 'CANCELLED',
            endReason: 'CANCELLATION_APPROVED',
            cancellationRequest: cancellation({ status: 'EXECUTED' }),
            payment: { status: 'REFUND_PENDING', method: 'KHQR', amountDue: usd('9.10') },
            refunds: [refund({ status: 'REQUIRED', allowedActions: ['ACKNOWLEDGE', 'INITIATE'] })],
            version: 8,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    const card = await screen.findByTestId('seller-cancellation-request');
    expect(within(card).getByText('Found it elsewhere')).toBeInTheDocument();
    expect(within(card).getByText('Waiting for you')).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'Approve cancellation' }));
    const dialog = screen.getByRole('dialog', { name: 'Approve the cancellation?' });
    expect(within(dialog).getByText(/reserved items go back to stock/)).toBeInTheDocument();
    expect(within(dialog).getByText(/refund of \$9\.10/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Approve and cancel order' }));
    expect(await screen.findByText('Cancellation approved. The order ended.')).toBeInTheDocument();
    const [sent] = at(calls, path);
    expect(sent?.body).toEqual({ expectedVersion: 7 });
    expect(sent?.key).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.getByText('Order cancelled')).toBeInTheDocument();
    const refunds = screen.getByTestId('seller-refunds');
    expect(within(refunds).getByText(/TeleCart does not move money/)).toBeInTheDocument();
    expect(within(refunds).getByRole('button', { name: 'Acknowledge' })).toBeInTheDocument();
    expect(within(refunds).getByRole('button', { name: 'I am sending the refund' })).toBeInTheDocument();
    expect(within(refunds).queryByRole('button', { name: 'Record refund paid' })).not.toBeInTheDocument();
  });

  it('explains PAYMENT_DECISION_REQUIRED in the approval dialog and keeps it open', async () => {
    const path = `${BASE}/cancellation-requests/${REQUEST}/approval`;
    server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          order({
            payment: { status: 'PENDING_VERIFICATION', method: 'KHQR', amountDue: usd('9.10') },
            cancellationRequest: cancellation(),
            allowedActions: ['APPROVE_CANCELLATION', 'DECLINE_CANCELLATION'],
          }),
        ];
      if (p === path) return problem(409, 'PAYMENT_DECISION_REQUIRED');
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Approve cancellation' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/A payment claim is still open/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Approve and cancel order' }));
    expect(await within(dialog).findByText(/Decide the payment first: verify it/)).toBeInTheDocument();
  });

  it('requires a note to decline a cancellation request and shows only listed actions', async () => {
    const path = `${BASE}/cancellation-requests/${REQUEST}/decline`;
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          order({ cancellationRequest: cancellation(), allowedActions: ['DECLINE_CANCELLATION'] }),
        ];
      if (p === path)
        return [
          200,
          order({
            cancellationRequest: cancellation({ status: 'DECLINED', decisionNote: 'Already packed' }),
            version: 8,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await screen.findByTestId('seller-cancellation-request');
    expect(screen.queryByRole('button', { name: 'Approve cancellation' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Decline cancellation' }));
    const dialog = screen.getByRole('dialog', { name: 'Decline the cancellation?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Decline request' }));
    expect(at(calls, path)).toHaveLength(0);
    await userEvent.type(within(dialog).getByLabelText(/^Reason for the customer/), 'Already packed');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Decline request' }));
    expect(await screen.findByText('Cancellation request declined.')).toBeInTheDocument();
    expect(at(calls, path)[0]?.body).toEqual({ expectedVersion: 7, note: 'Already packed' });
    expect(screen.getByText('Already packed')).toBeInTheDocument();
  });

  it('cancels for missing stock with per-line quantities and a required note', async () => {
    const path = `${ORDER_PATH}/missing-stock-cancellation`;
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [200, order({ allowedActions: ['CANCEL_FOR_MISSING_STOCK'] })];
      if (p === path) return [200, order({ status: 'CANCELLED', endReason: 'MISSING_STOCK', version: 8 })];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel for missing stock' }));
    const form = screen.getByTestId('missing-stock-form');
    await userEvent.click(within(form).getByRole('button', { name: 'Cancel order' }));
    expect(within(form).getByText('Enter at least one missing unit.')).toBeInTheDocument();
    const tea = within(form).getByLabelText(/^Missing: Synthetic Tea/);
    await userEvent.clear(tea);
    await userEvent.type(tea, '3');
    await userEvent.click(within(form).getByRole('button', { name: 'Cancel order' }));
    expect(within(form).getByText('Enter a whole number from 0 to 2.')).toBeInTheDocument();
    await userEvent.clear(tea);
    await userEvent.type(tea, '2');
    await userEvent.click(within(form).getByRole('button', { name: 'Cancel order' }));
    expect(within(form).getByText('Write a short note (up to 500 characters).')).toBeInTheDocument();
    expect(at(calls, path)).toHaveLength(0);
    await userEvent.type(within(form).getByLabelText(/^Note/), 'Supplier did not deliver');
    await userEvent.click(within(form).getByRole('button', { name: 'Cancel order' }));
    expect(await screen.findByText('Order cancelled for missing stock.')).toBeInTheDocument();
    expect(at(calls, path)[0]?.body).toEqual({
      expectedVersion: 7,
      lines: [{ lineId: 'l1', missingQuantity: 2 }],
      note: 'Supplier did not deliver',
    });
    expect(
      screen.getByText('You cancelled this order because items were missing from stock.'),
    ).toBeInTheDocument();
  });

  it('records goods received, then an inspection whose parts add up, for a return', async () => {
    const receipt = `${BASE}/return-requests/${RETURN}/receipt`;
    const inspection = `${BASE}/return-requests/${RETURN}/inspection`;
    const received = returnRequest({
      status: 'GOODS_RECEIVED',
      items: [
        { lineId: 'l1', quantity: 2, receivedQuantity: 1 },
        { lineId: 'l2', quantity: 1, receivedQuantity: 1 },
      ],
      allowedActions: ['RECORD_INSPECTION'],
    });
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [200, order({ status: 'COMPLETED', returnRequests: [returnRequest()] })];
      if (p === receipt) return [200, order({ status: 'COMPLETED', returnRequests: [received], version: 8 })];
      if (p === inspection)
        return [
          200,
          order({
            status: 'COMPLETED',
            returnRequests: [
              returnRequest({
                status: 'INSPECTED',
                items: [
                  {
                    lineId: 'l1',
                    quantity: 2,
                    receivedQuantity: 1,
                    sellableQuantity: 1,
                    notSellableQuantity: 0,
                  },
                  {
                    lineId: 'l2',
                    quantity: 1,
                    receivedQuantity: 1,
                    sellableQuantity: 0,
                    notSellableQuantity: 1,
                  },
                ],
                allowedActions: ['RESOLVE'],
              }),
            ],
            version: 9,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    const card = await screen.findByTestId('seller-return-request');
    expect(within(card).getByText('Defective')).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Approve request' })).not.toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'Record goods received' }));
    const form = screen.getByTestId('return-receipt-form');
    const tea = within(form).getByLabelText(/^Received: Synthetic Tea/);
    expect(tea).toHaveValue('2');
    await userEvent.clear(tea);
    await userEvent.type(tea, '1');
    await userEvent.click(within(form).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Goods recorded. Inspect them next.')).toBeInTheDocument();
    expect(at(calls, receipt)[0]?.body).toEqual({
      expectedVersion: 7,
      items: [
        { lineId: 'l1', receivedQuantity: 1 },
        { lineId: 'l2', receivedQuantity: 1 },
      ],
    });

    await userEvent.click(screen.getByRole('button', { name: 'Record inspection' }));
    const sort = screen.getByTestId('return-inspection-form');
    expect(within(sort).getByText(/Only sellable units go back to stock/)).toBeInTheDocument();
    const cup = within(sort).getByRole('group', { name: /Synthetic Cup/ });
    await userEvent.type(within(cup).getByLabelText(/^Not sellable/), '1');
    await userEvent.click(within(sort).getByRole('button', { name: 'Save inspection' }));
    expect(within(cup).getByText('Sellable and not sellable must add up to 1.')).toBeInTheDocument();
    expect(at(calls, inspection)).toHaveLength(0);
    const sellable = within(cup).getByLabelText(/^Sellable/);
    await userEvent.clear(sellable);
    await userEvent.type(sellable, '0');
    const notSellable = within(cup).getByLabelText(/^Not sellable/);
    await userEvent.clear(notSellable);
    await userEvent.type(notSellable, '1');
    await userEvent.click(within(sort).getByRole('button', { name: 'Save inspection' }));
    expect(
      await screen.findByText('Inspection recorded. Sellable units are back in stock.'),
    ).toBeInTheDocument();
    expect(at(calls, inspection)[0]?.body).toEqual({
      expectedVersion: 8,
      items: [
        { lineId: 'l1', sellableQuantity: 1, notSellableQuantity: 0 },
        { lineId: 'l2', sellableQuantity: 0, notSellableQuantity: 1 },
      ],
    });
    expect(screen.getByRole('button', { name: 'Resolve request' })).toBeInTheDocument();
  });

  it('offers an inspected exchange as a refund and explains EXCHANGE_IN_PROGRESS (PROMPT-017.1)', async () => {
    const path = `${BASE}/return-requests/${RETURN}/resolution`;
    server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          order({
            status: 'COMPLETED',
            returnRequests: [
              returnRequest({
                kind: 'EXCHANGE',
                status: 'INSPECTED',
                allowedActions: ['RESOLVE'],
              }),
            ],
          }),
        ];
      if (p === path) return problem(409, 'EXCHANGE_IN_PROGRESS');
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    const card = await screen.findByTestId('seller-return-request');
    expect(within(card).getByRole('heading', { name: 'Exchange request' })).toBeInTheDocument();
    expect(within(card).queryByText('Exchange settlement pending')).not.toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: 'Resolve as refund' }));
    const dialog = screen.getByRole('dialog', { name: 'Resolve the request?' });
    expect(within(dialog).getByText(/No delivery fee is refunded for an exchange/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Resolve' }));
    expect(await screen.findByText(/An exchange proposal is open or accepted/)).toBeInTheDocument();
  });

  it('records a refund paid only for the exact amount, with a method and date, as the seller’s own record', async () => {
    const path = `${BASE}/refunds/${REFUND}/completion`;
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          order({
            status: 'CANCELLED',
            endReason: 'CANCELLATION_APPROVED',
            payment: { status: 'REFUND_PENDING', method: 'KHQR', amountDue: usd('9.10') },
            refunds: [refund({ overdue: true })],
          }),
        ];
      if (p === path)
        return [
          200,
          order({
            status: 'CANCELLED',
            endReason: 'CANCELLATION_APPROVED',
            payment: { status: 'REFUNDED', method: 'KHQR', amountDue: usd('9.10') },
            refunds: [
              refund({
                status: 'COMPLETED',
                method: 'KHQR',
                refundedOn: '2026-12-24',
                reference: 'SYN-RF-1',
                sellerReported: true,
                allowedActions: [],
              }),
            ],
            version: 8,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    const refunds = await screen.findByTestId('seller-refunds');
    expect(within(refunds).getByText('Refund target passed')).toBeInTheDocument();
    expect(within(refunds).getByText(/provisional and subject to legal review/)).toBeInTheDocument();
    await userEvent.click(within(refunds).getByRole('button', { name: 'Record refund paid' }));
    const form = screen.getByTestId('refund-completion-form');
    const amount = within(form).getByLabelText(/^Amount refunded \(USD\)/);
    expect(amount).toHaveValue('9.10');
    await userEvent.clear(amount);
    await userEvent.type(amount, '9');
    await userEvent.click(within(form).getByRole('button', { name: 'Record refund' }));
    expect(within(form).getByText('The amount must be exactly $9.10.')).toBeInTheDocument();
    expect(within(form).getByText('Choose how you refunded.')).toBeInTheDocument();
    expect(at(calls, path)).toHaveLength(0);
    await userEvent.clear(amount);
    await userEvent.type(amount, '9.1');
    await userEvent.click(within(form).getByRole('radio', { name: 'KHQR' }));
    const date = within(form).getByLabelText(/^Refunded on/);
    expect(date).toHaveValue(cambodiaToday());
    await userEvent.clear(date);
    await userEvent.type(date, '2026-12-24');
    await userEvent.type(within(form).getByLabelText(/^Transfer reference/), 'SYN-RF-1');
    await userEvent.click(within(form).getByRole('button', { name: 'Record refund' }));
    expect(await screen.findByText('Refund recorded. The customer can confirm it.')).toBeInTheDocument();
    const [sent] = at(calls, path);
    expect(sent?.body).toEqual({
      expectedVersion: 7,
      amount: '9.10',
      method: 'KHQR',
      refundedOn: '2026-12-24',
      reference: 'SYN-RF-1',
    });
    expect(sent?.key).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.getByText('Recorded as paid')).toBeInTheDocument();
    expect(screen.getByText(/Recorded by you as paid/)).toBeInTheDocument();
  });

  it('acknowledges a refund with one tap and maps SELLER_LOCKED_DOWN', async () => {
    const path = `${BASE}/refunds/${REFUND}/progress`;
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [200, order({ refunds: [refund({ status: 'REQUIRED', allowedActions: ['ACKNOWLEDGE'] })] })];
      if (p === path) return problem(403, 'SELLER_LOCKED_DOWN');
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Acknowledge' }));
    expect(await screen.findByText(/Your account is locked for security/)).toBeInTheDocument();
    expect(at(calls, path)[0]?.body).toEqual({ expectedVersion: 7, action: 'ACKNOWLEDGE' });
  });

  it('resolves a cash excess as a refund owed and requires a note for a correction', async () => {
    const path = `${ORDER_PATH}/payment/cash-adjustments`;
    const cash = {
      status: 'CASH_COLLECTED',
      method: 'CASH_ON_DELIVERY',
      amountDue: usd('9.10'),
      cashReceived: usd('10.00'),
      cashDifference: usd('0.90'),
      cashExcess: usd('0.90'),
    };
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          order({
            paymentMethod: 'CASH_ON_DELIVERY',
            payment: cash,
            allowedActions: ['RECORD_CASH_ADJUSTMENT'],
          }),
        ];
      if (p === path)
        return [
          200,
          order({
            paymentMethod: 'CASH_ON_DELIVERY',
            payment: { ...cash, cashExcess: undefined, cashDifference: usd('0.00') },
            refunds: [
              refund({ reason: 'CASH_EXCESS', amount: usd('0.90'), status: 'REQUIRED', allowedActions: [] }),
            ],
            version: 8,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    expect(await screen.findByTestId('cash-excess')).toHaveTextContent(
      'You received $0.90 more than the order total.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Resolve cash difference' }));
    const form = screen.getByTestId('cash-adjustment-form');
    expect(within(form).queryByRole('radio', { name: 'I collected the rest' })).not.toBeInTheDocument();
    expect(within(form).queryByRole('radio', { name: /waive/i })).not.toBeInTheDocument();
    await userEvent.click(within(form).getByRole('radio', { name: 'Correct the amount I recorded' }));
    await userEvent.type(within(form).getByLabelText(/^Correct total received/), '9.10');
    await userEvent.click(within(form).getByRole('button', { name: 'Save' }));
    expect(at(calls, path)).toHaveLength(0);
    await userEvent.click(within(form).getByRole('radio', { name: 'I owe the extra as a refund' }));
    expect(within(form).getByText('You will owe a refund of $0.90.')).toBeInTheDocument();
    await userEvent.click(within(form).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Cash difference recorded.')).toBeInTheDocument();
    expect(at(calls, path)[0]?.body).toEqual({ expectedVersion: 7, kind: 'EXCESS_OWED' });
    expect(screen.getByText('Extra cash kept.')).toBeInTheDocument();
  });

  it('explains a released stock hold and an escalation, and records the undelivered inspection', async () => {
    const path = `${ORDER_PATH}/undelivered-goods-inspection`;
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          order({
            status: 'CANCELLED',
            endReason: 'RETURNED_UNDELIVERED',
            escalated: true,
            stockReleasedAt: '2026-12-26T10:00:00Z',
            inspectionPending: true,
            allowedActions: ['RECORD_UNDELIVERED_INSPECTION'],
          }),
        ];
      if (p === path)
        return [
          200,
          order({
            status: 'CANCELLED',
            endReason: 'RETURNED_UNDELIVERED',
            inspectionPending: false,
            undeliveredInspection: [
              { lineId: 'l1', sellableQuantity: 2, notSellableQuantity: 0 },
              { lineId: 'l2', sellableQuantity: 1, notSellableQuantity: 0 },
            ],
            version: 8,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    const attention = await screen.findByTestId('order-attention');
    expect(within(attention).getByText('Escalated to TeleCart')).toBeInTheDocument();
    expect(within(attention).getByText('Items released on 26 Dec 2026, 17:00')).toBeInTheDocument();
    expect(within(attention).getByText(/not confirmed within 48 hours/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Inspect returned goods' }));
    const form = screen.getByTestId('undelivered-inspection-form');
    await userEvent.click(within(form).getByRole('button', { name: 'Save inspection' }));
    expect(
      await screen.findByText('Inspection recorded. Sellable units are back in stock.'),
    ).toBeInTheDocument();
    expect(at(calls, path)[0]?.body).toEqual({
      expectedVersion: 7,
      items: [
        { lineId: 'l1', sellableQuantity: 2, notSellableQuantity: 0 },
        { lineId: 'l2', sellableQuantity: 1, notSellableQuantity: 0 },
      ],
    });
    expect(screen.getByText('Inspection recorded:')).toBeInTheDocument();
  });

  it('lists open follow-ups on the Orders tab with links to their orders', async () => {
    server((m, p) => {
      if (p.startsWith(`${BASE}/cancellation-requests?`))
        return [200, { items: [cancellation({ orderReference: 'TC-ABCD2345' })], nextCursor: null }];
      if (p.startsWith(`${BASE}/return-requests?`)) {
        expect(p).toContain('status=OPEN');
        return [200, { items: [], nextCursor: null }];
      }
      if (p.startsWith(`${BASE}/refunds?`))
        return [200, { items: [refund(), refund({ refundId: 'r2' })], nextCursor: null }];
      return undefined;
    });
    await renderApp('/orders');
    const queues = await screen.findByTestId('aftersales-queues');
    expect(within(queues).getByRole('button', { name: /Cancellation requests \(1\)/ })).toBeInTheDocument();
    expect(within(queues).getByRole('button', { name: /Refunds \(2\)/ })).toBeInTheDocument();
    expect(within(queues).queryByRole('button', { name: /Returns/ })).not.toBeInTheDocument();
    expect(within(queues).getByRole('link', { name: 'TC-ABCD2345' })).toHaveAttribute(
      'href',
      `/orders/${ORDER}`,
    );
  });

  it('renders the cancellation request in Khmer', async () => {
    server((m, p) =>
      p === ORDER_PATH && m === 'GET'
        ? [200, order({ cancellationRequest: cancellation(), allowedActions: ['APPROVE_CANCELLATION'] })]
        : undefined,
    );
    await renderApp(`/orders/${ORDER}`, 'km');
    const card = await screen.findByTestId('seller-cancellation-request');
    expect(within(card).getByRole('heading', { name: 'សំណើបោះបង់' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'យល់ព្រមលើការបោះបង់' })).toBeInTheDocument();
  });

  it('parses quantities strictly', () => {
    expect(parseQuantity('2', 2)).toBe(2);
    expect(parseQuantity('3', 2)).toBeNull();
    expect(parseQuantity('-1', 2)).toBeNull();
    expect(parseQuantity('1.5', 2)).toBeNull();
    expect(cambodiaToday(new Date('2026-12-25T17:30:00Z'))).toBe('2026-12-26');
  });
});
