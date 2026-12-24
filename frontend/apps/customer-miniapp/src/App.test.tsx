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
    expect(screen.getByRole('heading', { level: 1, name: 'Open a store link to start' })).toBeInTheDocument();
    expect(screen.getByText(/works best inside Telegram/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Browsing as a guest' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'How TeleCart works' })).toBeInTheDocument();
    expect(screen.getByText(/not affiliated with Telegram/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'How ordering works' })).toBeInTheDocument();
    expect(
      screen.getByText(/The seller confirms it, and for delivery tells you the delivery fee/),
    ).toBeInTheDocument();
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
    expect(
      await screen.findByRole('heading', { level: 1, name: 'This store is not open yet' }),
    ).toBeInTheDocument();
    expect(screen.getByText('This store link is not open, or the store has closed.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
  });

  it('shows a published store with its policies and that it is not taking orders', async () => {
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
      policyModel: 'STANDARD',
      returnPreference: 'EXCHANGES_7_DAYS',
      fulfillment: { pickup: false, deliveryByApp: true, deliveryByStore: true },
    };
    await renderAt(
      '/s/demo-store',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const body = url.endsWith('/policies')
          ? policies
          : url.includes('/categories')
            ? { items: [] }
            : url.includes('/products')
              ? { items: [] }
              : url.includes('/public/stores/')
                ? store
                : url.includes('/platform-policies')
                  ? { items: [], status: 'UNAVAILABLE' }
                  : { maintenanceScheduled: false };
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Demo Store' })).toBeInTheDocument();
    expect(screen.getByText('Not taking orders right now')).toBeInTheDocument();
    expect(screen.queryByText('Browsing as a guest')).not.toBeInTheDocument(); // home only (AUD-17)
    expect(await screen.findByText('No products yet')).toBeInTheDocument();
    // Store information (CM-13) holds the delivery, return and contact details.
    await userEvent.click(screen.getByRole('link', { name: 'Delivery, returns and contact' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'About Demo Store' })).toBeInTheDocument();
    expect(screen.getByText('Exchanges within 7 days after your order is completed.')).toBeInTheDocument();
    // Delivery fees are agreed per order (PROMPT-014B.1): methods are named, no fee is listed.
    expect(
      screen.getByText(
        'Delivery by app · Delivery by the store. The store confirms the delivery fee for your order before you pay.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/៛|\$/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '@demostore' })).toHaveAttribute(
      'href',
      'https://t.me/demostore',
    );
  });

  it('switches language to Khmer', async () => {
    await renderAt('/', ok());
    await userEvent.click(screen.getByRole('button', { name: 'ខ្មែរ' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'បើកតំណហាងដើម្បីចាប់ផ្តើម' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('km');
    expect(localStorage.getItem('telecart.language')).toBe('km');
  });

  it('explains a failed store request and loads the store on retry', async () => {
    let attempts = 0;
    await renderAt(
      '/s/demo-store',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/policies')) return new Response('{}', { status: 404 });
        if (/categories|products|platform-policies/.test(url)) return Response.json({ items: [] });
        if (++attempts === 1) throw new TypeError('offline');
        return new Response(
          JSON.stringify({ slug: 'demo-store', name: 'Demo Store', status: 'PUBLISHED', attribution: 'x' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: 'The store could not be loaded' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Demo Store' })).toBeInTheDocument();
  });

  it('says when the store policies could not be loaded, and loads them on retry (B2)', async () => {
    let down = true;
    const body = { policyVersionId: 'v', returnWindowDays: 7 };
    await renderAt(
      '/s/demo-store/info',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const policies = url.endsWith('/policies');
        if (/categories|products|platform-policies/.test(url)) return Response.json({ items: [] });
        if (policies && down) throw new TypeError('connection lost');
        const store = { slug: 'demo-store', name: 'Demo Store', status: 'PUBLISHED', attribution: 'x' };
        return new Response(JSON.stringify(policies ? body : store), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );
    expect(
      await screen.findByText('Delivery and return information could not be loaded.'),
    ).toBeInTheDocument();
    down = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/Returns within 7 days/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the browser hint while offline (B2)', async () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await renderAt('/', ok());
    expect(screen.getByText('You seem to be offline')).toBeInTheDocument();
    onLine.mockRestore();
  });

  it('shows one level-1 heading and the way home on an unknown page (AUD-21)', async () => {
    await renderAt('/nothing-here', ok());
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
  });

  it('inside Telegram uses no second header and keeps the language on home (DD-06, AUD-18)', async () => {
    const i18n = await createI18n('en', resources);
    vi.stubGlobal('fetch', ok());
    const view = (path: string) =>
      render(
        <I18nextProvider i18n={i18n}>
          <MemoryRouter initialEntries={[path]}>
            <App telegram={{ ...outside, insideTelegram: true }} />
          </MemoryRouter>
        </I18nextProvider>,
      );
    const home = view('/');
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Language' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'ខ្មែរ' })).toHaveLength(1);
    home.unmount();
    // a client without the native back button gets an in-page link
    view('/nothing-here');
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/');
  });

  it('keeps the start screen free of store navigation and of orders, which do not exist yet', async () => {
    await renderAt('/', ok());
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^(my orders|orders|cart)\b/i })).not.toBeInTheDocument();
  });
});
