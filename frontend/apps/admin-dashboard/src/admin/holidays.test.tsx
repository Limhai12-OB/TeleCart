import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from '../App';
import { resources } from '../locales';
import { cambodiaYear, checkHoliday, yearNotConfigured, yearOptions } from './holidayLogic';
import { correctionActions, KINDS, noteMissing, resolutionsFor } from './correctionLogic';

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
const HOLIDAYS = '/admin/public-holidays';
const YEAR = cambodiaYear();
const body = (init: RequestInit) => JSON.parse(String(init.body)) as Record<string, unknown>;
const header = (init: RequestInit, name: string) => (init.headers as Record<string, string>)[name];
const usd = (amount: string) => ({ amount, currency: 'USD' });

const calendar = (over: Record<string, unknown> = {}) => ({
  year: YEAR,
  configured: false,
  version: 2,
  calendarVersion: 7,
  warning: 'YEAR_NOT_CONFIGURED',
  holidays: [
    {
      holidayId: 'h1',
      date: `${YEAR}-04-14`,
      nameEn: 'Synthetic New Year',
      nameKm: 'ចូលឆ្នាំសាកល្បង',
      sourceReference: 'Synthetic sub-decree 1',
      calendarVersion: 6,
      createdAt: `${YEAR}-01-02T03:00:00Z`,
    },
  ],
  ...over,
});

const CORRECTION_CASE = {
  escalationId: 'x2',
  kind: 'FINANCIAL_CORRECTION',
  status: 'OPEN',
  reasonCode: 'SELLER_PROPOSAL',
  storeId: 's1',
  storeName: 'Synthetic Shop',
  orderId: 'o1',
  orderReference: 'TC-ABCD2345',
  orderStatus: 'COMPLETED',
  paymentStatus: 'REFUND_PENDING',
  openedAt: '2026-12-26T03:00:00Z',
  version: 5,
  history: [],
  notes: [],
  allowedActions: ['ACKNOWLEDGE', 'NOTE', 'APPROVE_CORRECTION', 'REJECT_CORRECTION'],
  correction: {
    correctionId: 'c1',
    kind: 'REFUND_OBLIGATION',
    status: 'PENDING',
    originalAmount: usd('9.10'),
    proposedAmount: usd('5.00'),
    reason: 'Customer kept one cup',
    requestedAt: '2026-12-26T02:00:00Z',
    refund: {
      refundId: 'f1',
      orderId: 'o1',
      orderReference: 'TC-ABCD2345',
      reason: 'RETURN',
      status: 'REQUIRED',
      amount: usd('9.10'),
      createdAt: '2026-12-25T03:00:00Z',
      acknowledgeDueAt: '2026-12-26T03:00:00Z',
      overdue: false,
      disputeOpen: false,
    },
  },
};

describe('calendar and correction rules (PROMPT-017.1 logic)', () => {
  it('validates a holiday: real date in the year, English name and official source required', () => {
    expect(checkHoliday({ date: '', nameEn: ' ', nameKm: '', sourceReference: '' }, 2027).errors).toEqual({
      date: 'REQUIRED',
      nameEn: 'REQUIRED',
      sourceReference: 'REQUIRED',
    });
    expect(
      checkHoliday({ date: '2027-02-30', nameEn: 'X', nameKm: '', sourceReference: 'S' }, 2027).errors.date,
    ).toBe('INVALID');
    expect(
      checkHoliday({ date: '2026-12-31', nameEn: 'X', nameKm: '', sourceReference: 'S' }, 2027).errors.date,
    ).toBe('OTHER_YEAR');
    expect(
      checkHoliday(
        { date: '2027-01-01', nameEn: 'x'.repeat(121), nameKm: 'y'.repeat(121), sourceReference: 'S' },
        2027,
      ).errors,
    ).toEqual({ nameEn: 'TOO_LONG', nameKm: 'TOO_LONG' });
    expect(
      checkHoliday({ date: '2027-01-01', nameEn: ' New Year ', nameKm: '', sourceReference: ' Ref 1 ' }, 2027)
        .body,
    ).toEqual({ date: '2027-01-01', nameEn: 'New Year', sourceReference: 'Ref 1' });
  });

  it('warns for a year that is not configured and keeps years in range', () => {
    expect(yearNotConfigured({ configured: false })).toBe(true);
    expect(yearNotConfigured({ configured: true, warning: 'YEAR_NOT_CONFIGURED' })).toBe(true);
    expect(yearNotConfigured({ configured: true })).toBe(false);
    expect(yearOptions(2020)).toEqual([2020, 2021, 2022]);
    expect(yearOptions(2027)).toEqual([2026, 2027, 2028, 2029]);
    expect(cambodiaYear(new Date('2026-12-31T18:00:00Z'))).toBe(2027);
  });

  it('offers correction decisions only for a pending correction the server allows', () => {
    const allowed = ['NOTE', 'APPROVE_CORRECTION', 'REJECT_CORRECTION'] as const;
    const pending = { allowedActions: [...allowed], correction: CORRECTION_CASE.correction } as Parameters<
      typeof correctionActions
    >[0];
    expect(correctionActions(pending)).toEqual(['APPROVE_CORRECTION', 'REJECT_CORRECTION']);
    expect(
      correctionActions({
        ...pending,
        correction: { ...CORRECTION_CASE.correction, status: 'STALE' },
      } as typeof pending),
    ).toEqual([]);
    expect(correctionActions({ ...pending, allowedActions: ['NOTE'] })).toEqual([]);
    expect(resolutionsFor('FAULT_CLAIM_DECLINED')).toEqual(['REFERRED_TO_SUPPORT', 'NO_FURTHER_ACTION']);
    expect(resolutionsFor('FINANCIAL_CORRECTION')).toEqual([]);
    expect(KINDS).toContain('FINANCIAL_CORRECTION');
    expect(noteMissing('  ')).toBe(true);
    expect(noteMissing('ok')).toBe(false);
  });
});

