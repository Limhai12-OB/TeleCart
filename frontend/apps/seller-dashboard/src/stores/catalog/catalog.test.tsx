import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { routes } from '../../router';
import { resources } from '../../locales';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const ACTIVE = {
  state: 'ACTIVE',
  sellerId: '0190a0b0-0000-7000-8000-000000000001',
  username: 'dara.shop',
  emailVerified: true,
  idleExpiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
  csrfToken: 'csrf',
  remembered: false,
};
const SID = '0190a0b0-0000-7000-8000-0000000000aa';
const STORE = {
  storeId: SID,
  name: 'Dara Shop',
  slug: 'dara-shop',
  status: 'DRAFT',
  primaryCurrency: 'USD',
  version: 0,
};
const KHR_STORE = { ...STORE, primaryCurrency: 'KHR' };
const BASE = `/seller/stores/${SID}`;
const SKU = (n: number, extra = {}) => ({
  variantId: `v${n}`,
  skuId: `v${n}`,
  skuCode: `SKU-${n}`,
  attributeValues: [],
  active: true,
  available: 0,
  version: 0,
  ...extra,
});
const PRODUCT = {
  productId: 'p1',
  type: 'SIMPLE',
  status: 'DRAFT',
  moderationHidden: false,
  name: { en: 'Green tea' },
  basePrice: { amount: '2.50', currency: 'USD' },
  variants: [SKU(1)],
  images: [],
  availableQuantity: 0,
  availability: 'OUT_OF_STOCK',
  version: 1,
};

