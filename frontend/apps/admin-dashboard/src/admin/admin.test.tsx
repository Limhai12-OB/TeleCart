import { render, screen, waitFor, within } from '@testing-library/react';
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
const REVIEW = {
  reviewId: 'r1',
  storeId: 's1',
  method: 'BANK_TRANSFER',
  status: 'FLAGGED',
  flaggedAt: '2026-12-18T03:00:00Z',
  flagReasons: ['OWNERSHIP_VERIFICATION_REQUIRED', 'ACCOUNT_HOLDER_CHANGED'],
};
const DETAIL = {
  ...REVIEW,
  detail: {
    storeName: 'Synthetic Shop',
    accountName: 'SOK DARA',
    bankName: 'Synthetic Bank',
    accountNumberMasked: '•••• 2333',
    evidence: [
      {
        evidenceId: 'e1',
        contentType: 'application/pdf',
        bytes: 1200,
        scanStatus: 'NOT_SCANNED',
        url: '/api/v1/admin/evidence-files/tok',
        expiresAt: '2026-12-18T03:05:00Z',
      },
    ],
  },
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

async function renderAt(path: string, fetchImpl: typeof fetch) {
  vi.stubGlobal('fetch', fetchImpl);
  const i18n = await createI18n('en', resources);
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe('administrator payment reviews (IM2)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows evidence links and asks for a fresh authenticator code before deciding', async () => {
    let attempts = 0;
    const { fetchImpl, calls } = backend({
      'GET /admin/payment-configuration-reviews': () => json({ items: [REVIEW] }),
      'GET /admin/payment-configuration-reviews/r1': () => json(DETAIL),
      'POST /admin/payment-configuration-reviews/r1/decision': () =>
        ++attempts === 1 ? problem(403, 'MFA_STEP_UP_REQUIRED') : json({ ...REVIEW, status: 'VERIFIED' }),
    });
    await renderAt('/payment-reviews', fetchImpl);
    expect(await screen.findByText(/Account holder changed/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(await screen.findByText('SOK DARA')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open/ })).toHaveAttribute(
      'href',
      '/api/v1/admin/evidence-files/tok',
    );
    const verify = screen.getByRole('button', { name: 'Verify ownership' });
    expect(verify).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Reason/), 'Statement matches');
    await userEvent.click(verify);
    expect(
      await screen.findByRole('heading', { name: 'Confirm with your authenticator code to continue' }),
    ).toBeInTheDocument();
    const decision = calls.find((c) => c.key === 'POST /admin/payment-configuration-reviews/r1/decision');
    expect((decision?.init.headers as Record<string, string>)['Idempotency-Key']).toBeTruthy();
    // A7: focus moves to the authenticator code field of the step-up form.
    await waitFor(() => expect(document.activeElement?.tagName).toBe('INPUT'));
    expect(document.activeElement?.closest('form')).not.toBeNull();
  });

  it('closes a review whose details changed meanwhile and shows the current list', async () => {
    let replaced = false;
    const decision = 'POST /admin/payment-configuration-reviews/r1/decision';
    const { fetchImpl, calls } = backend({
      'GET /admin/payment-configuration-reviews': () =>
        json({ items: [replaced ? { ...REVIEW, reviewId: 'r2', method: 'KHQR' } : REVIEW] }),
      'GET /admin/payment-configuration-reviews/r1': () => json(DETAIL),
      [decision]: () => {
        replaced = true;
        return problem(404, 'NOT_FOUND');
      },
    });
    await renderAt('/payment-reviews', fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: 'Open' }));
    await userEvent.type(await screen.findByLabelText(/Reason/), 'Statement matches');
    await userEvent.click(screen.getByRole('button', { name: 'Verify ownership' }));
    expect(await screen.findByText(/details changed or this review is no longer open/)).toBeInTheDocument();
    expect(screen.queryByText('SOK DARA')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Verify ownership' })).not.toBeInTheDocument();
    expect(screen.getByText('KHQR')).toBeInTheDocument();
    expect(calls.filter((c) => c.key === decision)).toHaveLength(1);
  });

  it.each([
    ['KHQR', 1],
    ['BANK_TRANSFER', 0],
  ])('says that a KHQR image is not shown here: %s (S-3)', async (method, warnings) => {
    const { fetchImpl } = backend({
      'GET /admin/payment-configuration-reviews': () => json({ items: [{ ...REVIEW, method }] }),
      'GET /admin/payment-configuration-reviews/r1': () => json({ ...DETAIL, method }),
    });
    await renderAt('/payment-reviews', fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: 'Open' }));
    expect(await screen.findByText('SOK DARA')).toBeInTheDocument();
    expect(screen.queryAllByText('The KHQR image is not shown here')).toHaveLength(warnings);
  });
});

