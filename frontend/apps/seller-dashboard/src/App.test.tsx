import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { routes } from './router';
import { resources } from './locales';

type Handler = (body: unknown, init: RequestInit) => Response;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const problem = (status: number, code: string) =>
  new Response(JSON.stringify({ type: 'urn:x', title: 'x', status, code, correlationId: 'corr-1' }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });

const ACCOUNT = {
  sellerId: '0190a0b0-0000-7000-8000-000000000001',
  username: 'dara.shop',
  recoveryEmailMasked: 'd***@example.test',
  recoveryEmailVerified: false,
  verification: 'NOT_SUBMITTED',
  restriction: 'ACTIVE',
  telegramVerified: false,
  phoneVerified: false,
};
const ACTIVE = {
  state: 'ACTIVE',
  sellerId: '0190a0b0-0000-7000-8000-000000000001',
  username: 'dara.shop',
  emailVerified: false,
  idleExpiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
  csrfToken: 'csrf-active',
  remembered: false,
};

/** A fake backend keyed by "METHOD /path"; records every request. */
function backend(routes: Record<string, Handler>) {
  const calls: { key: string; init: RequestInit }[] = [];
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const key = `${init.method ?? 'GET'} ${url.pathname.replace('/api/v1', '')}`;
    calls.push({ key, init });
    const handler = routes[key];
    if (!handler) return json({ maintenanceScheduled: false });
    return handler(init.body ? JSON.parse(String(init.body)) : undefined, init);
  });
  return { fetchImpl, calls };
}

async function renderAt(path: string, fetchImpl: typeof fetch) {
  vi.stubGlobal('fetch', fetchImpl);
  const i18n = await createI18n('en', resources);
  render(
    <I18nextProvider i18n={i18n}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </I18nextProvider>,
  );
}

const header = (init: RequestInit, name: string) => (init.headers as Record<string, string>)[name];