type Handler = (body: unknown, init: RequestInit, url: URL) => Response;
function backend(routes: Record<string, Handler>, store: object = STORE) {
  const calls: { key: string; url: URL; init: RequestInit; body: unknown }[] = [];
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const key = `${init.method ?? 'GET'} ${url.pathname.replace('/api/v1', '')}`;
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
    calls.push({ key, url, init, body });
    const handler = routes[key];
    if (handler) return handler(body, init, url);
    if (key === 'GET /seller/auth/session') return json(ACTIVE);
    if (key === `GET ${BASE}`) return json(store);
    if (key === 'GET /seller/stores') return json({ items: [{ ...store, counted: true }] });
    if (key === `GET ${BASE}/categories`) return json({ items: [] });
    if (key === `GET ${BASE}/publication-checklist`) return json({ ready: false, items: [] });
    return json({ maintenanceScheduled: false });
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

describe('seller catalog and inventory (IM3)', () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => localStorage.clear());

  it('lists products from the server, filters on the server and shows the empty state', async () => {
    const { fetchImpl, calls } = backend({
      [`GET ${BASE}/products`]: (_b, _i, url) =>
        json(
          url.searchParams.get('status') === 'ARCHIVED'
            ? { items: [], total: 0 }
            : { items: [PRODUCT], total: 1 },
        ),
    });
    await renderAt(`/stores/${SID}/products`, fetchImpl);
    const table = await screen.findByRole('table', { name: 'Products of this store' });
    expect(within(table).getByRole('link', { name: 'Green tea' })).toBeInTheDocument();
    expect(within(table).getByText('$2.50')).toBeInTheDocument();
    expect(within(table).getByText('Sold out')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Archived' }));
    expect(screen.getByRole('button', { name: 'Archived' })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByText('No products match these filters.')).toBeInTheDocument();
    const last = calls.filter((c) => c.key === `GET ${BASE}/products`).at(-1);
    expect(last?.url.searchParams.get('status')).toBe('ARCHIVED');
    expect(last?.url.searchParams.get('sort')).toBe('NEWEST');
  });

  it('creates a product with an Idempotency-Key and the exact price string, refusing KHR decimals locally', async () => {
    const { fetchImpl, calls } = backend(
      {
        [`POST ${BASE}/products`]: () =>
          json({ ...PRODUCT, basePrice: { amount: '4000', currency: 'KHR' } }, 201),
        [`GET ${BASE}/products/p1`]: () =>
          json({ ...PRODUCT, basePrice: { amount: '4000', currency: 'KHR' } }),
      },
      KHR_STORE,
    );
    await renderAt(`/stores/${SID}/products/new`, fetchImpl);
    await userEvent.type(await screen.findByLabelText('Product name (English)'), 'Rice');
    const price = screen.getByLabelText(/^Price \(KHR\)/);
    await userEvent.type(price, '4000.50');
    expect(screen.getByText('Enter whole riel without decimals.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save as draft' }));
    expect(calls.some((c) => c.key === `POST ${BASE}/products`)).toBe(false);
    await userEvent.clear(price);
    await userEvent.type(price, '4000');
    await userEvent.click(screen.getByRole('button', { name: 'Save as draft' }));
    await waitFor(() => expect(calls.some((c) => c.key === `POST ${BASE}/products`)).toBe(true));
    const post = calls.find((c) => c.key === `POST ${BASE}/products`);
    expect(header(post?.init ?? {}, 'Idempotency-Key')).toBeTruthy();
    expect(post?.body).toMatchObject({
      type: 'SIMPLE',
      name: { en: 'Rice' },
      basePrice: { amount: '4000', currency: 'KHR' },
    });
    expect(await screen.findByRole('heading', { name: 'Product details' })).toBeInTheDocument();
  });

  it('archives only after an explicit confirmation that says it is permanent', async () => {
    const { fetchImpl, calls } = backend({
      [`GET ${BASE}/products/p1`]: () => json({ ...PRODUCT, status: 'ACTIVE' }),
      [`POST ${BASE}/products/p1/status-transitions`]: () => json({ ...PRODUCT, status: 'ARCHIVED' }),
    });
    await renderAt(`/stores/${SID}/products/p1`, fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: 'Archive permanently' }));
    const dialog = screen.getByRole('dialog', { name: 'Archive this product?' });
    expect(within(dialog).getByText(/cannot be restored/)).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls.some((c) => c.key.endsWith('/status-transitions'))).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Archive permanently' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, archive permanently' }));
    await waitFor(() =>
      expect(calls.find((c) => c.key.endsWith('/status-transitions'))?.body).toEqual({ action: 'ARCHIVE' }),
    );
    expect(await screen.findAllByText('Archived')).not.toHaveLength(0);
  });

  it('previews only the missing variant combinations and keeps existing SKUs', async () => {
    const variable = {
      ...PRODUCT,
      type: 'VARIABLE',
      attributes: [
        { name: { en: 'Size' }, values: [{ en: 'S' }, { en: 'M' }] },
        { name: { en: 'Color' }, values: [{ en: 'Black' }] },
      ],
      variants: [SKU(1, { attributeValues: [{ en: 'S' }, { en: 'Black' }] })],
    };
    const { fetchImpl, calls } = backend({
      [`GET ${BASE}/products/p1`]: () => json(variable),
      'GET /seller/attribute-templates': () => json({ items: [] }),
      [`POST ${BASE}/products/p1/variants`]: () => json(SKU(2), 201),
    });
    await renderAt(`/stores/${SID}/products/p1`, fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: 'Create options' }));
    const dialog = screen.getByRole('dialog', { name: 'Create options' });
    expect(within(dialog).getByText(/1 new combination will be created/)).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Product code prefix/), 'tee');
    expect(within(dialog).getByText('TEE-M-BLACK')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create 1 option' }));
    await waitFor(() =>
      expect(calls.filter((c) => c.key === `POST ${BASE}/products/p1/variants`)).toHaveLength(1),
    );
    expect(calls.find((c) => c.key === `POST ${BASE}/products/p1/variants`)?.body).toEqual({
      attributeValues: [{ en: 'M' }, { en: 'Black' }],
      skuCode: 'TEE-M-BLACK',
    });
  });

  it('adjusts stock with a reason and refuses changes below the reserved quantity before sending', async () => {
    const balance = {
      skuId: 'v1',
      skuCode: 'SKU-1',
      productId: 'p1',
      productName: { en: 'Green tea' },
      attributeValues: [],
      onHand: 3,
      reserved: 3,
      available: 0,
      effectiveThreshold: 5,
      availability: 'OUT_OF_STOCK',
      version: 4,
    };
    const { fetchImpl, calls } = backend({
      [`GET ${BASE}/inventory`]: () => json({ items: [balance] }),
      [`GET ${BASE}/inventory/low-stock-settings`]: () =>
        json({
          defaultThreshold: 5,
          perSku: [],
          quantityDisplay: 'STATE',
          soldOutDisplay: 'SHOW',
          version: 0,
        }),
      [`POST ${BASE}/inventory/adjustments`]: () => json({ ...balance, onHand: 8, available: 5 }, 201),
    });
    await renderAt(`/stores/${SID}/inventory`, fetchImpl);
    await userEvent.click(await screen.findByRole('button', { name: /^Adjust\s*SKU-1$/ }));
    const dialog = screen.getByRole('dialog', { name: 'Adjust stock: Green tea' });
    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: 'Type of change' }),
      'DAMAGED',
    );
    await userEvent.type(within(dialog).getByLabelText(/Quantity/), '1');
    expect(within(dialog).getByText(/below the 3 held for orders/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Save adjustment' })).toBeDisabled();

    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: 'Type of change' }),
      'RESTOCK',
    );
    await userEvent.clear(within(dialog).getByLabelText(/Quantity/));
    await userEvent.type(within(dialog).getByLabelText(/Quantity/), '5');
    expect(within(dialog).getByRole('button', { name: 'Save adjustment' })).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/Reason/), 'Supplier delivery');
    expect(within(dialog).getByText('In stock after this change: 8 (can sell 5).')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save adjustment' }));
    await waitFor(() => expect(calls.some((c) => c.key === `POST ${BASE}/inventory/adjustments`)).toBe(true));
    const post = calls.find((c) => c.key === `POST ${BASE}/inventory/adjustments`);
    expect(header(post?.init ?? {}, 'Idempotency-Key')).toBeTruthy();
    expect(post?.body).toEqual({
      skuId: 'v1',
      type: 'RESTOCK',
      quantityDelta: '5',
      reasonNote: 'Supplier delivery',
      expectedVersion: 4,
    });
    expect(await screen.findByText('Stock updated.')).toBeInTheDocument();
  });

  it('shows complete disclosures as pending legal approval without any approval control', async () => {
    const { fetchImpl } = backend({
      [`GET ${BASE}/disclosures`]: () =>
        json({
          publicSellerName: 'Dara Shop',
          showRegistration: false,
          sections: [
            { code: 'SELLER_IDENTITY', state: 'COMPLETE' },
            { code: 'BUSINESS_REGISTRATION', state: 'NOT_APPLICABLE', blockedBy: 'OI-019' },
          ],
          complete: true,
          legalStatus: 'PENDING_LEGAL_APPROVAL',
          version: 2,
        }),
    });
    await renderAt(`/stores/${SID}/disclosures`, fetchImpl);
    expect(await screen.findByText('Waiting for TeleCart')).toBeInTheDocument();
    expect(
      screen.getByText(/cannot go live or take paid orders until TeleCart finishes its legal check/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /registration/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approve/i })).not.toBeInTheDocument();
  });

  it('opens the products of the remembered store from the main navigation', async () => {
    localStorage.setItem('telecart.seller.activeStore', SID);
    const { fetchImpl } = backend({
      [`GET ${BASE}/products`]: () => json({ items: [], total: 0 }),
      'GET /seller/account': () =>
        json({ sellerId: ACTIVE.sellerId, verification: 'APPROVED', restriction: 'ACTIVE' }),
    });
    await renderAt('/', fetchImpl);
    const nav = await screen.findByRole('navigation', { name: /navigation/i });
    await userEvent.click(within(nav).getByRole('link', { name: 'Products' }));
    expect(await screen.findByText('No products yet')).toBeInTheDocument();
  });
});
