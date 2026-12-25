import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from './App';
import { setAccessToken } from './api';
import { resources } from './locales';
import { SellerSessionProvider } from './session';
import {
  cashCorrectionNeedsApproval,
  checkProposal,
  checkRefundCorrection,
  deliveryFeeAllowed,
  excessCashOwed,
  missingStockFeedback,
  replacementMethods,
  unconfiguredCalendarYear,
} from './orders/exchangeLogic';

// PROMPT-017.1: seller exchange proposals, refund and cash corrections, missing-stock feedback,
// excess cash owed, replacement orders and the refund calendar note.
// All data is synthetic (AGENTS.md §8).

const environment = {
  insideTelegram: true,
  platform: 'ios',
  version: '8.0',
  colorScheme: 'light',
  languageCode: 'en',
  startParam: null,
} as const;

type Call = { method: string; path: string; body: unknown; key: string | null; type: string | null };
type Reply = [number, unknown?] | 'network' | Promise<[number, unknown?]>;
type Handler = (method: string, path: string, body: unknown) => Reply | undefined;

const STORE = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4b01';
const ORDER = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4f01';
const BASE = `/seller/stores/${STORE}`;
const ORDER_PATH = `${BASE}/orders/${ORDER}`;
const usd = (amount: string) => ({ amount, currency: 'USD' as const });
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
      calls.push({
        method,
        path,
        body,
        key: new Headers(init.headers).get('Idempotency-Key'),
        type: new Headers(init.headers).get('Content-Type'),
      });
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
        <SellerSessionProvider initData={`query_id=exchanges-${++launch}&hash=00`}>
          <App telegram={environment} />
        </SellerSessionProvider>
      </MemoryRouter>
    </I18nextProvider>,
  );
}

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

const SKU_A = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f6a01';
const SKU_B = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f6a02';
const PROPOSAL = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f6b01';
const REPLACEMENT = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f6c01';

const inventory = {
  items: [
    {
      skuId: SKU_A,
      skuCode: 'SYN-TEA-L',
      onHand: 5,
      reserved: 1,
      available: 4,
      version: 1,
      productName: { en: 'Synthetic Tea', km: 'តែសាកល្បង' },
      attributeValues: [{ en: 'Large', km: 'ធំ' }],
      productStatus: 'ACTIVE',
    },
    {
      skuId: SKU_B,
      skuCode: 'SYN-CUP',
      onHand: 0,
      reserved: 0,
      available: 0,
      version: 1,
      productName: { en: 'Synthetic Cup', km: 'ពែងសាកល្បង' },
      productStatus: 'ACTIVE',
    },
  ],
  nextCursor: null,
};

const inspected = (over: Record<string, unknown> = {}) =>
  returnRequest({
    kind: 'FAULT_CLAIM',
    status: 'INSPECTED',
    reasonCode: 'DEFECTIVE',
    basis: 'STANDARD_RULES',
    eligibleUntil: undefined,
    note: 'The lid is cracked',
    items: [{ lineId: 'l1', quantity: 2, receivedQuantity: 2, sellableQuantity: 0, notSellableQuantity: 2 }],
    allowedActions: ['PROPOSE_EXCHANGE', 'RESOLVE'],
    ...over,
  });

const proposal = (over: Record<string, unknown> = {}) => ({
  proposalId: PROPOSAL,
  number: 1,
  status: 'OPEN',
  items: [
    {
      skuId: SKU_A,
      productName: { en: 'Synthetic Tea', km: 'តែសាកល្បង' },
      variantLabel: { en: 'Large', km: 'ធំ' },
      quantity: 2,
      unitPrice: usd('3.00'),
      lineTotal: usd('6.00'),
    },
  ],
  creditValue: usd('5.10'),
  replacementValue: usd('6.00'),
  deliveryFee: usd('0.00'),
  additionalPayment: usd('0.90'),
  refundDifference: usd('0.00'),
  fulfillmentMethod: 'DELIVERY_BY_STORE',
  issuedAt: '2026-12-26T03:00:00Z',
  expiresAt: '2026-12-26T05:00:00Z',
  ...over,
});

