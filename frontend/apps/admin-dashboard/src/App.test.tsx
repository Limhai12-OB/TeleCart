import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from './App';
import { resources } from './locales';

vi.mock('qrcode', () => ({ default: { toDataURL: vi.fn(async () => 'data:image/png;base64,AAAA') } }));

type Handler = (body: unknown) => Response;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const problem = (status: number, code: string) =>
  new Response(JSON.stringify({ type: 'urn:x', title: 'x', status, code }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });

function backend(routes: Record<string, Handler>) {
  const calls: { key: string; init: RequestInit }[] = [];
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${new URL(String(input), 'http://localhost').pathname.replace('/api/v1', '')}`;
    calls.push({ key, init });
    const handler = routes[key];
    return handler
      ? handler(init.body ? JSON.parse(String(init.body)) : undefined)
      : json({ maintenanceScheduled: false });
  });
  return { fetchImpl, calls };
}

async function renderApp(fetchImpl: typeof fetch, path = '/') {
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

const ACTIVE = {
  state: 'ACTIVE',
  administratorId: 'a1',
  username: 'ops.admin',
  csrfToken: 'c3',
  recoveryCodesRemaining: 10,
};
const CODES = Array.from(
  { length: 10 },
  (_, i) => `ABCD-EFGH-IJKL-MN${String.fromCharCode(65 + i)}${(i % 8) + 2}`,
);

describe('admin-dashboard authentication', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('requires MFA enrolment for a provisioned administrator and shows recovery codes once', async () => {
    const { fetchImpl, calls } = backend({
      'GET /admin/auth/session': () => json({ state: 'ANONYMOUS', csrfToken: 'c1' }),
      'POST /admin/auth/login': () =>
        json({ state: 'MFA_ENROLMENT_REQUIRED', username: 'ops.admin', csrfToken: 'c1' }),
      'POST /admin/auth/mfa-enrolment': () =>
        json({
          otpauthUri:
            'otpauth://totp/TeleCart%3Aops.admin?secret=JBSWY3DPEHPK3PXP&issuer=TeleCart&algorithm=SHA1&digits=6&period=30',
          expiresAt: '2026-12-18T02:00:00Z',
        }),
      'POST /admin/auth/mfa-enrolment/confirmation': () => json({ ...ACTIVE, recoveryCodes: CODES }),
    });
    await renderApp(fetchImpl);
    expect(
      await screen.findByText('Administrator accounts are created only by the platform operator.'),
    ).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Username'), 'ops.admin');
    await userEvent.type(screen.getByLabelText('Password'), 'granite meadow signal 4040');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(
      await screen.findByRole('img', { name: 'QR code for your authenticator app' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Setup key')).toHaveTextContent('JBSW Y3DP EHPK 3PXP');
    await userEvent.type(screen.getByLabelText('6-digit code from your authenticator app'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm and continue' }));
    expect(await screen.findByRole('heading', { name: 'Save your recovery codes' })).toBeInTheDocument();
    expect(document.querySelectorAll('.auth-codes li')).toHaveLength(10);
    expect(screen.getByText('Shown only once')).toBeInTheDocument();
    const proceed = screen.getByRole('button', { name: 'Continue' });
    expect(proceed).toBeDisabled();
    await userEvent.click(screen.getByLabelText('I have stored these recovery codes safely'));
    await userEvent.click(proceed);
    expect(await screen.findByRole('heading', { name: /^Welcome/ })).toBeInTheDocument();
    expect(screen.queryByText(CODES[0] as string)).not.toBeInTheDocument();
    const confirm = calls.find((c) => c.key === 'POST /admin/auth/mfa-enrolment/confirmation');
    expect((confirm?.init.headers as Record<string, string>)['X-CSRF-Token']).toBe('c1');
  });

  it('asks for a TOTP or recovery code after the password and reports failures generically', async () => {
    let attempts = 0;
    const { fetchImpl } = backend({
      'GET /admin/auth/session': () =>
        json({ state: 'MFA_REQUIRED', username: 'ops.admin', csrfToken: 'c2' }),
      'POST /admin/auth/mfa-verification': () =>
        ++attempts === 1 ? problem(401, 'AUTHENTICATION_FAILED') : json(ACTIVE),
    });
    await renderApp(fetchImpl);
    const input = await screen.findByLabelText('Authenticator code or recovery code');
    await userEvent.type(input, '000000');
    await userEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('The sign-in details are incorrect.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Authenticator code or recovery code'), 'ABCD-EFGH-IJKL-MNOP');
    await userEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByRole('heading', { name: /^Welcome/ })).toBeInTheDocument();
  });

  it('requests an MFA step-up before regenerating recovery codes', async () => {
    let stepped = false;
    const { fetchImpl } = backend({
      'GET /admin/auth/session': () => json(ACTIVE),
      'POST /admin/auth/recovery-codes': () =>
        stepped ? json({ recoveryCodes: CODES }) : problem(403, 'MFA_STEP_UP_REQUIRED'),
      'POST /admin/auth/mfa-verification': () => {
        stepped = true;
        return json(ACTIVE);
      },
    });
    await renderApp(fetchImpl);
    await userEvent.click(await screen.findByRole('link', { name: /Security/ }));
    expect(screen.getByText('Unused recovery codes: 10')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create new recovery codes' }));
    expect(
      await screen.findByText('Confirm with your authenticator to create new codes'),
    ).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Authenticator code or recovery code'), '654321');
    await userEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByRole('heading', { name: 'Save your recovery codes' })).toBeInTheDocument();
  });

  it('keeps the dashboard shell for an active administrator', async () => {
    const { fetchImpl } = backend({ 'GET /admin/auth/session': () => json(ACTIVE) });
    await renderApp(fetchImpl);
    expect(await screen.findByRole('heading', { name: /^Welcome/ })).toBeInTheDocument();
    expect(await screen.findByText('Connected to TeleCart')).toBeInTheDocument();
    // Only built destinations: nothing planned, no audit, moderation or legal records (UX-10, OI-070).
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Overview', 'Seller verification', 'Sellers', 'Stores', 'Payment reviews', 'Security']);
    expect(within(nav).getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText('Soon')).not.toBeInTheDocument();
    // the honest scope statement stays (QA-D08)
    expect(
      screen.getByText('Early build. Orders and payments arrive in a later release.'),
    ).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Menu' });
    expect(toggle).toHaveAttribute('aria-controls', 'dash-nav');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(within(nav).getByRole('link', { name: 'Stores' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(screen.getByRole('button', { name: 'ខ្មែរ' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'ហាង' })).toBeInTheDocument();
  });

  it('uses the shared shell and names the build in every header (D-01, AUD-15)', async () => {
    const { fetchImpl } = backend({ 'GET /admin/auth/session': () => json(ACTIVE) });
    await renderApp(fetchImpl);
    await screen.findByRole('heading', { name: /^Welcome/ });
    expect(document.querySelector('.tc-shell')).toHaveAttribute('data-app', 'admin');
    expect(document.querySelector('.dash-shell')).toBeNull();
    const header = screen.getByRole('button', { name: 'Menu' }).closest('header') ?? document.body;
    // one row on phones: the language, account and sign-out controls live in the menu
    expect(within(header).getByText('Development build')).toBeInTheDocument();
    expect(within(header).queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument();
  });

  it('shows the sign-in page and requests no administrator data on any route when signed out', async () => {
    for (const path of ['/', '/verification', '/sellers', '/stores', '/payment-reviews', '/security']) {
      const { fetchImpl, calls } = backend({
        'GET /admin/auth/session': () => json({ state: 'ANONYMOUS', csrfToken: 'c1' }),
      });
      await renderApp(fetchImpl, path);
      expect(await screen.findByRole('heading', { name: 'Administrator sign-in' })).toBeInTheDocument();
      expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
      expect(calls.map((c) => c.key)).toEqual(['GET /admin/auth/session']);
      cleanup();
    }
  });

  it('keeps administrator data hidden until the authenticator step is done', async () => {
    const { fetchImpl, calls } = backend({
      'GET /admin/auth/session': () => json({ state: 'MFA_REQUIRED', username: 'ops.admin', csrfToken: 'c' }),
    });
    await renderApp(fetchImpl, '/sellers');
    expect(await screen.findByRole('heading', { name: 'Two-step verification' })).toBeInTheDocument();
    expect(calls.map((c) => c.key)).toEqual(['GET /admin/auth/session']);
  });

  it('shows one level-1 heading for an unknown address (AUD-21)', async () => {
    const { fetchImpl } = backend({ 'GET /admin/auth/session': () => json(ACTIVE) });
    await renderApp(fetchImpl, '/audit');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
  });

  it('shows that the password step is done and the authenticator step is current', async () => {
    const { fetchImpl } = backend({
      'GET /admin/auth/session': () => json({ state: 'MFA_REQUIRED', username: 'ops.admin', csrfToken: 'c' }),
    });
    await renderApp(fetchImpl);
    const steps = await screen.findByRole('list', { name: 'Sign-in progress' });
    const items = steps.querySelectorAll('li');
    expect(items[0]).toHaveAttribute('data-state', 'done');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(screen.queryByRole('heading', { name: /^Welcome/ })).not.toBeInTheDocument();
  });

  it('copies recovery codes only when the administrator asks', async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { fetchImpl } = backend({
      'GET /admin/auth/session': () =>
        json({ state: 'MFA_ENROLMENT_REQUIRED', username: 'ops.admin', csrfToken: 'c1' }),
      'POST /admin/auth/mfa-enrolment': () =>
        json({
          otpauthUri: 'otpauth://totp/TeleCart%3Aops?secret=JBSWY3DPEHPK3PXP&issuer=TeleCart',
          expiresAt: '2026-12-18T02:00:00Z',
        }),
      'POST /admin/auth/mfa-enrolment/confirmation': () => json({ ...ACTIVE, recoveryCodes: CODES }),
    });
    await renderApp(fetchImpl);
    await userEvent.type(await screen.findByLabelText('6-digit code from your authenticator app'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm and continue' }));
    await screen.findByRole('heading', { name: 'Save your recovery codes' });
    expect(writeText).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Copy all codes' }));
    expect(writeText).toHaveBeenCalledWith(CODES.join('\n'));
    expect(await screen.findByText('Copied')).toBeInTheDocument();
    expect(JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage })).not.toContain(
      CODES[0] as string,
    );
  });
});
