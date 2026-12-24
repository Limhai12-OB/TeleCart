import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from './App';
import { setAccessToken } from './api';
import { resources } from './locales';
import { SellerSessionProvider } from './session';
import { parseAmount, sameAmount } from './orders/money';

// PROMPT-016C: seller payment verification, fulfillment and pickup collection in the Mini App.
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

const confirmed = (over: Record<string, unknown> = {}) => ({
  orderId: ORDER,
  reference: 'TC-ABCD2345',
  status: 'CONFIRMED',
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
  deliveryFeeStatus: 'QUOTED',
  deliveryFee: usd('1.00'),
  total: usd('6.10'),
  fulfillment: { method: 'DELIVERY_BY_STORE', deliveryAddress: 'Street 2004, Synthetic Village' },
  paymentMethod: 'KHQR',
  contactName: 'Sokha Synthetic',
  contactPhone: '+85512345678',
  confirmationDeadline: '2026-12-25T03:00:00Z',
  confirmedAt: '2026-12-24T09:30:00Z',
  createdAt: '2026-12-24T09:00:00Z',
  history: [],
  payment: {
    status: 'PENDING_VERIFICATION',
    method: 'KHQR',
    amountDue: usd('6.10'),
    deadline: '2026-12-24T12:00:00Z',
    reportedAt: '2026-12-24T10:00:00Z',
    reportedReference: 'SYN-REF-001',
  },
  fulfillmentProgress: { status: 'NOT_STARTED' },
  allowedActions: ['VERIFY_PAYMENT', 'REJECT_PAYMENT', 'RECORD_MISMATCH'],
  version: 7,
  ...over,
});

const pickupReady = (over: Record<string, unknown> = {}) =>
  confirmed({
    deliveryFeeStatus: 'NOT_APPLICABLE',
    deliveryFee: undefined,
    total: usd('5.10'),
    fulfillment: { method: 'PICKUP', pickup: { location: 'Synthetic stall 12' } },
    paymentMethod: 'CASH_ON_PICKUP',
    payment: { status: 'CASH_DUE', method: 'CASH_ON_PICKUP', amountDue: usd('5.10') },
    fulfillmentProgress: {
      status: 'READY_FOR_PICKUP',
      preparingAt: '2026-12-24T10:00:00Z',
      readyAt: '2026-12-24T11:00:00Z',
      collectionDeadline: '2026-12-27T11:00:00Z',
    },
    allowedActions: ['RECORD_COLLECTION'],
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
        <SellerSessionProvider initData={`query_id=payments-${++launch}&hash=00`}>
          <App telegram={environment} />
        </SellerSessionProvider>
      </MemoryRouter>
    </I18nextProvider>,
  );
}

const posts = (calls: Call[], suffix: string) =>
  calls.filter((c) => c.method === 'POST' && c.path === `${ORDER_PATH}/${suffix}`);

async function tickChecklist(form: HTMLElement) {
  for (const name of [
    'The money is in my own account',
    'The amount matches the amount due',
    'The currency matches (USD)',
    'It was paid to my account details',
  ])
    await userEvent.click(within(form).getByRole('checkbox', { name }));
}

