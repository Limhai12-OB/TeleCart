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
    expect(await screen.findByText('Signed in with Telegram as Dara')).toBeInTheDocument();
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
    expect(
      await screen.findByText(
        'This sign-in was already used. Close the shop and open it again from Telegram.',
      ),
    ).toBeInTheDocument();
  });

  it('stays a guest outside Telegram without calling the sign-in endpoint', async () => {
    const { fetchImpl, calls } = backend(() => json({}, 500));
    await renderWith(null, fetchImpl);
    expect(
      await screen.findByText('Browsing as a guest. Open the shop from Telegram to sign in.'),
    ).toBeInTheDocument();
    expect(calls.some((c) => c.key === 'POST /customer/auth/telegram-sessions')).toBe(false);
  });
});
