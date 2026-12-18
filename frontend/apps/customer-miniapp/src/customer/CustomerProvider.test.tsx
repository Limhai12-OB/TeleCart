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
  startParam: 'demo-store',
} as const;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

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

async function renderWith(initData: string | null, fetchImpl: typeof fetch) {
  vi.stubGlobal('fetch', fetchImpl);
  const i18n = await createI18n('en', resources);
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <CustomerProvider initData={initData} startParam="demo-store">
          <App telegram={inside} />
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
});