describe('seller-dashboard authentication', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows sign-in for anonymous visitors and signs in with the CSRF token from the session state', async () => {
    const { fetchImpl, calls } = backend({
      'GET /seller/auth/session': () => json({ state: 'ANONYMOUS', csrfToken: 'csrf-anon' }),
      'POST /seller/auth/login': () => json(ACTIVE),
    });
    await renderAt('/', fetchImpl);
    expect(
      await screen.findByRole('heading', { name: 'Sign in to your seller account' }),
    ).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Username'), 'dara.shop');
    await userEvent.type(screen.getByLabelText('Password'), 'lantern orbit cashew 2026');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Welcome, dara.shop' })).toBeInTheDocument();
    const login = calls.find((c) => c.key === 'POST /seller/auth/login');
    expect(login && header(login.init, 'X-CSRF-Token')).toBe('csrf-anon');
    expect(login?.init.credentials).toBe('same-origin');
    expect(screen.getAllByText('dara.shop').length).toBeGreaterThan(0);
    // nothing credential-like is persisted in browser storage
    expect(JSON.stringify({ ...localStorage })).not.toContain('csrf');
    expect(sessionStorage.length).toBe(0);
  });

  it('shows generic, localized sign-in failures and throttling waits', async () => {
    let attempt = 0;
    const { fetchImpl } = backend({
      'GET /seller/auth/session': () => json({ state: 'ANONYMOUS', csrfToken: 'c' }),
      'POST /seller/auth/login': () => {
        attempt += 1;
        if (attempt === 1) return problem(401, 'AUTHENTICATION_FAILED');
        const r = problem(429, 'RATE_LIMITED');
        r.headers.set('Retry-After', '600');
        return r;
      },
    });
    await renderAt('/', fetchImpl);
    await userEvent.type(await screen.findByLabelText('Username'), 'x');
    await userEvent.type(screen.getByLabelText('Password'), 'y');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('The username or password is incorrect.')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveValue('');
    await userEvent.type(screen.getByLabelText('Password'), 'y');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(
      await screen.findByText('Too many attempts. Try again in about 10 minute(s).'),
    ).toBeInTheDocument();
  });

  it('shows the lock screen for a locked session and unlocks with the password', async () => {
    const { fetchImpl, calls } = backend({
      'GET /seller/auth/session': () =>
        json({ state: 'LOCKED', username: 'dara.shop', csrfToken: 'csrf-lock' }),
      'POST /seller/auth/session/unlock': () => json(ACTIVE),
      'GET /seller/account': () => json(ACCOUNT),
      'GET /seller/auth/sessions': () => json({ items: [] }),
    });
    await renderAt('/settings/security', fetchImpl);
    expect(await screen.findByRole('heading', { name: 'Session locked' })).toBeInTheDocument();
    expect(screen.getByText(/session for dara.shop was locked/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Password'), 'lantern orbit cashew 2026');
    await userEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    // Back on the page the seller was on.
    expect(await screen.findByRole('heading', { level: 1, name: 'Account security' })).toBeInTheDocument();
    const unlock = calls.find((c) => c.key === 'POST /seller/auth/session/unlock');
    expect(unlock && header(unlock.init, 'X-CSRF-Token')).toBe('csrf-lock');
  });

  it('locks the dashboard when the server reports SESSION_LOCKED', async () => {
    let locked = false;
    const { fetchImpl } = backend({
      'GET /seller/auth/session': () =>
        json(locked ? { state: 'LOCKED', username: 'dara.shop', csrfToken: 'c2' } : ACTIVE),
      'GET /seller/account': () => {
        locked = true;
        return problem(401, 'SESSION_LOCKED');
      },
      'GET /seller/auth/sessions': () => json({ items: [] }),
    });
    await renderAt('/settings/security', fetchImpl);
    expect(await screen.findByRole('heading', { name: 'Session locked' })).toBeInTheDocument();
  });

  it('asks for the password when a change needs recent re-authentication, then retries', async () => {
    let reauthenticated = false;
    const { fetchImpl, calls } = backend({
      'GET /seller/auth/session': () => json(ACTIVE),
      'GET /seller/account': () =>
        json({
          sellerId: ACTIVE.sellerId,
          username: 'dara.shop',
          recoveryEmailMasked: 'd***@example.test',
          recoveryEmailVerified: true,
          verification: 'NOT_SUBMITTED',
          restriction: 'ACTIVE',
          telegramVerified: false,
          phoneVerified: false,
        }),
      'GET /seller/auth/sessions': () =>
        json({
          items: [
            {
              sessionId: 's1',
              createdAt: '2026-12-18T01:00:00Z',
              lastActivityAt: '2026-12-18T01:00:00Z',
              remembered: false,
              current: true,
              deviceLabel: 'Chrome on Android',
            },
          ],
        }),
      'POST /seller/account/password': () =>
        reauthenticated ? new Response(null, { status: 204 }) : problem(403, 'REAUTHENTICATION_REQUIRED'),
      'POST /seller/auth/reauthentication': () => {
        reauthenticated = true;
        return json({ ...ACTIVE, state: 'REAUTHENTICATED' });
      },
    });
    await renderAt('/settings/security', fetchImpl);
    expect(await screen.findByText('Chrome on Android')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Current password'), 'lantern orbit cashew 2026');
    await userEvent.type(screen.getByLabelText('New password'), 'violet harbor quartz 77');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    const dialog = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    expect(dialog).toBeInTheDocument();
    await userEvent.type(screen.getAllByLabelText('Password')[0] as HTMLElement, 'lantern orbit cashew 2026');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText(/Your password was changed/)).toBeInTheDocument();
    expect(calls.filter((c) => c.key === 'POST /seller/account/password')).toHaveLength(2);
  });

  it('moves focus into the re-authentication dialog and closes it with Escape (A7)', async () => {
    const { fetchImpl, calls } = backend({
      'GET /seller/auth/session': () => json(ACTIVE),
      'GET /seller/account': () =>
        json({
          sellerId: ACTIVE.sellerId,
          username: 'dara.shop',
          recoveryEmailMasked: 'd***@example.test',
          recoveryEmailVerified: true,
          verification: 'NOT_SUBMITTED',
          restriction: 'ACTIVE',
          telegramVerified: false,
          phoneVerified: false,
        }),
      'GET /seller/auth/sessions': () => json({ items: [] }),
      'POST /seller/account/password': () => problem(403, 'REAUTHENTICATION_REQUIRED'),
    });
    await renderAt('/settings/security', fetchImpl);
    await userEvent.type(await screen.findByLabelText('Current password'), 'lantern orbit cashew 2026');
    await userEvent.type(screen.getByLabelText('New password'), 'violet harbor quartz 77');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    const dialog = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    expect(document.activeElement).toHaveAttribute('type', 'password');
    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Confirm it is you' })).not.toBeInTheDocument(),
    );
    expect(calls.filter((c) => c.key === 'POST /seller/auth/reauthentication')).toHaveLength(0);
  });

  it('reads the reset token from the URL fragment, removes it from the address bar and posts it', async () => {
    window.history.replaceState(null, '', '/reset-password#token=' + 'a'.repeat(43));
    const { fetchImpl, calls } = backend({
      'GET /seller/auth/session': () => json({ state: 'ANONYMOUS', csrfToken: 'c' }),
      'POST /seller/auth/password-resets': () => new Response(null, { status: 204 }),
    });
    await renderAt('/reset-password', fetchImpl);
    await userEvent.type(await screen.findByLabelText('New password'), 'amber valley kite 19');
    expect(window.location.hash).toBe('');
    await userEvent.click(screen.getByRole('button', { name: 'Set new password' }));
    expect(await screen.findByText(/Your password was changed/)).toBeInTheDocument();
    const reset = calls.find((c) => c.key === 'POST /seller/auth/password-resets');
    expect(JSON.parse(String(reset?.init.body))).toEqual({
      token: 'a'.repeat(43),
      newPassword: 'amber valley kite 19',
    });
  });

  it('keeps the dashboard shell: navigation of built areas only and language switch', async () => {
    const { fetchImpl } = backend({
      'GET /seller/auth/session': () => json(ACTIVE),
      'GET /seller/account': () => json(ACCOUNT),
      'GET /seller/auth/sessions': () => json({ items: [] }),
      'GET /seller/stores': () => json({ items: [] }),
    });
    await renderAt('/', fetchImpl);
    expect(await screen.findByRole('heading', { name: 'Welcome, dara.shop' })).toBeInTheDocument();
    expect(await screen.findByText('Connected to TeleCart')).toBeInTheDocument();
    // Home lists only real next steps: no store yet, so the first step is creating one.
    expect(await screen.findByText('Create your first store')).toBeInTheDocument();
    expect(screen.getByText('Confirm your recovery email')).toBeInTheDocument(); // real state, emailVerified=false
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    // Only destinations that work are offered; no "Soon" items (UX-10).
    expect(within(nav).queryByRole('link', { name: /Orders/ })).not.toBeInTheDocument();
    expect(within(nav).queryByText('Soon')).not.toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    await userEvent.click(within(nav).getByRole('link', { name: 'Security' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Account security' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Security' })).toHaveAttribute('aria-current', 'page');
    const toggle = screen.getByRole('button', { name: 'Menu' });
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'ខ្មែរ' }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'សុវត្ថិភាពគណនី' })).toBeInTheDocument(),
    );
    expect(within(nav).getByRole('link', { name: 'សុវត្ថិភាព' })).toBeInTheDocument();
  });

  it('offers a retry when the service cannot be reached', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('offline');
    });
    await renderAt('/', fetchImpl as unknown as typeof fetch);
    expect(await screen.findByText('The TeleCart service cannot be reached right now.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('lets the seller reveal the password and shows live password requirements', async () => {
    const { fetchImpl } = backend({
      'GET /seller/auth/session': () => json({ state: 'ANONYMOUS', csrfToken: 'c' }),
    });
    await renderAt('/register', fetchImpl);
    const password = await screen.findByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.type(screen.getByLabelText('Username'), 'dara.shop');
    await userEvent.type(password, 'short');
    const length = screen.getByText(/At least 15 characters/).closest('li');
    expect(length).toHaveAttribute('data-met', 'false');
    await userEvent.type(password, ' but now long enough');
    expect(length).toHaveAttribute('data-met', 'true');
    expect(screen.getByRole('button', { name: 'Create account' })).toBeDisabled();
    await userEvent.click(screen.getByLabelText(/I accept the TeleCart seller terms/));
    expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled();
  });

  it('keyboard users reach the sign-in fields and action in order', async () => {
    const { fetchImpl } = backend({
      'GET /seller/auth/session': () => json({ state: 'ANONYMOUS', csrfToken: 'c' }),
    });
    await renderAt('/', fetchImpl);
    await screen.findByLabelText('Username');
    await userEvent.tab(); // language switcher
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByLabelText('Username')).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByLabelText('Password')).toHaveFocus();
  });
});
