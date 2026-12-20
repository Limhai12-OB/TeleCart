import { StrictMode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from '../App';
import { resources } from '../locales';
import { CustomerProvider } from './CustomerProvider';

const inside = {
  insideTelegram: true,
  platform: 'android',
  version: '10.1',
  colorScheme: 'light',
  languageCode: 'en',
  startParam: null, // opened without a store: home, where the identity card lives (AUD-17)
} as const;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const refused = (code: string) =>
  new Response(JSON.stringify({ type: 'urn:x', title: 'x', status: 401, code }), {
    status: 401,
    headers: { 'Content-Type': 'application/problem+json' },
  });

function backend(sessionResponse: () => Response) {
  const calls: { key: string; init: RequestInit }[] = [];
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${new URL(String(input), 'http://localhost').pathname.replace('/api/v1', '')}`;
    calls.push({ key, init });
    if (key === 'POST /customer/auth/telegram-sessions') return sessionResponse();
    if (key === 'PATCH /customer/me/preferences')
      return json({
        customerId: 'c1',
        displayName: 'Dara',
        language: JSON.parse(String(init.body)).language,
      });
    return json({ maintenanceScheduled: false });
  });
  return { fetchImpl, calls };
}

async function renderWith(
  initData: string | null,
  fetchImpl: typeof fetch,
  startParam: string | null = null,
) {
  vi.stubGlobal('fetch', fetchImpl);
  const i18n = await createI18n('en', resources);
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <CustomerProvider initData={initData} startParam="demo-store">
          <App telegram={{ ...inside, startParam }} />
        </CustomerProvider>
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe('customer Telegram sign-in', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends only the raw initData, keeps the token in memory and saves the language preference', async () => {
    const { fetchImpl, calls } = backend(() =>
      json(
        {
          accessToken: 'secret-token-value',
          expiresAt: '2026-12-19T00:00:00Z',
          customer: { customerId: 'c1', displayName: 'Dara', language: 'en' },
        },
        201,
      ),
    );
    await renderWith('auth_date=1&user=%7B%7D&hash=abc', fetchImpl);
    expect(await screen.findByRole('heading', { name: 'Hi, Dara' })).toBeInTheDocument();
    expect(screen.getByText('Verified with Telegram')).toBeInTheDocument();
    const create = calls.find((c) => c.key === 'POST /customer/auth/telegram-sessions');
    expect(JSON.parse(String(create?.init.body))).toEqual({
      initData: 'auth_date=1&user=%7B%7D&hash=abc',
      storeSlug: 'demo-store',
    });
    expect(JSON.stringify({ ...localStorage })).not.toContain('secret-token-value');
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('secret-token-value');
    expect(document.cookie).not.toContain('secret-token-value');
    await userEvent.click(screen.getByRole('button', { name: 'ខ្មែរ' }));
    await waitFor(() => expect(calls.some((c) => c.key === 'PATCH /customer/me/preferences')).toBe(true));
    const patch = calls.find((c) => c.key === 'PATCH /customer/me/preferences');
    expect((patch?.init.headers as Record<string, string>).Authorization).toBe('Bearer secret-token-value');
    expect((patch?.init.headers as Record<string, string>)['X-CSRF-Token']).toBeUndefined();
  });

  it('explains how to recover when Telegram data is expired or replayed', async () => {
    const { fetchImpl } = backend(
      () =>
        new Response(
          JSON.stringify({ type: 'urn:x', title: 'x', status: 401, code: 'TELEGRAM_INIT_DATA_REPLAYED' }),
          {
            status: 401,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        ),
    );
    await renderWith('auth_date=1&hash=abc', fetchImpl);
    expect(await screen.findByRole('alert')).toHaveTextContent('Please reopen TeleCart');
    expect(screen.getByText(/already used \(for example after reloading\)/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('stays a guest outside Telegram without calling the sign-in endpoint', async () => {
    const { fetchImpl, calls } = backend(() => json({}, 500));
    await renderWith(null, fetchImpl);
    expect(await screen.findByRole('heading', { name: 'Browsing as a guest' })).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /customer/auth/telegram-sessions')).toBe(false);
  });

  it('offers a retry after a network failure and sends one request per attempt even when effects run twice', async () => {
    let calls = 0;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const path = new URL(String(input), 'http://localhost').pathname;
      if (init.method === 'POST' && path.endsWith('/telegram-sessions')) {
        calls += 1;
        if (calls === 1) throw new TypeError('offline');
        return json(
          {
            accessToken: 't',
            expiresAt: '2026-12-19T00:00:00Z',
            customer: { customerId: 'c1', language: 'en' },
          },
          201,
        );
      }
      return json({ maintenanceScheduled: false });
    });
    vi.stubGlobal('fetch', fetchImpl);
    const i18n = await createI18n('en', resources);
    render(
      <StrictMode>
        <I18nextProvider i18n={i18n}>
          <MemoryRouter>
            <CustomerProvider initData="auth_date=2&hash=retry" startParam={null}>
              <App telegram={inside} />
            </CustomerProvider>
          </MemoryRouter>
        </I18nextProvider>
      </StrictMode>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('No connection to TeleCart');
    expect(calls).toBe(1); // StrictMode double effect did not send the payload twice
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it('shows a loading skeleton with an announced status while signing in', async () => {
    const pending = new Promise<Response>(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(() => pending),
    );
    const i18n = await createI18n('en', resources);
    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <CustomerProvider initData="auth_date=3&hash=pending" startParam={null}>
            <App telegram={inside} />
          </CustomerProvider>
        </MemoryRouter>
      </I18nextProvider>,
    );
    expect(screen.getByText('Signing in with Telegram…')).toHaveAttribute('role', 'status');
    expect(screen.getByText('Signing in with Telegram…').closest('[aria-busy]')).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('trusts only the server for identity and never logs or stores the Telegram payload', async () => {
    const payload = 'auth_date=4&user=%7B%22first_name%22%3A%22Client+Claim%22%7D&hash=payload-marker';
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => undefined),
    );
    vi.stubGlobal('Telegram', {
      WebApp: { initData: payload, initDataUnsafe: { user: { first_name: 'Client Claim' } } },
    });
    const { fetchImpl, calls } = backend(() =>
      json(
        {
          accessToken: 'memory-only-token',
          expiresAt: '2026-12-19T00:00:00Z',
          customer: { customerId: 'c1', displayName: 'Server Name', language: 'en' },
        },
        201,
      ),
    );
    await renderWith(payload, fetchImpl);
    expect(await screen.findByRole('heading', { name: 'Hi, Server Name' })).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('Client Claim');
    const logged = JSON.stringify(spies.flatMap((s) => s.mock.calls));
    const stored = JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]);
    for (const secret of ['payload-marker', 'memory-only-token']) {
      expect(logged).not.toContain(secret);
      expect(stored).not.toContain(secret);
      expect(window.location.href).not.toContain(secret);
    }
    expect(
      calls.filter((c) => String(c.init.body ?? '').includes('payload-marker')).map((c) => c.key),
    ).toEqual(['POST /customer/auth/telegram-sessions']);
    spies.forEach((s) => s.mockRestore());
  });

  it('a refused payload leaves the customer a guest, whatever the client claims', async () => {
    const { fetchImpl } = backend(() => refused('TELEGRAM_INIT_DATA_INVALID'));
    await renderWith('auth_date=5&hash=forged', fetchImpl);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be verified');
    expect(screen.queryByText('Verified with Telegram')).not.toBeInTheDocument();
  });

  it('a store link opens the store once; the way home stays open and sign-in problems are shown', async () => {
    const { fetchImpl } = backend(() => refused('TELEGRAM_INIT_DATA_EXPIRED'));
    const answer = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
      String(input).includes('/public/stores/')
        ? json({ status: 404, code: 'NOT_FOUND', title: 'x' }, 404)
        : fetchImpl(input, init),
    );
    await renderWith('auth_date=6&hash=link', answer, 'demo-store');
    expect(await screen.findByRole('heading', { name: 'This store is not open yet' })).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in timed out');
    await userEvent.click(screen.getAllByRole('link', { name: 'Back to home' })[0] as HTMLElement);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Open a store link to start' }),
    ).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByRole('heading', { level: 1, name: 'Open a store link to start' })).toBeInTheDocument();
  });
});
