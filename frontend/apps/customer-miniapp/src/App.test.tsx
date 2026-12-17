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

  it('renders the home route with loading then connected state', async () => {
    await renderAt('/', ok());
    expect(screen.getByRole('heading', { name: 'Welcome to TeleCart' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Checking the TeleCart service');
    expect(await screen.findByText('Connected to TeleCart')).toBeInTheDocument();
    expect(screen.getByText(/outside Telegram/)).toBeInTheDocument();
  });

  it('shows an accessible error when the backend is unreachable', async () => {
    await renderAt(
      '/',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('cannot be reached');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('routes store links and unknown paths', async () => {
    await renderAt('/s/demo-store', ok());
    expect(screen.getByText('Store link: demo-store')).toBeInTheDocument();
  });

  it('switches language to Khmer', async () => {
    await renderAt('/', ok());
    await userEvent.click(screen.getByRole('button', { name: 'ខ្មែរ' }));
    expect(await screen.findByRole('heading', { name: 'សូមស្វាគមន៍មកកាន់ TeleCart' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('km');
    expect(localStorage.getItem('telecart.language')).toBe('km');
  });
});