describe('exchange and correction rules (PROMPT-017.1 logic)', () => {
  const base = {
    maxUnits: 2,
    method: 'PICKUP' as const,
    fee: '',
    feeAllowed: false,
    currency: 'USD' as const,
    note: '',
  };

  it('validates the replacement lines against received units, availability and the method', () => {
    expect(checkProposal({ ...base, lines: [] }).errors.items).toBe('NONE');
    expect(
      checkProposal({ ...base, lines: [{ skuId: 'a', quantity: '3', available: 9 }] }).errors.items,
    ).toBe('TOO_MANY_UNITS');
    expect(
      checkProposal({ ...base, lines: [{ skuId: 'a', quantity: '2', available: 1 }] }).errors.lines.a,
    ).toBe('UNAVAILABLE');
    expect(
      checkProposal({ ...base, lines: [{ skuId: 'a', quantity: '0', available: 1 }] }).errors.lines.a,
    ).toBe('INVALID');
    expect(
      checkProposal({ ...base, method: null, lines: [{ skuId: 'a', quantity: '1', available: 1 }] }).errors
        .method,
    ).toBe('REQUIRED');
    const ok = checkProposal({ ...base, lines: [{ skuId: 'a', quantity: '2', available: 2 }], note: ' hi ' });
    expect(ok.body).toEqual({
      items: [{ skuId: 'a', quantity: 2 }],
      fulfillmentMethod: 'PICKUP',
      note: 'hi',
    });
  });

  it('sends a delivery fee only for a change-of-mind delivery exchange (RD-V05)', () => {
    expect(deliveryFeeAllowed({ kind: 'EXCHANGE', basis: 'VOLUNTARY' }, 'DELIVERY_BY_STORE')).toBe(true);
    expect(deliveryFeeAllowed({ kind: 'EXCHANGE', basis: 'VOLUNTARY' }, 'PICKUP')).toBe(false);
    expect(deliveryFeeAllowed({ kind: 'EXCHANGE', basis: 'STANDARD_RULES' }, 'DELIVERY_BY_STORE')).toBe(
      false,
    );
    expect(deliveryFeeAllowed({ kind: 'FAULT_CLAIM', basis: 'VOLUNTARY' }, 'DELIVERY_BY_APP')).toBe(false);
    const lines = [{ skuId: 'a', quantity: '1', available: 1 }];
    const delivery = { ...base, method: 'DELIVERY_BY_STORE' as const, lines };
    expect(checkProposal({ ...delivery, fee: '1.5', feeAllowed: true }).body?.deliveryFee).toBe('1.50');
    expect(checkProposal({ ...delivery, fee: '1.555', feeAllowed: true }).errors.fee).toBe('INVALID');
    expect(checkProposal({ ...delivery, fee: '1.50', feeAllowed: false }).body).not.toHaveProperty(
      'deliveryFee',
    );
    expect(replacementMethods({ fulfillment: { method: 'PICKUP' } })).toEqual(['PICKUP']);
    expect(replacementMethods({ fulfillment: { method: 'DELIVERY_BY_APP' } })).toEqual([
      'PICKUP',
      'DELIVERY_BY_APP',
    ]);
  });

  it('accepts a refund correction only below the obligation', () => {
    const owed = { amount: '9.10', currency: 'USD' as const };
    expect(checkRefundCorrection('abc', owed)).toEqual({ problem: 'INVALID' });
    expect(checkRefundCorrection('9.10', owed)).toEqual({ problem: 'NOT_LOWER' });
    expect(checkRefundCorrection('12', owed)).toEqual({ problem: 'NOT_LOWER' });
    expect(checkRefundCorrection('9.09', owed)).toEqual({ amount: '9.09' });
    expect(checkRefundCorrection('0', owed)).toEqual({ amount: '0.00' });
    expect(checkRefundCorrection('500', { amount: '1000', currency: 'KHR' })).toEqual({ amount: '500' });
  });

  it('explains when a cash correction needs administrator approval (RD-V07)', () => {
    const payment = {
      status: 'CASH_DUE',
      method: 'CASH_ON_DELIVERY',
      amountDue: usd('10.00'),
      cashReceived: usd('12.00'),
    };
    const confirmed = { status: 'CONFIRMED', payment } as Parameters<typeof cashCorrectionNeedsApproval>[0];
    expect(cashCorrectionNeedsApproval(confirmed, '10.50')).toBe(true);
    expect(cashCorrectionNeedsApproval(confirmed, '10.00')).toBe(true);
    expect(cashCorrectionNeedsApproval(confirmed, '13.00')).toBe(false);
    expect(cashCorrectionNeedsApproval(confirmed, '8.00')).toBe(false);
    expect(cashCorrectionNeedsApproval({ ...confirmed, status: 'COMPLETED' }, '13.00')).toBe(true);
  });

  it('summarises missing-stock results, excess cash owed and the calendar year', () => {
    expect(missingStockFeedback({})).toBeNull();
    expect(
      missingStockFeedback({
        missingStockCorrections: [
          { lineId: 'l1', requestedQuantity: 2, appliedQuantity: 1, unappliedQuantity: 1 },
          { lineId: 'l2', requestedQuantity: 1, appliedQuantity: 1, unappliedQuantity: 0 },
        ],
      })?.unapplied,
    ).toBe(1);
    expect(excessCashOwed(undefined)).toBeNull();
    const pay = { status: 'CASH_COLLECTED', method: 'CASH_ON_PICKUP', amountDue: usd('5.00') } as const;
    expect(excessCashOwed({ ...pay, cashExcessOwed: usd('0.00') })).toBeNull();
    expect(excessCashOwed({ ...pay, cashExcessOwed: usd('2.00') })).toEqual(usd('2.00'));
    expect(
      unconfiguredCalendarYear({ calendarYearConfigured: true, initiateDueAt: '2027-01-04T03:00:00Z' }),
    ).toBeNull();
    // 31 Dec 2026 20:00 UTC is already 1 Jan 2027 in Phnom Penh.
    expect(
      unconfiguredCalendarYear({ calendarYearConfigured: false, initiateDueAt: '2026-12-31T20:00:00Z' }),
    ).toBe('2027');
  });
});

