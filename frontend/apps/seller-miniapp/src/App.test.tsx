import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from './App';
import { setAccessToken } from './api';
import { resources } from './locales';
import { SellerSessionProvider } from './session';

const environment = (startParam: string | null = null) =>
  ({
    insideTelegram: true,
    platform: 'tdesktop',
    version: '8.0',
    colorScheme: 'light',
    languageCode: 'en',
    startParam,
  }) as const;

type Handler = (method: string, path: string, init: RequestInit) => [number, unknown?];

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
  });

function server(handler: Handler) {
  const calls: { method: string; path: string; init: RequestInit }[] = [];
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const path = String(input).replace(/^.*\/api\/v1/, '');
    const method = init.method ?? 'GET';
    calls.push({ method, path, init });
    const [status, body] = handler(method, path, init);
    return json(status, body);
  });
  vi.stubGlobal('fetch', fetchImpl);
  return calls;
}

let launch = 0;
async function renderApp(initData: string | null, startParam: string | null = null, path = '/') {
  const i18n = await createI18n('en', resources);
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[path]}>
        <SellerSessionProvider initData={initData}>
          <App telegram={environment(startParam)} />
        </SellerSessionProvider>
      </MemoryRouter>
    </I18nextProvider>,
  );
}
// Each test uses its own synthetic launch data (the provider shares one request per launch).
const nextLaunch = () => `query_id=synthetic-${++launch}&hash=00`;

const signedIn = {
  state: 'SIGNED_IN',
  accessToken: 'synthetic-access-token-0000000000000000000000',
  expiresAt: '2026-12-21T12:00:00Z',
  idleTimeoutSeconds: 1800,
  sellerId: '00000000-0000-4000-8000-000000000001',
};
const notLinked = {
  state: 'NOT_LINKED',
  enrolmentTicket: 'synthetic-ticket-000000000000000000000000000',
  enrolmentTicketExpiresAt: '2026-12-21T12:10:00Z',
};
const identity = {
  sellerId: signedIn.sellerId,
  passwordSet: false,
  recoveryEmailVerified: false,
  restriction: 'ACTIVE',
  verificationStatus: 'NOT_SUBMITTED',
  telegramVerified: true,
  phoneVerified: false,
};
const quotas = { stores: { counted: 0, limit: 3, overrideApplied: false } };

function home(method: string, path: string): [number, unknown?] {
  if (path === '/seller/stores') return [200, { items: [] }];
  if (path === '/seller/account/identity') return [200, identity];
  if (path === '/seller/quotas') return [200, quotas];
  if (method === 'DELETE' && path === '/seller/telegram-auth/session') return [204];
  return [404, { status: 404, code: 'NOT_FOUND' }];
}