const SELLER = {
  sellerId: 'x1',
  username: 'sokha.crafts',
  verification: 'APPROVED',
  restriction: 'ACTIVE',
  storeCount: 2,
  createdAt: '2026-12-18T18:30:00Z', // 19 December in Phnom Penh
};
const tone = (text: string) => screen.getByText(text).className;

describe('administrator lists (Design System V2)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('opening another seller drops a decision that still waits for the authenticator code', async () => {
    const other = { ...SELLER, sellerId: 'x2', username: 'riel.market' };
    const { fetchImpl, calls } = backend({
      'GET /admin/sellers': () => json({ items: [SELLER, other] }),
      'POST /admin/sellers/x1/restriction-transitions': () => problem(403, 'MFA_STEP_UP_REQUIRED'),
    });
    await renderAt('/sellers', fetchImpl);
    const [openFirst, openSecond] = await screen.findAllByRole('button', { name: /Open/ });
    if (!openFirst || !openSecond) throw new Error('two sellers expected');
    await userEvent.click(openFirst);
    await userEvent.type(screen.getByLabelText(/Reason/), 'Policy');
    await userEvent.click(screen.getByRole('button', { name: 'Restrict' }));
    const stepUp = 'Confirm with your authenticator code to continue';
    expect(await screen.findByRole('heading', { name: stepUp })).toBeInTheDocument();
    await userEvent.click(openSecond);
    expect(screen.queryByRole('heading', { name: stepUp })).not.toBeInTheDocument();
    expect(calls.filter((c) => c.key.startsWith('POST /admin/sellers'))).toHaveLength(1);
  });

  const open = (button: HTMLElement | undefined) => {
    if (!button) throw new Error('an Open button is missing');
    return button;
  };
  /** An answer the test releases when it wants to. */
  function later() {
    let send: (r: Response) => void = () => undefined;
    const answer = new Promise<Response>((resolve) => (send = resolve));
    return { answer, send: (r: Response) => send(r) };
  }
  const other = { ...SELLER, sellerId: 'x2', username: 'riel.market' };
  const RESTRICT = 'POST /admin/sellers/x1/restriction-transitions';

  it('while a decision is sent nothing else can be opened or decided; the prompt names it', async () => {
    const slow = later();
    const { fetchImpl, calls } = backend({
      'GET /admin/sellers': () => json({ items: [SELLER, other] }),
      [RESTRICT]: () => slow.answer,
    });
    await renderAt('/sellers', fetchImpl);
    const [openFirst, openSecond] = await screen.findAllByRole('button', { name: /Open/ });
    await userEvent.click(open(openFirst));
    await userEvent.type(screen.getByLabelText(/Reason/), 'Policy');
    await userEvent.click(screen.getByRole('button', { name: 'Restrict' }));
    expect(openSecond).toBeDisabled();
    for (const name of [/lockdown/i, /Revoke/i, /limit/i])
      expect(screen.getByRole('button', { name })).toBeDisabled();
    await userEvent.click(open(openSecond));
    slow.send(problem(403, 'MFA_STEP_UP_REQUIRED'));
    expect(await screen.findByText('Restrict: sokha.crafts')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'sokha.crafts' })).toBeInTheDocument();
    expect(calls.filter((c) => c.init.method === 'POST')).toHaveLength(1);
  });

  it('a code still being checked when another seller is opened sends nothing', async () => {
    const check = later();
    const { fetchImpl, calls } = backend({
      'GET /admin/sellers': () => json({ items: [SELLER, other] }),
      [RESTRICT]: () => problem(403, 'MFA_STEP_UP_REQUIRED'),
      'POST /admin/auth/mfa-verification': () => check.answer,
    });
    await renderAt('/sellers', fetchImpl);
    const [openFirst, openSecond] = await screen.findAllByRole('button', { name: /Open/ });
    await userEvent.click(open(openFirst));
    await userEvent.type(screen.getByLabelText(/Reason/), 'Policy');
    await userEvent.click(screen.getByRole('button', { name: 'Restrict' }));
    const prompt = await screen.findByRole('region', { name: /authenticator code/ });
    await userEvent.type(within(prompt).getByRole('textbox'), '123456');
    await userEvent.click(within(prompt).getByRole('button', { name: 'Verify' }));
    await waitFor(() => expect(calls.some((c) => c.key.includes('mfa'))).toBe(true));
    await userEvent.click(open(openSecond));
    check.send(json(ACTIVE));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByRole('heading', { level: 2, name: 'riel.market' })).toBeInTheDocument();
    expect(calls.filter((c) => c.key === RESTRICT)).toHaveLength(1);
  });

  it('a correct code sends the named decision once more', async () => {
    let attempts = 0;
    const { fetchImpl, calls } = backend({
      'GET /admin/sellers': () => json({ items: [SELLER] }),
      [RESTRICT]: () =>
        ++attempts === 1
          ? problem(403, 'MFA_STEP_UP_REQUIRED')
          : json({ ...SELLER, restriction: 'RESTRICTED' }),
      'POST /admin/auth/mfa-verification': () => json(ACTIVE),
    });
    await renderAt('/sellers', fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: 'Open' }));
    await userEvent.type(screen.getByLabelText(/Reason/), 'Policy');
    await userEvent.click(screen.getByRole('button', { name: 'Restrict' }));
    const prompt = await screen.findByRole('region', { name: /authenticator code/ });
    await userEvent.type(within(prompt).getByRole('textbox'), '123456');
    await userEvent.click(within(prompt).getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('Seller updated.')).toBeInTheDocument();
    expect(calls.filter((c) => c.key === RESTRICT)).toHaveLength(2);
  });

  it('the reason is locked while a code is asked for, and Cancel gives it back', async () => {
    const { fetchImpl, calls } = backend({
      'GET /admin/sellers': () => json({ items: [SELLER] }),
      [RESTRICT]: () => problem(403, 'MFA_STEP_UP_REQUIRED'),
    });
    await renderAt('/sellers', fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: 'Open' }));
    const reason = screen.getByLabelText(/Reason/);
    await userEvent.type(reason, 'Policy');
    await userEvent.click(screen.getByRole('button', { name: 'Restrict' }));
    const prompt = await screen.findByRole('region', { name: /authenticator code/ });
    expect(reason).toBeDisabled();
    await userEvent.click(within(prompt).getByRole('button', { name: 'Cancel' }));
    expect(prompt).not.toBeInTheDocument();
    expect(reason).toBeEnabled();
    expect(reason).toHaveValue('Policy');
    expect(calls.filter((c) => c.key === RESTRICT)).toHaveLength(1);
  });

  it('a recorded decision is confirmed even when the list cannot be refreshed', async () => {
    let lists = 0;
    const { fetchImpl } = backend({
      'GET /admin/sellers': () =>
        ++lists === 1 ? json({ items: [SELLER] }) : problem(500, 'INTERNAL_ERROR'),
      [RESTRICT]: () => json({ ...SELLER, restriction: 'RESTRICTED' }),
    });
    await renderAt('/sellers', fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: 'Open' }));
    await userEvent.type(screen.getByLabelText(/Reason/), 'Policy');
    await userEvent.click(screen.getByRole('button', { name: 'Restrict' }));
    expect(await screen.findByText('Seller updated.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('the store opened last is shown, whatever answer arrives last', async () => {
    const store = (storeId: string) => ({
      storeId,
      ownerSellerId: 'x1',
      name: `Store ${storeId}`,
      slug: storeId,
      status: 'PUBLISHED',
    });
    const slow = later();
    const { fetchImpl } = backend({
      'GET /admin/stores': () => json({ items: [store('a'), store('b')] }),
      'GET /admin/stores/a': () => slow.answer,
      'GET /admin/stores/b': () => json(store('b')),
    });
    await renderAt('/stores', fetchImpl);
    const [openA, openB] = await screen.findAllByRole('button', { name: /Open/ });
    await userEvent.click(open(openA));
    await userEvent.click(open(openB));
    expect(await screen.findByRole('heading', { level: 2, name: 'Store b' })).toBeInTheDocument();
    slow.send(json(store('a')));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByRole('heading', { level: 2, name: 'Store b' })).toBeInTheDocument();
  });

  it('overview counts come from the review queues; a failed queue shows no number (AUD-14)', async () => {
    const { fetchImpl, calls } = backend({
      'GET /admin/verification-submissions': () =>
        json({ items: [{ submissionId: 'v1' }, { submissionId: 'v2' }], nextCursor: 'more' }),
      'GET /admin/payment-configuration-reviews': () => problem(500, 'INTERNAL_ERROR'),
    });
    await renderAt('/', fetchImpl);
    await screen.findByRole('heading', { name: /^Welcome/ });
    const main = screen.getByRole('main');
    expect(await within(main).findByText('More than 2 waiting')).toBeInTheDocument();
    expect(await within(main).findByText(/Could not be loaded/)).toBeInTheDocument();
    expect(within(main).getByRole('link', { name: /Seller verification/ })).toHaveAttribute(
      'href',
      '/verification',
    );
    expect(within(main).getByRole('link', { name: /Payment reviews/ })).toHaveAttribute(
      'href',
      '/payment-reviews',
    );
    expect(calls.some((c) => c.init.method === 'POST')).toBe(false);
  });

  it('store statuses use the shared tones (AUD-13)', async () => {
    const store = (storeId: string, status: string) => ({
      storeId,
      ownerSellerId: 'x1',
      name: `Store ${storeId}`,
      slug: storeId,
      status,
    });
    const { fetchImpl } = backend({
      'GET /admin/stores': () =>
        json({
          items: [
            store('a', 'PUBLISHED'),
            store('b', 'PAUSED'),
            store('c', 'SUSPENDED'),
            store('d', 'DRAFT'),
          ],
        }),
    });
    await renderAt('/stores', fetchImpl);
    await screen.findByText('Published');
    expect(tone('Published')).toContain('tc-status--success');
    expect(tone('Paused')).toContain('tc-status--warning');
    expect(tone('Suspended')).toContain('tc-status--danger');
    expect(tone('Draft')).toContain('tc-status--neutral');
  });

  it('sellers show toned badges and day-first dates in Khmer (AUD-13, AUD-22)', async () => {
    const { fetchImpl } = backend({ 'GET /admin/sellers': () => json({ items: [SELLER] }) });
    await renderAt('/sellers', fetchImpl);
    expect(await screen.findByText('Active stores: 2 · since 19 Dec 2026')).toBeInTheDocument();
    expect(tone('Approved')).toContain('tc-status--success');
    await userEvent.click(screen.getByRole('button', { name: 'ខ្មែរ' }));
    expect(await screen.findByText(/19 ធ្នូ 2026/)).toBeInTheDocument();
    expect(screen.queryByText(/12\/19\/2026/)).not.toBeInTheDocument();
  });

  it('opens a seller beside the list, moves focus to the details and requires a reason', async () => {
    const { fetchImpl, calls } = backend({
      'GET /admin/sellers': () => json({ items: [SELLER] }),
      'POST /admin/sellers/x1/restriction-transitions': () => json({ ...SELLER, restriction: 'RESTRICTED' }),
    });
    await renderAt('/sellers', fetchImpl);
    const openButton = await screen.findByRole('button', { name: 'Open' });
    await userEvent.click(openButton);
    expect(screen.getByRole('heading', { level: 2, name: 'sokha.crafts' })).toHaveFocus();
    expect(openButton).toHaveAttribute('aria-current', 'true');
    const restrict = screen.getByRole('button', { name: 'Restrict' });
    expect(restrict).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Reason/), 'Policy check');
    await userEvent.click(restrict);
    expect(await screen.findByText('Seller updated.')).toBeInTheDocument();
    const sent = calls.find((c) => c.key === 'POST /admin/sellers/x1/restriction-transitions');
    expect(JSON.parse(String(sent?.init.body))).toEqual({ action: 'RESTRICT', reason: 'Policy check' });
  });

  it('a failed list explains the problem and can be retried', async () => {
    let attempts = 0;
    const { fetchImpl } = backend({
      'GET /admin/stores': () => (++attempts === 1 ? problem(500, 'INTERNAL_ERROR') : json({ items: [] })),
    });
    await renderAt('/stores', fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No stores found')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('approving a verification sends the decision and refreshes the queue', async () => {
    const submission = {
      submissionId: 'v1',
      sellerId: 'x1',
      username: 'sokha.crafts',
      status: 'PENDING_REVIEW',
      submittedAt: '2026-12-18T03:00:00Z',
      telegramVerifiedAt: '2026-12-18T02:00:00Z',
      phoneMasked: '+855•••678',
    };
    let decided = false;
    const { fetchImpl, calls } = backend({
      'GET /admin/verification-submissions': () => json({ items: decided ? [] : [submission] }),
      'POST /admin/verification-submissions/v1/decision': () => {
        decided = true;
        return json({ ...submission, status: 'APPROVED' });
      },
    });
    await renderAt('/verification', fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: 'Open' }));
    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByText('Decision recorded.')).toBeInTheDocument();
    expect(screen.getByText('Approved', { selector: 'dd' })).toBeInTheDocument();
    expect(screen.getByText('Nothing to review')).toBeInTheDocument();
    const sent = calls.find((c) => c.key === 'POST /admin/verification-submissions/v1/decision');
    expect((sent?.init.headers as Record<string, string>)['Idempotency-Key']).toBeTruthy();
  });
});