describe('administrator holiday calendar (PROMPT-017.1)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists the year, warns when not configured and adds a holiday after the authenticator step-up', async () => {
    let attempts = 0;
    const added = {
      holidayId: 'h2',
      date: `${YEAR}-05-14`,
      nameEn: 'Synthetic Royal Day',
      sourceReference: 'Synthetic sub-decree 2',
      calendarVersion: 8,
      createdAt: `${YEAR}-02-01T03:00:00Z`,
    };
    const { fetchImpl, calls } = backend({
      [`GET ${HOLIDAYS}`]: () => json(calendar()),
      [`POST ${HOLIDAYS}`]: () =>
        ++attempts === 1
          ? problem(403, 'MFA_STEP_UP_REQUIRED')
          : json({ ...calendar({ calendarVersion: 8 }), holidays: [...calendar().holidays, added] }, 201),
    });
    await renderAt('/holidays', fetchImpl);
    const view = await screen.findByTestId('holiday-calendar');
    expect(within(view).getByTestId('holiday-year-warning')).toBeInTheDocument();
    expect(within(view).getByText(`Public holidays for ${YEAR} are not configured`)).toBeInTheDocument();
    expect(within(view).getByText('Synthetic New Year')).toBeInTheDocument();
    expect(within(view).getByText('Synthetic sub-decree 1')).toBeInTheDocument();
    const get = calls.find((c) => c.key === `GET ${HOLIDAYS}`);
    expect(get).toBeTruthy();
    const form = within(view).getByTestId('holiday-form');
    await userEvent.click(within(form).getByTestId('holiday-add'));
    expect(within(form).getByText('Enter the date.')).toBeInTheDocument();
    expect(within(form).getByText('Enter the English name.')).toBeInTheDocument();
    expect(within(form).getByText('Enter the official source.')).toBeInTheDocument();
    expect(calls.filter((c) => c.key === `POST ${HOLIDAYS}`)).toHaveLength(0);
    await userEvent.type(within(form).getByLabelText(/^Date/), `${YEAR}-05-14`);
    await userEvent.type(within(form).getByLabelText(/^English name/), 'Synthetic Royal Day');
    await userEvent.type(within(form).getByLabelText(/^Official source reference/), 'Synthetic sub-decree 2');
    await userEvent.click(within(form).getByTestId('holiday-add'));
    expect(
      await screen.findByRole('heading', { name: 'Confirm with your authenticator code to continue' }),
    ).toBeInTheDocument();
    const [sent] = calls.filter((c) => c.key === `POST ${HOLIDAYS}`);
    expect(sent && body(sent.init)).toEqual({
      date: `${YEAR}-05-14`,
      nameEn: 'Synthetic Royal Day',
      sourceReference: 'Synthetic sub-decree 2',
    });
    expect(sent && header(sent.init, 'Content-Type')).toBe('application/json');
    expect(sent && header(sent.init, 'Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/);
    expect(sent && header(sent.init, 'X-CSRF-Token')).toBe('c3');
  });

  it('explains HOLIDAY_EXISTS, removes with a JSON body and marks the year configured with its version', async () => {
    const { fetchImpl, calls } = backend({
      [`GET ${HOLIDAYS}`]: () => json(calendar()),
      [`POST ${HOLIDAYS}`]: () => problem(409, 'HOLIDAY_EXISTS'),
      [`POST ${HOLIDAYS}/h1/removal`]: () => json(calendar({ holidays: [], calendarVersion: 8 })),
      [`PUT /admin/public-holiday-years/${YEAR}`]: () =>
        json(calendar({ holidays: [], configured: true, warning: undefined, version: 3 })),
    });
    await renderAt('/holidays', fetchImpl);
    const view = await screen.findByTestId('holiday-calendar');
    const form = within(view).getByTestId('holiday-form');
    await userEvent.type(within(form).getByLabelText(/^Date/), `${YEAR}-04-14`);
    await userEvent.type(within(form).getByLabelText(/^English name/), 'Duplicate');
    await userEvent.type(within(form).getByLabelText(/^Official source reference/), 'Ref');
    await userEvent.click(within(form).getByTestId('holiday-add'));
    expect(await screen.findByText('A holiday is already recorded on this date.')).toBeInTheDocument();
    await userEvent.click(
      within(view).getByRole('button', { name: `Remove Synthetic New Year (${YEAR}-04-14)` }),
    );
    expect(
      await screen.findByText('Holiday removed. Deadlines already set are unchanged.'),
    ).toBeInTheDocument();
    const [removal] = calls.filter((c) => c.key === `POST ${HOLIDAYS}/h1/removal`);
    expect(removal && body(removal.init)).toEqual({});
    expect(removal && header(removal.init, 'Content-Type')).toBe('application/json');
    await userEvent.click(screen.getByTestId('holiday-mark-configured'));
    expect(await screen.findByText('Year marked as complete.')).toBeInTheDocument();
    const [put] = calls.filter((c) => c.key === `PUT /admin/public-holiday-years/${YEAR}`);
    expect(put && body(put.init)).toEqual({ configured: true, expectedVersion: 2 });
    expect(screen.queryByTestId('holiday-year-warning')).not.toBeInTheDocument();
  });

  it('shows the calendar page in Khmer', async () => {
    const { fetchImpl } = backend({ [`GET ${HOLIDAYS}`]: () => json(calendar()) });
    await renderAt('/holidays', fetchImpl, 'km');
    expect(await screen.findByRole('heading', { level: 1, name: 'ថ្ងៃឈប់សម្រាកសាធារណៈ' })).toBeInTheDocument();
    expect(await screen.findByTestId('holiday-year-warning')).toBeInTheDocument();
  });
});

