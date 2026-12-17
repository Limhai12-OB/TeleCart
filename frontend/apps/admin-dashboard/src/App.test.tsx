import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from './App';
import { resources } from './locales';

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

const ok = () =>
  vi.fn(
    async () =>
      new Response(JSON.stringify({ maintenanceScheduled: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  );

describe('admin-dashboard shell', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('renders the overview with navigation and backend status', async () => {
    await renderAt('/', ok());
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(await screen.findByText('Connected to TeleCart')).toBeInTheDocument();
  });

  it('navigates to a planned area and shows an empty state', async () => {
    await renderAt('/', ok());
    await userEvent.click(screen.getByRole('link', { name: 'Seller verification' }));
    expect(screen.getByRole('heading', { name: 'Seller verification' })).toBeInTheDocument();
    expect(screen.getByText(/planned for a later milestone/)).toBeInTheDocument();
  });

  it('shows a problem from the backend as an error state', async () => {
    await renderAt(
      '/',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              type: 'urn:x',
              title: 'x',
              status: 503,
              code: 'SERVICE_UNAVAILABLE',
              correlationId: 'corr-x1',
            }),
            { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
          ),
      ),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Reference: corr-x1');
  });

  it('switches language to Khmer', async () => {
    await renderAt('/', ok());
    await userEvent.click(screen.getByRole('button', { name: 'ខ្មែរ' }));
    expect(await screen.findByRole('heading', { name: 'ទិដ្ឋភាពទូទៅ' })).toBeInTheDocument();
  });

  it('menu toggle exposes its expanded state', async () => {
    await renderAt('/', ok());
    const toggle = screen.getByRole('button', { name: 'Menu' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });
});