describe('seller mini app', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
  });

  it('asks to open the app from Telegram when there is no launch data, and calls nothing', async () => {
    const calls = server(() => [500]);
    await renderApp(null);
    expect(screen.getByText('Open this app from Telegram')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('signs in with launch data and shows only real account data, with bearer and no cookies', async () => {
    const calls = server((method, path) =>
      path === '/seller/telegram-auth/sessions' ? [201, signedIn] : home(method, path),
    );
    await renderApp(nextLaunch());
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Create your first store' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Create a store' })).toHaveAttribute(
      'href',
      '/stores/new',
    );
    expect(await screen.findByText(/Confirm a recovery email/)).toBeInTheDocument();
    expect(screen.queryByText(/next update/)).not.toBeInTheDocument();

    const start = calls.find((c) => c.path === '/seller/telegram-auth/sessions');
    expect(start?.method).toBe('POST');
    expect(start?.init.credentials).toBe('omit');
    expect(new Headers(start?.init.headers).get('Authorization')).toBeNull();
    const stores = calls.find((c) => c.path === '/seller/stores');
    expect(new Headers(stores?.init.headers).get('Authorization')).toBe(`Bearer ${signedIn.accessToken}`);
    expect(new Headers(stores?.init.headers).get('X-CSRF-Token')).toBeNull();
    expect(stores?.init.credentials).toBe('omit');
    // The credential is never stored in the browser.
    expect(JSON.stringify({ ...localStorage })).not.toContain(signedIn.accessToken);
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(signedIn.accessToken);
    expect(document.cookie).not.toContain(signedIn.accessToken);
  });

  it('offers a new account or linking for an unlinked Telegram account and registers with the terms', async () => {
    const user = userEvent.setup();
    const calls = server((method, path) => {
      if (path === '/seller/telegram-auth/sessions') return [200, notLinked];
      if (path === '/seller/telegram-auth/registrations') return [201, signedIn];
      return home(method, path);
    });
    await renderApp(nextLaunch());
    expect(await screen.findByRole('heading', { level: 1, name: 'Sell with TeleCart' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Create my seller account' }));
    expect(await screen.findByText('Accept the terms to continue.')).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/seller/telegram-auth/registrations')).toBe(false);

    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Create my seller account' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Create your first store' }),
    ).toBeInTheDocument();
    const body = JSON.parse(
      String(calls.find((c) => c.path === '/seller/telegram-auth/registrations')?.init.body),
    );
    expect(body).toEqual({
      enrolmentTicket: notLinked.enrolmentTicket,
      acceptedTermsVersion: 'provisional-2026-12',
    });
  });

  it('connects an existing account with its password and shows a wrong password without leaving the form', async () => {
    const user = userEvent.setup();
    let attempts = 0;
    const calls = server((method, path) => {
      if (path === '/seller/telegram-auth/sessions') return [200, notLinked];
      if (path === '/seller/telegram-auth/account-links') {
        attempts += 1;
        return attempts === 1 ? [401, { status: 401, code: 'AUTHENTICATION_FAILED' }] : [201, signedIn];
      }
      return home(method, path);
    });
    await renderApp(nextLaunch());
    await user.click(await screen.findByRole('button', { name: 'I already have an account' }));
    await user.type(screen.getByLabelText(/Username/), 'synthetic_seller');
    await user.type(screen.getByLabelText(/^Password/), 'wrong-password-1');
    await user.click(screen.getByRole('button', { name: 'Connect my account' }));
    expect(await screen.findByText('The username or password is incorrect.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password/)).toHaveValue('');

    await user.type(screen.getByLabelText(/^Password/), 'correct-password-1');
    await user.click(screen.getByRole('button', { name: 'Connect my account' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Create your first store' }),
    ).toBeInTheDocument();
    const last = calls.filter((c) => c.path === '/seller/telegram-auth/account-links').at(-1);
    expect(JSON.parse(String(last?.init.body))).toMatchObject({ username: 'synthetic_seller' });
  });

  it('asks to reopen the app when the launch data is refused, and never resends it', async () => {
    const calls = server(() => [401, { status: 401, code: 'TELEGRAM_INIT_DATA_INVALID' }]);
    await renderApp(nextLaunch());
    expect(await screen.findByText('Your session has ended')).toBeInTheDocument();
    expect(calls.filter((c) => c.path === '/seller/telegram-auth/sessions')).toHaveLength(1);
  });

  it('ends the session when a request answers 401', async () => {
    server((method, path) => {
      if (path === '/seller/telegram-auth/sessions') return [201, signedIn];
      if (path === '/seller/stores') return [401, { status: 401, code: 'AUTHENTICATION_REQUIRED' }];
      return home(method, path);
    });
    await renderApp(nextLaunch());
    expect(await screen.findByText('Your session has ended')).toBeInTheDocument();
  });

  it('offers a retry only when the server could not be reached', async () => {
    const user = userEvent.setup();
    let down = true;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
        if (down) throw new TypeError('Failed to fetch');
        const path = String(input).replace(/^.*\/api\/v1/, '');
        if (path === '/seller/telegram-auth/sessions') return json(201, signedIn);
        const [status, body] = home(init.method ?? 'GET', path);
        return json(status, body);
      }),
    );
    await renderApp(nextLaunch());
    expect(await screen.findByText('No connection')).toBeInTheDocument();
    down = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Create your first store' }),
    ).toBeInTheDocument();
  });

  it('opens an allowlisted start screen and ignores unknown start values', async () => {
    server((method, path) =>
      path === '/seller/telegram-auth/sessions' ? [201, signedIn] : home(method, path),
    );
    await renderApp(nextLaunch(), 'account');
    expect(await screen.findByRole('heading', { level: 1, name: 'Account' })).toBeInTheDocument();
  });

  it('opens home for a start value that is not allowlisted', async () => {
    server((method, path) =>
      path === '/seller/telegram-auth/sessions' ? [201, signedIn] : home(method, path),
    );
    await renderApp(nextLaunch(), 'admin');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Create your first store' }),
    ).toBeInTheDocument();
  });

  it('signs out on the server and forgets the credential', async () => {
    const user = userEvent.setup();
    const calls = server((method, path) =>
      path === '/seller/telegram-auth/sessions' ? [201, signedIn] : home(method, path),
    );
    await renderApp(nextLaunch(), 'account');
    await user.click(await screen.findByRole('button', { name: 'Sign out of the seller app' }));
    expect(await screen.findByText('You signed out')).toBeInTheDocument();
    await waitFor(() =>
      expect(calls.some((c) => c.method === 'DELETE' && c.path === '/seller/telegram-auth/session')).toBe(
        true,
      ),
    );
  });
});