describe('administrator correction review and declined claims (PROMPT-017.1)', () => {
  afterEach(() => vi.unstubAllGlobals());

  const SUMMARY = {
    escalationId: 'x2',
    kind: 'FINANCIAL_CORRECTION',
    status: 'OPEN',
    reasonCode: 'SELLER_PROPOSAL',
    storeId: 's1',
    storeName: 'Synthetic Shop',
    orderId: 'o1',
    orderReference: 'TC-ABCD2345',
    openedAt: '2026-12-26T03:00:00Z',
  };

  it('shows original versus proposed, approves with a required note and refreshes on CORRECTION_STALE', async () => {
    let attempts = 0;
    const { fetchImpl, calls } = backend({
      [`GET ${LIST}`]: () => json({ items: [SUMMARY] }),
      [`GET ${LIST}/x2`]: () => json(CORRECTION_CASE),
      [`POST ${LIST}/x2/actions`]: () =>
        ++attempts === 1
          ? problem(409, 'CORRECTION_STALE')
          : json({
              ...CORRECTION_CASE,
              status: 'RESOLVED',
              resolutionCode: 'CORRECTION_APPROVED',
              allowedActions: [],
              correction: { ...CORRECTION_CASE.correction, status: 'APPROVED' },
            }),
    });
    await renderAt('/escalations', fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: 'Open' }));
    const detail = await screen.findByRole('region', { name: 'TC-ABCD2345 · Financial correction' });
    const review = within(detail).getByTestId('correction-review');
    expect(review).toHaveTextContent('Recorded now$9.10');
    expect(review).toHaveTextContent('Proposed by the seller$5.00');
    expect(review).toHaveTextContent('Customer kept one cup');
    expect(review).toHaveTextContent('Affected refund');
    expect(review).toHaveTextContent('Order stateCompleted');
    expect(review).toHaveTextContent('Payment stateRefund pending');
    expect(review).toHaveTextContent('$9.10 · Owed');
    expect(review).toHaveTextContent('Return ·');
    expect(review.textContent).not.toMatch(/COMPLETED|REFUND_PENDING|REQUIRED/);
    const approve = within(detail).getByTestId('approve-correction');
    expect(approve).toBeDisabled();
    expect(within(detail).getByTestId('reject-correction')).toBeDisabled();
    expect(within(detail).queryByRole('button', { name: 'Resolve case' })).not.toBeInTheDocument();
    await userEvent.type(within(detail).getByLabelText(/^Note/), 'Checked the photos with the seller');
    await userEvent.click(approve);
    expect(
      await within(detail).findByText(/this correction is out of date and nothing was applied/),
    ).toBeInTheDocument();
    expect(calls.filter((c) => c.key === `GET ${LIST}/x2`)).toHaveLength(2);
    const [sent] = calls.filter((c) => c.key === `POST ${LIST}/x2/actions`);
    expect(sent && body(sent.init)).toEqual({
      expectedVersion: 5,
      action: 'APPROVE_CORRECTION',
      note: 'Checked the photos with the seller',
    });
    expect(sent && header(sent.init, 'X-CSRF-Token')).toBe('c3');
  });

  it('asks for the authenticator code before rejecting a correction', async () => {
    const { fetchImpl } = backend({
      [`GET ${LIST}`]: () => json({ items: [SUMMARY] }),
      [`GET ${LIST}/x2`]: () => json(CORRECTION_CASE),
      [`POST ${LIST}/x2/actions`]: () => problem(403, 'MFA_STEP_UP_REQUIRED'),
    });
    await renderAt('/escalations', fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: 'Open' }));
    const detail = await screen.findByRole('region', { name: 'TC-ABCD2345 · Financial correction' });
    await userEvent.type(within(detail).getByLabelText(/^Note/), 'Not supported by evidence');
    await userEvent.click(within(detail).getByTestId('reject-correction'));
    expect(
      await screen.findByRole('heading', { name: 'Confirm with your authenticator code to continue' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Reject correction: TC-ABCD2345')).toBeInTheDocument();
  });

  it('shows a declined faulty-product claim with its resolutions and filters the queue by the new kinds', async () => {
    const claim = {
      ...CORRECTION_CASE,
      escalationId: 'x3',
      kind: 'FAULT_CLAIM_DECLINED',
      reasonCode: 'SELLER_DECLINED',
      correction: undefined,
      allowedActions: ['ACKNOWLEDGE', 'NOTE', 'RESOLVE'],
      returnRequest: {
        returnId: 'r1',
        orderId: 'o1',
        orderReference: 'TC-ABCD2345',
        kind: 'FAULT_CLAIM',
        status: 'DECLINED',
        reasonCode: 'DEFECTIVE',
        basis: 'STANDARD_RULES',
        note: 'Seam split after one wash',
        decisionNote: 'Washed at the wrong temperature',
        items: [{ lineId: 'l1', productName: { en: 'Synthetic Shirt' }, quantity: 1 }],
        createdAt: '2026-12-26T01:00:00Z',
        decidedAt: '2026-12-26T02:00:00Z',
      },
    };
    const { fetchImpl } = backend({
      [`GET ${LIST}`]: () =>
        json({ items: [{ ...SUMMARY, escalationId: 'x3', kind: 'FAULT_CLAIM_DECLINED' }] }),
      [`GET ${LIST}/x3`]: () => json(claim),
    });
    await renderAt('/escalations', fetchImpl);
    await userEvent.selectOptions(await screen.findByLabelText('Kind'), 'FAULT_CLAIM_DECLINED');
    const urls = (fetchImpl.mock.calls as unknown as [RequestInfo | URL][]).map((c) => String(c[0]));
    await screen.findByText('TC-ABCD2345 · Faulty-product claim declined');
    expect(
      (fetchImpl.mock.calls as unknown as [RequestInfo | URL][])
        .map((c) => String(c[0]))
        .some((u) => u.includes('kind=FAULT_CLAIM_DECLINED')),
    ).toBe(true);
    expect(urls.length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const detail = await screen.findByRole('region', { name: 'TC-ABCD2345 · Faulty-product claim declined' });
    const declined = within(detail).getByTestId('declined-claim');
    expect(declined).toHaveTextContent('Seam split after one wash');
    expect(declined).toHaveTextContent('Washed at the wrong temperature');
    expect(declined).toHaveTextContent('Synthetic Shirt');
    expect(declined).toHaveTextContent('StatusDeclined');
    const select = within(detail).getByLabelText('Resolution');
    const values = Array.from((select as HTMLSelectElement).options).map((o) => o.value);
    expect(values).toEqual(['', 'REFERRED_TO_SUPPORT', 'NO_FURTHER_ACTION']);
    expect(within(detail).queryByTestId('correction-decisions')).not.toBeInTheDocument();
  });
});
