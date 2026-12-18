import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from './App';
import { resources } from './locales';

const outside = {
  insideTelegram: false,
  platform: null,
  version: null,
  colorScheme: null,
  languageCode: null,
  startParam: null,
} as const;

async function renderAt(path: string, fetchImpl: typeof fetch) {
  vi.stubGlobal('fetch', fetchImpl);
  const i18n = await createI18n('en', resources);
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[path]}>
        <App telegram={outside} />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

const ok = () =>
  vi.fn(
    async () =>
      new Response(JSON.stringify({ maintenanceScheduled: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  );

describe('customer mini app shell', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('renders the branded welcome screen for a guest, with diagnostics only in development', async () => {
    await renderAt('/', ok());
    expect(
      screen.getByRole('heading', { level: 1, name: 'Shop your favourite stores on Telegram' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/works best inside Telegram/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Browsing as a guest' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'How TeleCart works' })).toBeInTheDocument();
    expect(screen.getByText(/not affiliated with Telegram/)).toBeInTheDocument();
    // developer diagnostics are collapsed and exist only in development builds (import.meta.env.DEV)
    expect(screen.getByText('Developer diagnostics').closest('details')).not.toHaveAttribute('open');
    expect(await screen.findByText('Connected to TeleCart')).toBeInTheDocument();
  });

  it('shows an accessible error when the backend is unreachable', async () => {
    await renderAt(
      '/',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    expect(await screen.findByText(/cannot be reached/)).toBeInTheDocument();
  });

  it('shows a not-open message for an unknown or unpublished store link', async () => {
    await renderAt(
      '/s/demo-store',
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes('/public/stores/')
          ? new Response(JSON.stringify({ status: 404, code: 'NOT_FOUND', title: 'Not found' }), {
              status: 404,
              headers: { 'Content-Type': 'application/problem+json' },
            })
          : new Response(JSON.stringify({ maintenanceScheduled: false }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }),
      ),
    );
    expect(await screen.findByRole('heading', { name: 'This store is not open yet' })).toBeInTheDocument();
    expect(screen.getByText('This store link is not open, or the store has closed.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
  });

  it('shows a published store with its policies and that ordering is not available yet', async () => {
    const store = {
      storeId: '00000000-0000-4000-8000-000000000001',
      slug: 'demo-store',
      canonicalSlug: 'demo-store',
      name: 'Demo Store',
      description: 'Synthetic test store',
      status: 'PUBLISHED',
      acceptingOrders: false,
      primaryCurrency: 'KHR',
      attribution: 'Powered by TeleCart',
      noticeCode: 'ORDERING_NOT_AVAILABLE',
    };
    const policies = {
      policyVersionId: '00000000-0000-4000-8000-000000000002',
      returnWindowDays: 7,
      returnConditions: { en: 'Unused items only' },
      contact: { telegramUsername: 'demostore' },
      deliveryZones: [
        { zoneId: 'z1', name: { en: 'Phnom Penh' }, fee: { amount: '4000', currency: 'KHR' }, active: true },
      ],
    };
    await renderAt(
      '/s/demo-store',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const body = url.endsWith('/policies')
          ? policies
          : url.includes('/public/stores/')
            ? store
            : { maintenanceScheduled: false };
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Demo Store' })).toBeInTheDocument();
    expect(screen.getByText('Ordering is coming soon')).toBeInTheDocument();
    expect(await screen.findByText(/Returns within 7 days/)).toBeInTheDocument();
    expect(screen.getByText(/Phnom Penh/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '@demostore' })).toHaveAttribute(
      'href',
      'https://t.me/demostore',
    );
  });

  it('switches language to Khmer', async () => {
    await renderAt('/', ok());
    await userEvent.click(screen.getByRole('button', { name: 'ខ្មែរ' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'ទិញពីហាងដែលអ្នកចូលចិត្តនៅលើ Telegram' }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('km');
    expect(localStorage.getItem('telecart.language')).toBe('km');
  });
});