describe('seller exchanges and corrections (PROMPT-017.1 screens)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
    localStorage.clear();
  });

  it('proposes a replacement for a faulty-product claim with availability shown and free delivery', async () => {
    const path = `${BASE}/return-requests/${RETURN}/proposals`;
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [200, order({ status: 'COMPLETED', returnRequests: [inspected()] })];
      if (p.startsWith(`${BASE}/inventory`)) return [200, inventory];
      if (p === path)
        return [
          201,
          order({
            status: 'COMPLETED',
            version: 8,
            returnRequests: [inspected({ allowedActions: [], proposals: [proposal()] })],
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    const card = await screen.findByTestId('seller-return-request');
    expect(within(card).getByRole('heading', { name: 'Faulty-product claim' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Resolve as refund' })).toBeInTheDocument();
    await userEvent.click(within(card).getByTestId('propose-exchange'));
    const form = screen.getByTestId('propose-exchange-form');
    expect(within(form).getByText(/up to 2 units/)).toBeInTheDocument();
    const catalog = await within(form).findByTestId('exchange-catalog');
    expect(within(catalog).getByText(/4 available/)).toBeInTheDocument();
    expect(within(catalog).getByRole('button', { name: 'Add Synthetic Cup' })).toBeDisabled();
    await userEvent.click(within(form).getByRole('button', { name: 'Send proposal' }));
    expect(within(form).getByText('Add at least one replacement product.')).toBeInTheDocument();
    await userEvent.click(within(catalog).getByRole('button', { name: 'Add Synthetic Tea — Large' }));
    const qty = within(form).getByLabelText(/^Quantity of Synthetic Tea — Large/);
    await userEvent.clear(qty);
    await userEvent.type(qty, '3');
    await userEvent.click(within(form).getByRole('radio', { name: 'Delivery by store' }));
    expect(within(form).getByTestId('exchange-free-delivery')).toBeInTheDocument();
    expect(within(form).queryByLabelText(/^Delivery fee/)).not.toBeInTheDocument();
    await userEvent.click(within(form).getByRole('button', { name: 'Send proposal' }));
    expect(within(form).getByText('The replacement can have at most 2 units in total.')).toBeInTheDocument();
    expect(at(calls, path)).toHaveLength(0);
    await userEvent.clear(qty);
    await userEvent.type(qty, '2');
    await userEvent.click(within(form).getByRole('button', { name: 'Send proposal' }));
    expect(await screen.findByText('Proposal sent. The customer has 2 hours to accept.')).toBeInTheDocument();
    const [sent] = at(calls, path);
    expect(sent?.body).toEqual({
      expectedVersion: 7,
      items: [{ skuId: SKU_A, quantity: 2 }],
      fulfillmentMethod: 'DELIVERY_BY_STORE',
    });
    expect(sent?.type).toBe('application/json');
    expect(sent?.key).toMatch(/^[0-9a-f-]{36}$/);
    const item = screen.getByTestId('seller-exchange-proposal');
    expect(within(item).getByText('Waiting for the customer')).toBeInTheDocument();
    const money = within(item).getByTestId('proposal-money');
    expect(within(money).getByText('$5.10')).toBeInTheDocument();
    expect(within(money).getByText('$0.90')).toBeInTheDocument();
  });

  it('offers a delivery fee for a change-of-mind exchange and maps REPLACEMENT_UNAVAILABLE', async () => {
    const path = `${BASE}/return-requests/${RETURN}/proposals`;
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          order({
            status: 'COMPLETED',
            returnRequests: [inspected({ kind: 'EXCHANGE', basis: 'VOLUNTARY', reasonCode: 'CHANGED_MIND' })],
          }),
        ];
      if (p.startsWith(`${BASE}/inventory`)) return [200, inventory];
      if (p === path) return problem(409, 'REPLACEMENT_UNAVAILABLE');
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByTestId('propose-exchange'));
    const form = screen.getByTestId('propose-exchange-form');
    const catalog = await within(form).findByTestId('exchange-catalog');
    await userEvent.click(within(catalog).getByRole('button', { name: 'Add Synthetic Tea — Large' }));
    await userEvent.click(within(form).getByRole('radio', { name: 'Delivery by store' }));
    await userEvent.type(within(form).getByLabelText(/^Delivery fee/), '1.5');
    await userEvent.click(within(form).getByRole('button', { name: 'Send proposal' }));
    expect(await within(form).findByText(/does not have enough stock now/)).toBeInTheDocument();
    expect(at(calls, path)[0]?.body).toEqual({
      expectedVersion: 7,
      items: [{ skuId: SKU_A, quantity: 1 }],
      fulfillmentMethod: 'DELIVERY_BY_STORE',
      deliveryFee: '1.50',
    });
  });

  it('proposes a lower refund amount for administrator approval and shows the pending banner', async () => {
    const path = `${BASE}/refunds/${REFUND}/corrections`;
    const pendingCorrection = {
      correctionId: 'c1',
      kind: 'REFUND_OBLIGATION',
      status: 'PENDING',
      refundId: REFUND,
      originalAmount: usd('9.10'),
      proposedAmount: usd('5.00'),
      reason: 'Customer kept one cup',
      requestedAt: '2026-12-26T04:00:00Z',
    };
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          order({
            status: 'CANCELLED',
            refunds: [
              refund({
                status: 'REQUIRED',
                calendarYearConfigured: false,
                initiateDueAt: '2026-12-31T20:00:00Z',
                allowedActions: ['ACKNOWLEDGE', 'PROPOSE_CORRECTION'],
              }),
            ],
          }),
        ];
      if (p === path)
        return [
          201,
          order({
            status: 'CANCELLED',
            version: 8,
            refunds: [refund({ status: 'REQUIRED', pendingCorrection, allowedActions: [] })],
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    const refunds = await screen.findByTestId('seller-refunds');
    expect(within(refunds).getByTestId('refund-calendar-note')).toHaveTextContent(
      'Public holidays for 2027 are not configured yet, so this target counts weekends only.',
    );
    await userEvent.click(within(refunds).getByTestId('propose-refund-correction'));
    const form = screen.getByTestId('refund-correction-form');
    await userEvent.type(within(form).getByLabelText(/^Corrected amount/), '9.10');
    await userEvent.click(within(form).getByRole('button', { name: 'Send for approval' }));
    expect(within(form).getByText(/Enter an amount lower than \$9\.10/)).toBeInTheDocument();
    expect(within(form).getByText('Write a short note (up to 500 characters).')).toBeInTheDocument();
    await userEvent.clear(within(form).getByLabelText(/^Corrected amount/));
    await userEvent.type(within(form).getByLabelText(/^Corrected amount/), '5');
    await userEvent.type(within(form).getByLabelText(/^Reason/), 'Customer kept one cup');
    await userEvent.click(within(form).getByRole('button', { name: 'Send for approval' }));
    expect(
      await screen.findByText('Correction sent. It waits for administrator approval.'),
    ).toBeInTheDocument();
    expect(at(calls, path)[0]?.body).toEqual({
      expectedVersion: 7,
      proposedAmount: '5.00',
      reason: 'Customer kept one cup',
    });
    const banner = screen.getByTestId('refund-pending-correction');
    expect(banner).toHaveTextContent('$9.10 → $5.00');
    expect(banner).toHaveTextContent(/cannot be started or recorded as paid/);
    expect(screen.getByText('Waiting for administrator approval')).toBeInTheDocument();
  });

  it('shows a pending cash correction as blocking completion and the excess cash still owed', async () => {
    server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          order({
            paymentMethod: 'CASH_ON_DELIVERY',
            payment: {
              status: 'CASH_COLLECTED',
              method: 'CASH_ON_DELIVERY',
              amountDue: usd('9.10'),
              cashReceived: usd('12.00'),
              cashExcessOwed: usd('2.90'),
            },
            pendingCorrection: {
              correctionId: 'c2',
              kind: 'CASH_AMOUNT',
              status: 'PENDING',
              originalAmount: usd('12.00'),
              proposedAmount: usd('9.10'),
              reason: 'Counted twice',
              requestedAt: '2026-12-26T04:00:00Z',
            },
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    const banner = await screen.findByTestId('pending-correction');
    expect(banner).toHaveTextContent('Cash received');
    expect(banner).toHaveTextContent('$12.00 → $9.10');
    expect(banner).toHaveTextContent('The order cannot be completed until the administrator decides.');
    const payment = screen.getByTestId('seller-payment');
    expect(within(payment).getByTestId('cash-excess-owed')).toHaveTextContent('Excess cash still owed$2.90');
    expect(within(payment).getByText(/Excess cash still owed: \$2\.90/)).toBeInTheDocument();
  });

  it('never reports a plain success when missing units could not be taken out of stock', async () => {
    const path = `${ORDER_PATH}/missing-stock-cancellation`;
    server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [200, order({ allowedActions: ['CANCEL_FOR_MISSING_STOCK'] })];
      if (p === path)
        return [
          200,
          order({
            status: 'CANCELLED',
            endReason: 'MISSING_STOCK',
            version: 8,
            missingStockCorrections: [
              {
                lineId: 'l1',
                requestedQuantity: 2,
                appliedQuantity: 1,
                unappliedQuantity: 1,
                reason: 'RESERVED_BY_OTHER_ORDERS',
              },
            ],
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel for missing stock' }));
    const form = screen.getByTestId('missing-stock-form');
    const tea = within(form).getByLabelText(/^Missing: Synthetic Tea/);
    await userEvent.clear(tea);
    await userEvent.type(tea, '2');
    await userEvent.type(within(form).getByLabelText(/^Note/), 'Damaged in storage');
    await userEvent.click(within(form).getByRole('button', { name: 'Cancel order' }));
    expect(await screen.findByText(/Some missing units could not be taken out of stock/)).toBeInTheDocument();
    expect(screen.queryByText('Order cancelled for missing stock.')).not.toBeInTheDocument();
    const result = screen.getByTestId('missing-stock-result');
    expect(within(result).getByText('1 unit could not be taken out of stock')).toBeInTheDocument();
    expect(result).toHaveTextContent('2 missing · 1 taken out · 1 not taken out · reserved by other orders');
  });

  it('labels a replacement order, its exchange credit and a payment that is not required', async () => {
    server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          order({
            reference: 'TC-REPL2345',
            orderKind: 'REPLACEMENT',
            originOrderReference: 'TC-ABCD2345',
            merchandiseTotal: usd('5.10'),
            exchangeCredit: usd('5.10'),
            deliveryFee: usd('0.00'),
            total: usd('0.00'),
            payment: { status: 'NOT_REQUIRED', method: 'CASH_ON_DELIVERY', amountDue: usd('0.00') },
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    expect(await screen.findByTestId('replacement-label')).toHaveTextContent('Replacement for TC-ABCD2345');
    expect(screen.getByTestId('exchange-credit')).toHaveTextContent('Exchange credit (not cash)− $5.10');
    expect(screen.getByTestId('payment-not-required')).toBeInTheDocument();
    expect(screen.getAllByText('Nothing to pay').length).toBeGreaterThan(0);
  });

  it('links an original order to its replacement order', async () => {
    server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          order({
            status: 'COMPLETED',
            replacementOrders: [
              {
                orderId: REPLACEMENT,
                orderReference: 'TC-REPL2345',
                status: 'CONFIRMED',
                paymentStatus: 'AWAITING_PAYMENT',
                returnId: RETURN,
              },
            ],
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`, 'km');
    const list = await screen.findByTestId('seller-replacement-orders');
    expect(within(list).getByRole('link', { name: /TC-REPL2345/ })).toHaveAttribute(
      'href',
      `/orders/${REPLACEMENT}`,
    );
    expect(list).toHaveTextContent('ការបញ្ជាទិញជំនួស TC-REPL2345');
  });
});