describe('seller payment verification (PROMPT-016C)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
    localStorage.clear();
  });

  it('shows the payment facts, labels the customer report as a claim, and offers manual verification only', async () => {
    server((m, p) => (p === ORDER_PATH && m === 'GET' ? [200, confirmed()] : undefined));
    await renderApp(`/orders/${ORDER}`);
    const card = await screen.findByTestId('seller-payment');
    expect(within(card).getByRole('heading', { name: 'Payment' })).toBeInTheDocument();
    expect(within(card).getByText('Customer says paid — check')).toBeInTheDocument();
    expect(within(card).getByText('$6.10')).toBeInTheDocument();
    expect(within(card).getByText('24 Dec 2026, 19:00')).toBeInTheDocument();
    expect(
      within(card).getByText('Customer says they paid — check your account before verifying'),
    ).toBeInTheDocument();
    expect(within(card).getByText('SYN-REF-001')).toBeInTheDocument();
    expect(within(card).getByText(/It is not proof that money arrived/)).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Verify payment manually' })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/automatic|bank verified/i);
    // Only listed actions are offered.
    expect(screen.queryByRole('button', { name: 'Record cash received' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dispatch order' })).not.toBeInTheDocument();
    // The PROMPT-016B "What to do" card is not shown when only payment actions are allowed.
    expect(screen.queryByRole('heading', { name: 'What to do' })).not.toBeInTheDocument();
  });

  it('requires every checklist item, prefills the reported reference and sends one verification', async () => {
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET') return [200, confirmed()];
      if (p === `${ORDER_PATH}/payment/verification`)
        return [
          200,
          confirmed({
            payment: {
              status: 'VERIFIED',
              method: 'KHQR',
              amountDue: usd('6.10'),
              verifiedAt: '2026-12-24T10:30:00Z',
              verifiedReference: 'SYN-REF-001',
            },
            allowedActions: ['START_PREPARING'],
            version: 8,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Verify payment manually' }));
    const form = screen.getByTestId('verify-payment-form');
    expect(within(form).getByLabelText(/^Transaction reference/)).toHaveValue('SYN-REF-001');
    const amount = within(form).getByLabelText(/^Amount you received \(USD\)/);
    expect(amount).toHaveValue('');
    expect(amount).toHaveAttribute('inputmode', 'decimal');
    await userEvent.type(amount, '6.1');
    await userEvent.click(within(form).getByRole('button', { name: 'Verify payment' }));
    expect(
      within(form).getByText('Tick every point. If one is not true, do not verify.'),
    ).toBeInTheDocument();
    expect(posts(calls, 'payment/verification')).toHaveLength(0);
    await tickChecklist(form);
    await userEvent.click(within(form).getByRole('button', { name: 'Verify payment' }));
    expect(await screen.findByText('Payment verified. You can now prepare the order.')).toBeInTheDocument();
    const [sent] = posts(calls, 'payment/verification');
    expect(sent?.key).toMatch(/^[0-9a-f-]{36}$/);
    expect(sent?.body).toEqual({
      expectedVersion: 7,
      amountReceived: '6.10',
      checklist: {
        fundsInOwnAccount: true,
        amountMatches: true,
        currencyMatches: true,
        recipientMatches: true,
      },
      transactionReference: 'SYN-REF-001',
    });
    expect(screen.getByText('Verified by you')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start preparing' })).toBeInTheDocument();
  });

  it('explains PAYMENT_AMOUNT_MISMATCH and offers to record a mismatch instead', async () => {
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET') return [200, confirmed()];
      if (p === `${ORDER_PATH}/payment/verification`) return problem(422, 'PAYMENT_AMOUNT_MISMATCH');
      if (p === `${ORDER_PATH}/payment/mismatch`)
        return [
          200,
          confirmed({
            payment: {
              status: 'MISMATCH_RECONCILIATION',
              method: 'KHQR',
              amountDue: usd('6.10'),
              mismatch: { kind: 'AMOUNT', amountReceived: usd('5.00'), recordedAt: '2026-12-24T10:40:00Z' },
            },
            allowedActions: ['CANCEL_FOR_MISMATCH'],
            version: 8,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Verify payment manually' }));
    const form = screen.getByTestId('verify-payment-form');
    await userEvent.type(within(form).getByLabelText(/^Amount you received/), '5');
    // The difference is pointed out before sending.
    expect(within(form).getByText(/This is not the amount due \(\$6\.10\)/)).toBeInTheDocument();
    await tickChecklist(form);
    await userEvent.click(within(form).getByRole('button', { name: 'Verify payment' }));
    expect(await within(form).findByText(/The amount you entered is not the amount due/)).toBeInTheDocument();
    await userEvent.click(within(form).getByRole('button', { name: 'Record a mismatch' }));
    expect(screen.getByRole('heading', { name: 'Record a mismatch' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Amount' }));
    await userEvent.type(screen.getByLabelText(/^Amount received \(USD\)/), '5');
    await userEvent.click(screen.getByRole('button', { name: 'Record mismatch' }));
    expect(screen.getByText('Describe what arrived (up to 500 characters).')).toBeInTheDocument();
    expect(posts(calls, 'payment/mismatch')).toHaveLength(0);
    await userEvent.type(screen.getByLabelText(/^Note for your records/), 'Customer sent 5 dollars');
    await userEvent.click(screen.getByRole('button', { name: 'Record mismatch' }));
    expect(await screen.findByText(/Mismatch recorded/)).toBeInTheDocument();
    expect(posts(calls, 'payment/mismatch')[0]?.body).toEqual({
      expectedVersion: 7,
      kind: 'AMOUNT',
      amountReceived: '5.00',
      currencyReceived: 'USD',
      note: 'Customer sent 5 dollars',
    });
    expect(screen.getByText('Amount or currency differs', { selector: '.tc-alert *' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel order and owe a refund' })).toBeInTheDocument();
  });

  it('warns about a reference already used and requires the explicit acknowledgement', async () => {
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [200, confirmed({ duplicateReferenceOrders: ['TC-OTHER001'] })];
      if (p === `${ORDER_PATH}/payment/verification`)
        return [200, confirmed({ allowedActions: [], version: 8 })];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Verify payment manually' }));
    const form = screen.getByTestId('verify-payment-form');
    expect(within(form).getByText(/verified payment of: TC-OTHER001/)).toBeInTheDocument();
    await userEvent.type(within(form).getByLabelText(/^Amount you received/), '6.10');
    await tickChecklist(form);
    await userEvent.click(within(form).getByRole('button', { name: 'Verify payment' }));
    expect(
      within(form).getByText('Confirm that you checked the reference, or change it.'),
    ).toBeInTheDocument();
    expect(posts(calls, 'payment/verification')).toHaveLength(0);
    await userEvent.click(
      within(form).getByRole('checkbox', { name: 'I checked — this reference is for this order' }),
    );
    await userEvent.click(within(form).getByRole('button', { name: 'Verify payment' }));
    await waitFor(() => expect(posts(calls, 'payment/verification')).toHaveLength(1));
    expect(posts(calls, 'payment/verification')[0]?.body).toMatchObject({
      transactionReference: 'SYN-REF-001',
      acknowledgeDuplicateReference: true,
    });
  });

  it('shows the acknowledgement after a 409 DUPLICATE_PAYMENT_REFERENCE and sends it with a new key', async () => {
    let attempt = 0;
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET') return [200, confirmed()];
      if (p === `${ORDER_PATH}/payment/verification`) {
        attempt += 1;
        return attempt === 1
          ? problem(409, 'DUPLICATE_PAYMENT_REFERENCE')
          : [200, confirmed({ allowedActions: [], version: 8 })];
      }
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Verify payment manually' }));
    const form = screen.getByTestId('verify-payment-form');
    expect(within(form).queryByRole('checkbox', { name: /I checked/ })).not.toBeInTheDocument();
    await userEvent.type(within(form).getByLabelText(/^Amount you received/), '6.10');
    await tickChecklist(form);
    await userEvent.click(within(form).getByRole('button', { name: 'Verify payment' }));
    expect(
      await within(form).findByText(/already used for another payment in your store\. Check it/),
    ).toBeInTheDocument();
    await userEvent.click(within(form).getByRole('checkbox', { name: /I checked/ }));
    await userEvent.click(within(form).getByRole('button', { name: 'Verify payment' }));
    await waitFor(() => expect(posts(calls, 'payment/verification')).toHaveLength(2));
    const [first, second] = posts(calls, 'payment/verification');
    expect(second?.body).toMatchObject({ acknowledgeDuplicateReference: true });
    expect(second?.key).not.toBe(first?.key);
  });

  it('reuses the idempotency key when the same verification is retried after a lost answer', async () => {
    let attempt = 0;
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET') return [200, confirmed()];
      if (p === `${ORDER_PATH}/payment/verification`) {
        attempt += 1;
        return attempt === 1 ? 'network' : [200, confirmed({ allowedActions: [], version: 8 })];
      }
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Verify payment manually' }));
    const form = screen.getByTestId('verify-payment-form');
    await userEvent.type(within(form).getByLabelText(/^Amount you received/), '6.10');
    await tickChecklist(form);
    await userEvent.click(within(form).getByRole('button', { name: 'Verify payment' }));
    expect(await within(form).findByText(/No connection\. We could not tell/)).toBeInTheDocument();
    await userEvent.click(within(form).getByRole('button', { name: 'Verify payment' }));
    expect(await screen.findByText('Payment verified. You can now prepare the order.')).toBeInTheDocument();
    const [first, second] = posts(calls, 'payment/verification');
    expect(second?.key).toBe(first?.key);
  });

  it('records "payment not received" with a required reason', async () => {
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET') return [200, confirmed()];
      if (p === `${ORDER_PATH}/payment/evidence-rejection`)
        return [
          200,
          confirmed({
            payment: {
              status: 'VERIFICATION_FAILED',
              method: 'KHQR',
              amountDue: usd('6.10'),
              deadline: '2026-12-24T12:00:00Z',
              rejectionReason: 'INCORRECT_RECIPIENT',
            },
            allowedActions: ['VERIFY_PAYMENT'],
            version: 8,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Payment not received' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tell the customer' }));
    expect(screen.getByText('Choose a reason.')).toBeInTheDocument();
    expect(posts(calls, 'payment/evidence-rejection')).toHaveLength(0);
    await userEvent.click(screen.getByRole('radio', { name: 'Paid to the wrong account' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tell the customer' }));
    expect(await screen.findByText(/The customer was told the payment was not accepted/)).toBeInTheDocument();
    expect(posts(calls, 'payment/evidence-rejection')[0]?.body).toEqual({
      expectedVersion: 7,
      reasonCode: 'INCORRECT_RECIPIENT',
    });
    expect(screen.getByText('Not received')).toBeInTheDocument();
  });

  it('prefills cash with the amount due and warns when a different amount is entered', async () => {
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          confirmed({
            paymentMethod: 'CASH_ON_DELIVERY',
            payment: { status: 'CASH_DUE', method: 'CASH_ON_DELIVERY', amountDue: usd('6.10') },
            fulfillmentProgress: { status: 'DELIVERED', deliveredAt: '2026-12-24T15:00:00Z' },
            allowedActions: ['RECORD_CASH'],
          }),
        ];
      if (p === `${ORDER_PATH}/payment/cash-collection`)
        return [
          200,
          confirmed({
            paymentMethod: 'CASH_ON_DELIVERY',
            payment: {
              status: 'CASH_COLLECTED',
              method: 'CASH_ON_DELIVERY',
              amountDue: usd('6.10'),
              cashReceived: usd('6.00'),
              cashDifference: usd('-0.10'),
            },
            fulfillmentProgress: { status: 'DELIVERED', deliveredAt: '2026-12-24T15:00:00Z' },
            allowedActions: [],
            version: 8,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByTestId('record-cash'));
    const form = screen.getByTestId('record-cash-form');
    const amount = within(form).getByLabelText(/^Cash received \(USD\)/);
    expect(amount).toHaveValue('6.10');
    expect(within(form).queryByText(/different from the amount due/)).not.toBeInTheDocument();
    await userEvent.clear(amount);
    await userEvent.type(amount, '6');
    expect(within(form).getByText(/This is different from the amount due \(\$6\.10\)/)).toBeInTheDocument();
    await userEvent.click(within(form).getByRole('button', { name: 'Record cash' }));
    expect(await screen.findByText('Cash recorded.')).toBeInTheDocument();
    expect(posts(calls, 'payment/cash-collection')[0]?.body).toEqual({
      expectedVersion: 7,
      amountReceived: '6.00',
    });
    expect(screen.getByText('Completion blocked until resolved.')).toBeInTheDocument();
  });

  it('shows a refund obligation without suggesting TeleCart holds money', async () => {
    server((m, p) =>
      p === ORDER_PATH && m === 'GET'
        ? [
            200,
            confirmed({
              status: 'EXPIRED',
              endReason: 'PAYMENT_EXPIRED',
              payment: {
                status: 'REFUND_PENDING',
                method: 'KHQR',
                amountDue: usd('6.10'),
                refundObligation: {
                  amount: usd('6.10'),
                  reason: 'LATE_PAYMENT',
                  createdAt: '2026-12-24T13:00:00Z',
                },
              },
              fulfillmentProgress: { status: 'CANCELLED' },
              allowedActions: [],
            }),
          ]
        : undefined,
    );
    await renderApp(`/orders/${ORDER}`);
    expect(await screen.findByText('You owe the customer $6.10')).toBeInTheDocument();
    expect(screen.getByText(/TeleCart does not hold money/)).toBeInTheDocument();
    expect(screen.getByText(/The payment time ended without a verified payment/)).toBeInTheDocument();
  });
});

describe('seller fulfillment and pickup (PROMPT-016C)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
    localStorage.clear();
  });

  it('records collection with the 6-digit code and explains a wrong code', async () => {
    let attempt = 0;
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET') return [200, pickupReady()];
      if (p === `${ORDER_PATH}/fulfillment/collection`) {
        attempt += 1;
        if (attempt === 1) return problem(422, 'PICKUP_CODE_INVALID');
        return [
          200,
          pickupReady({
            status: 'COMPLETED',
            completedAt: '2026-12-24T12:00:00Z',
            payment: {
              status: 'CASH_COLLECTED',
              method: 'CASH_ON_PICKUP',
              amountDue: usd('5.10'),
              cashReceived: usd('5.10'),
            },
            fulfillmentProgress: {
              status: 'COLLECTED',
              readyAt: '2026-12-24T11:00:00Z',
              collectedAt: '2026-12-24T12:00:00Z',
            },
            allowedActions: [],
            version: 8,
          }),
        ];
      }
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    const card = await screen.findByTestId('seller-fulfillment');
    expect(within(card).getByText('Customer collects by')).toBeInTheDocument();
    // The seller never sees the pickup code.
    expect(document.body.textContent).not.toMatch(/\b\d{6}\b/);
    await userEvent.click(within(card).getByTestId('record-collection'));
    const code = screen.getByTestId('pickup-code-input');
    expect(code).toHaveAttribute('inputmode', 'numeric');
    expect(code).toHaveAttribute('autocomplete', 'off');
    expect(code).toHaveAccessibleName(/Pickup code/);
    // Cash at pickup is recorded together, prefilled with the amount due.
    expect(screen.getByLabelText(/^Cash received \(USD\)/)).toHaveValue('5.10');
    await userEvent.type(code, '12a3');
    expect(code).toHaveValue('123');
    await userEvent.click(screen.getByRole('button', { name: 'Record collection' }));
    expect(screen.getByText('Enter the 6-digit code.')).toBeInTheDocument();
    expect(posts(calls, 'fulfillment/collection')).toHaveLength(0);
    await userEvent.type(code, '450');
    await userEvent.click(screen.getByRole('button', { name: 'Record collection' }));
    expect(await screen.findByText(/That code is not right/)).toBeInTheDocument();
    await userEvent.clear(code);
    await userEvent.type(code, '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Record collection' }));
    expect(await screen.findByText('Collection recorded.')).toBeInTheDocument();
    const [first, second] = posts(calls, 'fulfillment/collection');
    expect(first?.body).toEqual({ expectedVersion: 7, pickupCode: '123450', cashAmountReceived: '5.10' });
    expect(second?.body).toEqual({ expectedVersion: 7, pickupCode: '123456', cashAmountReceived: '5.10' });
    expect(second?.key).not.toBe(first?.key);
    expect(screen.getByText(/Completed on 24 Dec 2026, 19:00/)).toBeInTheDocument();
  });

  it('records collection without the code with a required reason', async () => {
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          pickupReady({
            paymentMethod: 'KHQR',
            payment: { status: 'VERIFIED', method: 'KHQR', amountDue: usd('5.10') },
          }),
        ];
      if (p === `${ORDER_PATH}/fulfillment/collection`)
        return [
          200,
          pickupReady({
            status: 'COMPLETED',
            payment: { status: 'VERIFIED', method: 'KHQR', amountDue: usd('5.10') },
            fulfillmentProgress: {
              status: 'COLLECTED',
              collectedAt: '2026-12-24T12:00:00Z',
              collectedWithOverride: true,
            },
            allowedActions: [],
            version: 8,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByTestId('record-collection'));
    expect(screen.queryByLabelText(/^Cash received/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Customer can’t show the code' }));
    expect(screen.queryByTestId('pickup-code-input')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Record collection' }));
    expect(screen.getByText('Write the reason (5 to 500 characters).')).toBeInTheDocument();
    await userEvent.type(
      screen.getByLabelText(/^Why are you handing over without the code/),
      'Phone battery dead, ID checked',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Record collection' }));
    expect(await screen.findByText('Collection recorded.')).toBeInTheDocument();
    expect(posts(calls, 'fulfillment/collection')[0]?.body).toEqual({
      expectedVersion: 7,
      overrideReason: 'Phone battery dead, ID checked',
    });
    expect(screen.getByText('Collected without the pickup code (reason recorded).')).toBeInTheDocument();
  });

  it('reloads and shows the lock time after PICKUP_CODE_LOCKED', async () => {
    let reads = 0;
    const lockedUntil = new Date(Date.now() + 15 * 60_000).toISOString();
    server((m, p) => {
      if (p === ORDER_PATH && m === 'GET') {
        reads += 1;
        return [
          200,
          reads === 1
            ? pickupReady()
            : pickupReady({
                fulfillmentProgress: {
                  status: 'READY_FOR_PICKUP',
                  readyAt: '2026-12-24T11:00:00Z',
                  pickupCodeLockedUntil: lockedUntil,
                },
                version: 8,
              }),
        ];
      }
      if (p === `${ORDER_PATH}/fulfillment/collection`) return problem(423, 'PICKUP_CODE_LOCKED');
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByTestId('record-collection'));
    await userEvent.type(screen.getByTestId('pickup-code-input'), '999999');
    await userEvent.click(screen.getByRole('button', { name: 'Record collection' }));
    expect(await screen.findByText(/Too many wrong codes: code entry is locked/)).toBeInTheDocument();
    expect(
      await screen.findByText(/Pickup code entry is locked until .* \(Cambodia time\)/),
    ).toBeInTheDocument();
    expect(reads).toBe(2);
    // While locked, the form starts with the reason (override) instead of the code.
    await userEvent.click(screen.getByTestId('record-collection'));
    expect(screen.queryByTestId('pickup-code-input')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Why are you handing over without the code/)).toBeInTheDocument();
  });

  it('asks before dispatching and says stock is deducted now', async () => {
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          confirmed({
            payment: { status: 'VERIFIED', method: 'KHQR', amountDue: usd('6.10') },
            fulfillmentProgress: { status: 'PREPARING', preparingAt: '2026-12-24T10:00:00Z' },
            allowedActions: ['DISPATCH'],
          }),
        ];
      if (p === `${ORDER_PATH}/fulfillment/dispatch`)
        return [
          200,
          confirmed({
            payment: { status: 'VERIFIED', method: 'KHQR', amountDue: usd('6.10') },
            fulfillmentProgress: {
              status: 'DISPATCHED',
              preparingAt: '2026-12-24T10:00:00Z',
              dispatchedAt: '2026-12-24T11:00:00Z',
            },
            allowedActions: ['MARK_OUT_FOR_DELIVERY', 'MARK_DELIVERED'],
            version: 8,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByTestId('dispatch-order'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/The items are deducted from your stock now/)).toBeInTheDocument();
    expect(posts(calls, 'fulfillment/dispatch')).toHaveLength(0);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Dispatch order' }));
    expect(
      await screen.findByText('Order dispatched. The items were deducted from stock.'),
    ).toBeInTheDocument();
    expect(posts(calls, 'fulfillment/dispatch')[0]?.body).toEqual({ expectedVersion: 7 });
    const steps = screen.getByRole('list', { name: 'Progress' });
    expect(within(steps).getByText('Dispatched')).toBeInTheDocument();
    expect(screen.getByTestId('mark-delivered')).toBeInTheDocument();
  });

  it('sends Mark delivered once on a double tap', async () => {
    let release: () => void = () => undefined;
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          confirmed({
            payment: { status: 'VERIFIED', method: 'KHQR', amountDue: usd('6.10') },
            fulfillmentProgress: { status: 'OUT_FOR_DELIVERY', outForDeliveryAt: '2026-12-24T11:00:00Z' },
            allowedActions: ['MARK_DELIVERED', 'RECORD_DELIVERY_FAILURE'],
          }),
        ];
      if (p === `${ORDER_PATH}/fulfillment/delivery`)
        return new Promise((resolve) => {
          release = () =>
            resolve([
              200,
              confirmed({
                status: 'COMPLETED',
                completedAt: '2026-12-24T12:00:00Z',
                payment: { status: 'VERIFIED', method: 'KHQR', amountDue: usd('6.10') },
                fulfillmentProgress: { status: 'DELIVERED', deliveredAt: '2026-12-24T12:00:00Z' },
                allowedActions: [],
                version: 8,
              }),
            ]);
        });
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.dblClick(await screen.findByTestId('mark-delivered'));
    await waitFor(() => expect(posts(calls, 'fulfillment/delivery')).toHaveLength(1));
    release();
    expect(await screen.findByText('Marked as delivered.')).toBeInTheDocument();
    expect(posts(calls, 'fulfillment/delivery')).toHaveLength(1);
    expect(screen.getAllByText('Completed').length).toBeGreaterThan(0);
  });

  it('explains ORDER_CHANGED on a fulfillment action and reloads the order', async () => {
    let reads = 0;
    server((m, p) => {
      if (p === ORDER_PATH && m === 'GET') {
        reads += 1;
        return [
          200,
          confirmed({
            payment: { status: 'VERIFIED', method: 'KHQR', amountDue: usd('6.10') },
            fulfillmentProgress:
              reads === 1
                ? { status: 'NOT_STARTED' }
                : { status: 'PREPARING', preparingAt: '2026-12-24T10:00:00Z' },
            allowedActions: reads === 1 ? ['START_PREPARING'] : ['DISPATCH'],
            version: 6 + reads,
          }),
        ];
      }
      if (p === `${ORDER_PATH}/fulfillment/preparation`) return problem(409, 'ORDER_CHANGED');
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByTestId('start-preparing'));
    expect(await screen.findByText(/This order changed while you were looking at it/)).toBeInTheDocument();
    expect(await screen.findByTestId('dispatch-order')).toBeInTheDocument();
    expect(reads).toBe(2);
    expect(screen.queryByTestId('start-preparing')).not.toBeInTheDocument();
  });

  it('records a failed delivery, then a new attempt and a return with stock not restored', async () => {
    const calls = server((m, p) => {
      if (p === ORDER_PATH && m === 'GET')
        return [
          200,
          confirmed({
            payment: { status: 'VERIFIED', method: 'KHQR', amountDue: usd('6.10') },
            fulfillmentProgress: { status: 'OUT_FOR_DELIVERY', outForDeliveryAt: '2026-12-24T11:00:00Z' },
            allowedActions: ['MARK_DELIVERED', 'RECORD_DELIVERY_FAILURE'],
          }),
        ];
      if (p === `${ORDER_PATH}/fulfillment/delivery-failure`)
        return [
          200,
          confirmed({
            payment: { status: 'VERIFIED', method: 'KHQR', amountDue: usd('6.10') },
            fulfillmentProgress: {
              status: 'DELIVERY_FAILED',
              deliveryFailure: 'CUSTOMER_REFUSED',
              deliveryAttempts: 1,
            },
            allowedActions: ['RECORD_REDELIVERY', 'RECORD_RETURN_TO_SELLER'],
            version: 8,
          }),
        ];
      if (p === `${ORDER_PATH}/fulfillment/return-to-seller`)
        return [
          200,
          confirmed({
            status: 'CANCELLED',
            endReason: 'RETURNED_UNDELIVERED',
            payment: {
              status: 'REFUND_PENDING',
              method: 'KHQR',
              amountDue: usd('6.10'),
              refundObligation: {
                amount: usd('6.10'),
                reason: 'RETURNED_UNDELIVERED',
                createdAt: '2026-12-24T14:00:00Z',
              },
            },
            fulfillmentProgress: {
              status: 'RETURNED_TO_SELLER',
              deliveryFailure: 'CUSTOMER_REFUSED',
              returnedAt: '2026-12-24T14:00:00Z',
            },
            allowedActions: [],
            version: 9,
          }),
        ];
      return undefined;
    });
    await renderApp(`/orders/${ORDER}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Delivery failed' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Customer refused' }));
    await userEvent.click(screen.getByRole('button', { name: 'Record failed delivery' }));
    expect(await screen.findByText('Failed delivery recorded.')).toBeInTheDocument();
    expect(posts(calls, 'fulfillment/delivery-failure')[0]?.body).toEqual({
      expectedVersion: 7,
      reasonCode: 'CUSTOMER_REFUSED',
    });
    expect(screen.getByText('Delivery failed: customer refused')).toBeInTheDocument();
    expect(screen.getByText('1 delivery attempt')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Goods returned to me' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/you will owe them a refund/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record return' }));
    expect(within(dialog).getByText('Write a short note (up to 500 characters).')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/^Note for your records/), 'Parcel came back');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Record return' }));
    expect(await screen.findByText(/Return recorded/)).toBeInTheDocument();
    expect(posts(calls, 'fulfillment/return-to-seller')[0]?.body).toEqual({
      expectedVersion: 8,
      note: 'Parcel came back',
    });
    expect(screen.getByText('Inspection pending — stock is not restored yet.')).toBeInTheDocument();
    expect(screen.getByText('You owe the customer $6.10')).toBeInTheDocument();
  });

  it('shows payment and fulfillment chips in the order list', async () => {
    server((m, p) =>
      m === 'GET' && p.startsWith(`${BASE}/orders`) && !p.startsWith(ORDER_PATH)
        ? [
            200,
            {
              items: [
                {
                  orderId: ORDER,
                  reference: 'TC-ABCD2345',
                  status: 'CONFIRMED',
                  paymentStatus: 'PENDING_VERIFICATION',
                  fulfillmentStatus: 'READY_FOR_PICKUP',
                  merchandiseTotal: usd('5.10'),
                  fulfillmentMethod: 'PICKUP',
                  itemCount: 2,
                  contactName: 'Sokha Synthetic',
                  createdAt: '2026-12-24T09:00:00Z',
                  confirmationDeadline: '2026-12-25T03:00:00Z',
                },
                {
                  orderId: '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4f02',
                  reference: 'TC-EFGH6789',
                  status: 'COMPLETED',
                  paymentStatus: 'VERIFIED',
                  fulfillmentStatus: 'DELIVERED',
                  merchandiseTotal: usd('5.10'),
                  fulfillmentMethod: 'DELIVERY_BY_STORE',
                  itemCount: 2,
                  contactName: 'Dara Synthetic',
                  createdAt: '2026-12-24T09:00:00Z',
                  confirmationDeadline: '2026-12-25T03:00:00Z',
                },
              ],
              nextCursor: null,
              pendingCount: 0,
            },
          ]
        : undefined,
    );
    await renderApp('/orders');
    expect(await screen.findByText('Payment: Customer says paid — check')).toBeInTheDocument();
    expect(screen.getByText('Order: Ready for pickup')).toBeInTheDocument();
    expect(screen.getByText('Payment: Verified by you')).toBeInTheDocument();
    expect(screen.getByText('Order: Delivered')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
  });

  it('shows the payment and pickup cards in Khmer without English fallbacks', async () => {
    server((m, p) => (p === ORDER_PATH && m === 'GET' ? [200, pickupReady()] : undefined));
    await renderApp(`/orders/${ORDER}`, 'km');
    expect(await screen.findByRole('button', { name: 'កត់ត្រាការមកយក' })).toBeInTheDocument();
    expect(screen.getByText('សាច់ប្រាក់ត្រូវប្រមូល')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/orders016c|Record collection|Cash to collect|Payment/);
  });
});

describe('received amounts', () => {
  it('parses amounts per currency and compares them exactly', () => {
    expect(parseAmount('6.1', 'USD')).toBe('6.10');
    expect(parseAmount('1234567890.5', 'USD')).toBe('1234567890.50');
    expect(parseAmount('6.123', 'USD')).toBeNull();
    expect(parseAmount('50000', 'KHR')).toBe('50000');
    expect(parseAmount('50000.5', 'KHR')).toBeNull();
    expect(sameAmount('6.1', '6.10', 'USD')).toBe(true);
    expect(sameAmount('6.00', '6.10', 'USD')).toBe(false);
    expect(sameAmount('50000', '50000', 'KHR')).toBe(true);
  });
});
