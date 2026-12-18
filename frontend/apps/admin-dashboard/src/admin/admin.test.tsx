import { render, screen, waitFor } from '@testing-library/react';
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

function backend(routes: Record<string, (init: RequestInit) => Response>) {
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
});
