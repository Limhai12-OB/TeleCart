import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from '../App';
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
  administratorId: 'a1',
  username: 'ops.admin',
  csrfToken: 'c3',
  recoveryCodesRemaining: 10,
};
function backend(routes: Record<string, (init: RequestInit) => Response | Promise<Response>>) {
  const calls: { key: string; init: RequestInit }[] = [];
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const key = `${init.method ?? 'GET'} ${url.pathname.replace('/api/v1', '')}`;
    calls.push({ key, init });
    if (key === 'GET /admin/auth/session') return json(ACTIVE);
    return routes[key] ? routes[key](init) : json({ maintenanceScheduled: false });
  });
  return { fetchImpl, calls };
}

async function renderAt(path: string, fetchImpl: typeof fetch, language: 'en' | 'km' = 'en') {
  vi.stubGlobal('fetch', fetchImpl);
  const i18n = await createI18n(language, resources);
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

const LIST = '/admin/payment-reconciliation-escalations';
const SUMMARY = {
  escalationId: 'x1',
  kind: 'REFUND_DISPUTE',
  status: 'OPEN',
  reasonCode: 'NOT_RECEIVED',
  storeId: 's1',
  storeName: 'Synthetic Shop',
  orderId: 'o1',
  orderReference: 'TC-ABCD2345',
  paymentStatus: 'REFUND_PENDING',
  openedAt: '2026-12-26T03:00:00Z',
};
const CASE = {
  ...SUMMARY,
  version: 3,
  paymentMethod: 'KHQR',
  orderTotal: { amount: '30.50', currency: 'USD' },
  payableAt: '2026-12-24T03:00:00Z',
  stockHoldDeadline: '2026-12-26T03:00:00Z',
  stockReleasedAt: '2026-12-26T03:05:00Z',
  reservationStatus: 'RELEASED',
  reservedUnits: 0,
  reportedReference: 'SYN-REF-77',
  refunds: [
    {
      refundId: 'f1',
      orderId: 'o1',
      orderReference: 'TC-ABCD2345',
      reason: 'CANCELLATION',
      status: 'DISPUTED',
      amount: { amount: '30.50', currency: 'USD' },
      createdAt: '2026-12-25T03:00:00Z',
      acknowledgeDueAt: '2026-12-26T03:00:00Z',
      overdue: false,
      disputeOpen: true,
      disputeReason: 'NOT_RECEIVED',
    },
  ],
  history: [{ dimension: 'REFUND', from: 'COMPLETED', to: 'DISPUTED', at: '2026-12-26T03:00:00Z' }],
  notes: [],
  allowedActions: ['ACKNOWLEDGE', 'NOTE', 'ESCALATE_REFUND', 'CLOSE_REFUND'],
};
const body = (init: RequestInit) => JSON.parse(String(init.body)) as Record<string, unknown>;
const header = (init: RequestInit, name: string) => (init.headers as Record<string, string>)[name];

describe('administrator escalations (PROMPT-017)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('filters the queue, opens a case and shows its facts without customer contact details', async () => {
    const { fetchImpl, calls } = backend({
      [`GET ${LIST}`]: () => json({ items: [SUMMARY] }),
      [`GET ${LIST}/x1`]: () => json(CASE),
    });
    await renderAt('/escalations', fetchImpl);
    expect(await screen.findByText('TC-ABCD2345 · Refund dispute')).toBeInTheDocument();
    const first = calls.find((c) => c.key === `GET ${LIST}`);
    expect(first).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText('Kind'), 'CASH_DIFFERENCE');
    await userEvent.click(screen.getByRole('radio', { name: 'Resolved' }));
    await screen.findByText('TC-ABCD2345 · Refund dispute');
    const urls = (fetchImpl.mock.calls as unknown as [RequestInfo | URL][]).map((c) => String(c[0]));
    expect(urls.some((u) => u.includes('status=ACTIVE'))).toBe(true);
    expect(urls.some((u) => u.includes('status=RESOLVED') && u.includes('kind=CASH_DIFFERENCE'))).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const detail = await screen.findByRole('region', { name: 'TC-ABCD2345 · Refund dispute' });
    expect(within(detail).getByText('$30.50 · DISPUTED')).toBeInTheDocument();
    expect(within(detail).getByText('SYN-REF-77')).toBeInTheDocument();
    expect(within(detail).getByText(/customer’s claim, never proof of payment/)).toBeInTheDocument();
    expect(within(detail).getByText('26 Dec 2026, 10:05')).toBeInTheDocument();
    expect(detail.textContent).not.toMatch(/\+855|Street/);
    // Only listed actions; resolve is not offered here.
    expect(within(detail).queryByRole('button', { name: 'Resolve case' })).not.toBeInTheDocument();
    expect(within(detail).getByRole('button', { name: 'Acknowledge' })).toBeDisabled();
  });

  it('requires a note and asks for the authenticator code; the action carries the case version, key and CSRF token', async () => {
    let attempts = 0;
    const { fetchImpl, calls } = backend({
      [`GET ${LIST}`]: () => json({ items: [SUMMARY] }),
      [`GET ${LIST}/x1`]: () => json(CASE),
      [`POST ${LIST}/x1/actions`]: () =>
        ++attempts === 1
          ? problem(403, 'MFA_STEP_UP_REQUIRED')
          : json({
              ...CASE,
              status: 'ACKNOWLEDGED',
              version: 4,
              notes: [
                { action: 'ACKNOWLEDGE', note: 'Calling the seller', createdAt: '2026-12-26T04:00:00Z' },
              ],
              allowedActions: ['NOTE', 'ESCALATE_REFUND', 'CLOSE_REFUND'],
            }),
    });
    await renderAt('/escalations', fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: 'Open' }));
    const detail = await screen.findByRole('region', { name: 'TC-ABCD2345 · Refund dispute' });
    await userEvent.type(within(detail).getByLabelText(/^Note/), 'Calling the seller');
    await userEvent.click(within(detail).getByRole('button', { name: 'Acknowledge' }));
    expect(
      await screen.findByRole('heading', { name: 'Confirm with your authenticator code to continue' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Acknowledge: TC-ABCD2345')).toBeInTheDocument();
    const [sent] = calls.filter((c) => c.key === `POST ${LIST}/x1/actions`);
    expect(sent && body(sent.init)).toEqual({
      expectedVersion: 3,
      action: 'ACKNOWLEDGE',
      note: 'Calling the seller',
    });
    expect(sent && header(sent.init, 'Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/);
    expect(sent && header(sent.init, 'X-CSRF-Token')).toBe('c3');
  });

  it('resolves only with a resolution code and explains ESCALATION_NOT_RESOLVABLE', async () => {
    const { fetchImpl, calls } = backend({
      [`GET ${LIST}`]: () => json({ items: [{ ...SUMMARY, kind: 'CASH_DIFFERENCE' }] }),
      [`GET ${LIST}/x1`]: () =>
        json({ ...CASE, kind: 'CASH_DIFFERENCE', refunds: [], allowedActions: ['NOTE', 'RESOLVE'] }),
      [`POST ${LIST}/x1/actions`]: () => problem(409, 'ESCALATION_NOT_RESOLVABLE'),
    });
    await renderAt('/escalations', fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: 'Open' }));
    const detail = await screen.findByRole('region', { name: 'TC-ABCD2345 · Cash difference' });
    await userEvent.type(within(detail).getByLabelText(/^Note/), 'Seller collected the rest');
    const resolve = within(detail).getByRole('button', { name: 'Resolve case' });
    expect(resolve).toBeDisabled();
    await userEvent.selectOptions(within(detail).getByLabelText('Resolution'), 'SELLER_RESOLVED');
    await userEvent.click(resolve);
    expect(await within(detail).findByText(/cannot be resolved yet/)).toBeInTheDocument();
    const [sent] = calls.filter((c) => c.key === `POST ${LIST}/x1/actions`);
    expect(sent && body(sent.init)).toEqual({
      expectedVersion: 3,
      action: 'RESOLVE',
      note: 'Seller collected the rest',
      resolutionCode: 'SELLER_RESOLVED',
    });
  });

  it('shows the queue in Khmer', async () => {
    const { fetchImpl } = backend({ [`GET ${LIST}`]: () => json({ items: [SUMMARY] }) });
    await renderAt('/escalations', fetchImpl, 'km');
    expect(await screen.findByRole('heading', { level: 1, name: 'ករណីបញ្ជូនបន្ត' })).toBeInTheDocument();
    expect(await screen.findByText('TC-ABCD2345 · ការជំទាស់ការសងប្រាក់វិញ')).toBeInTheDocument();
  });
});
