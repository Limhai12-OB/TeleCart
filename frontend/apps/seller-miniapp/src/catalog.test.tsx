import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from './App';
import { setAccessToken } from './api';
import { resources } from './locales';
import { SellerSessionProvider } from './session';
import { parentOf, tabScreens } from './nav';
import { adjustmentFor, merged, onHandAfter, ordered, priceText } from './catalog/logic';

// PROMPT-014C: products, categories and stock in the Seller Mini App. All data is synthetic.

const environment = {
  insideTelegram: true,
  platform: 'ios',
  version: '8.0',
  colorScheme: 'light',
  languageCode: 'en',
  startParam: null,
} as const;

type Call = { method: string; path: string; body: unknown; headers: Headers };
type Handler = (method: string, path: string, body: unknown) => [number, unknown?] | undefined;

const STORE = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4b01';
const OTHER = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4b02';
const PRODUCT = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4d01';
const SKU = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4e01';
const BASE = `/seller/stores/${STORE}`;
const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
  });
const usd = (amount: string) => ({ amount, currency: 'USD' });

const product = (over: Record<string, unknown> = {}) => ({
  productId: PRODUCT,
  type: 'SIMPLE',
  status: 'DRAFT',
  moderationHidden: false,
  name: { en: 'Synthetic Tea' },
  basePrice: usd('2.50'),
  variants: [
    {
      variantId: SKU,
      skuId: SKU,
      skuCode: 'SKU-0001',
      active: true,
      onHand: 3,
      reserved: 0,
      available: 3,
      version: 0,
    },
  ],
  images: [],
  availableQuantity: 3,
  availability: 'IN_STOCK',
  createdAt: '2026-12-23T08:00:00Z',
  version: 1,
  ...over,
});

const balance = (over: Record<string, unknown> = {}) => ({
  skuId: SKU,
  skuCode: 'SKU-0001',
  productId: PRODUCT,
  productName: { en: 'Synthetic Tea' },
  attributeValues: [],
  productStatus: 'ACTIVE',
  onHand: 5,
  reserved: 2,
  available: 3,
  effectiveThreshold: 2,
  availability: 'IN_STOCK',
  version: 4,
  ...over,
});

function server(handler: Handler, stores = [STORE]) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const path = String(input).replace(/^.*\/api\/v1/, '');
      const method = init.method ?? 'GET';
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ method, path, body, headers: new Headers(init.headers) });
      const own = handler(method, path, body);
      if (own) return json(own[0], own[1]);
      if (path === '/seller/telegram-auth/sessions')
        return json(201, {
          state: 'SIGNED_IN',
          accessToken: 'synthetic-access-token-0000000000000000000000',
          expiresAt: '2026-12-23T12:00:00Z',
          idleTimeoutSeconds: 1800,
          sellerId: '00000000-0000-4000-8000-000000000001',
        });
      if (path === '/seller/stores' && method === 'GET')
        return json(200, {
          items: stores.map((id, n) => ({
            storeId: id,
            name: `Shop ${n + 1}`,
            slug: `shop-${n + 1}`,
            status: 'DRAFT',
            counted: true,
          })),
        });
      const store = /^\/seller\/stores\/([0-9a-f-]{36})$/.exec(path);
      if (store && method === 'GET')
        return json(200, {
          storeId: store[1],
          name: 'Shop',
          slug: 'shop',
          status: 'DRAFT',
          primaryCurrency: 'USD',
          version: 1,
        });
      if (path === '/seller/quotas')
        return json(200, { stores: { counted: stores.length, limit: 3, overrideApplied: false } });
      if (path === '/seller/account/identity')
        return json(200, { passwordSet: true, recoveryEmailVerified: true, restriction: 'ACTIVE' });
      if (path.endsWith('/categories') && method === 'GET') return json(200, { items: [] });
      if (path === '/seller/attribute-templates') return json(200, { items: [] });
      return json(404, { status: 404, code: 'NOT_FOUND' });
    }),
  );
  return calls;
}

let launch = 0;
async function renderApp(path: string, language: 'en' | 'km' = 'en') {
  const i18n = await createI18n(language, resources);
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[path]}>
        <SellerSessionProvider initData={`query_id=catalog-${++launch}&hash=00`}>
          <App telegram={environment} />
        </SellerSessionProvider>
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe('seller mini app catalog and stock', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
    localStorage.clear();
  });

  it('shows Home, Products, Orders and Stock tabs and an empty product list with one way to add', async () => {
    server((m, p) =>
      p.startsWith(`${BASE}/products`) && m === 'GET' ? [200, { items: [], total: 0 }] : undefined,
    );
    await renderApp('/products');
    expect(await screen.findByRole('heading', { name: 'No products yet' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toEqual(['Home', 'Products', 'Orders', 'Stock']);
    expect(screen.getByRole('link', { name: 'Add your first product' })).toHaveAttribute(
      'href',
      '/products/new',
    );
  });

  it('searches and filters on the server and loads further pages on request', async () => {
    const calls = server((m, p) => {
      if (!p.startsWith(`${BASE}/products`) || m !== 'GET') return undefined;
      if (p.includes('cursor=c2'))
        return [200, { items: [product({ productId: OTHER, name: { en: 'Second page' } })] }];
      return [200, { items: [product()], nextCursor: 'c2', total: 2 }];
    });
    await renderApp('/products');
    expect(await screen.findByText('Synthetic Tea')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(await screen.findByText('Second page')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Drafts' }));
    await waitFor(() => expect(calls.some((c) => c.path.includes('status=DRAFT'))).toBe(true));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search products' }), 'tea');
    await waitFor(() => expect(calls.some((c) => c.path.includes('q=tea'))).toBe(true));
  });

  it('checks name and price first, then saves a draft once as JSON without a photo', async () => {
    let release: () => void = () => undefined;
    const calls = server((m, p) => {
      if (p === `${BASE}/quick-products` && m === 'POST') return undefined; // answered below
      if (p === `${BASE}/products/${PRODUCT}`) return [200, product()];
      return undefined;
    });
    const base = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
        if (String(input).endsWith('/quick-products')) {
          await base(input, init); // recorded
          await new Promise<void>((r) => (release = r));
          return json(201, { product: product(), outcome: 'SAVED_AS_DRAFT', missing: [] });
        }
        return base(input, init);
      }),
    );
    await renderApp('/products/new');
    await screen.findByRole('heading', { name: 'Add product' });
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(screen.getByText('Enter a product name.')).toBeInTheDocument();
    expect(calls.filter((c) => c.path.endsWith('/quick-products'))).toHaveLength(0);

    await userEvent.type(screen.getByLabelText(/Product name/), 'Synthetic Tea');
    await userEvent.type(screen.getByLabelText(/Price/), '2.505');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(screen.getByText(/up to 2 decimals/)).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText(/Price/));
    await userEvent.type(screen.getByLabelText(/Price/), '2.50');
    await userEvent.type(screen.getByLabelText(/How many do you have/), '3');
    const draft = screen.getByRole('button', { name: 'Save draft' });
    await userEvent.click(draft);
    await userEvent.click(draft); // a second tap while the first runs does nothing
    release();
    expect(await screen.findByText('Saved as a draft. Customers do not see it.')).toBeInTheDocument();
    const sent = calls.filter((c) => c.path.endsWith('/quick-products'));
    expect(sent).toHaveLength(1);
    expect(sent[0]?.headers.get('Content-Type')).toContain('application/json');
    expect(sent[0]?.headers.get('Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/);
    expect(sent[0]?.body).toEqual({
      name: { en: 'Synthetic Tea' },
      price: usd('2.50'),
      initialStock: 3,
      intent: 'DRAFT',
    });
    expect(JSON.stringify(sent[0]?.body)).not.toContain('photo');
  });

  it('explains when "Add to store" keeps the product a draft', async () => {
    server((m, p) => {
      if (p === `${BASE}/quick-products`)
        return [
          201,
          { product: product({ basePrice: usd('0') }), outcome: 'SAVED_AS_DRAFT', missing: ['PRICE'] },
        ];
      if (p === `${BASE}/products/${PRODUCT}`) return [200, product({ basePrice: usd('0') })];
      return undefined;
    });
    await renderApp('/products/new');
    await userEvent.type(await screen.findByLabelText(/Product name/), 'Free sample');
    await userEvent.type(screen.getByLabelText(/Price/), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Add to store' }));
    expect(
      await screen.findByText('It needs a price above zero before it can be added to your store.'),
    ).toBeInTheDocument();
  });

  it('hides a product and asks before archiving it permanently', async () => {
    const calls = server((m, p, body) => {
      if (p === `${BASE}/products/${PRODUCT}`) return [200, product({ status: 'ACTIVE' })];
      if (p.endsWith('/status-transitions')) {
        const action = (body as { action: string }).action;
        return [200, product({ status: action === 'HIDE' ? 'HIDDEN' : 'ARCHIVED' })];
      }
      return undefined;
    });
    await renderApp(`/products/${PRODUCT}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Hide from store' }));
    expect(await screen.findByRole('button', { name: 'Show again' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Archive permanently' }));
    const dialog = await screen.findByRole('dialog', { name: 'Archive this product?' });
    expect(within(dialog).getByText(/kept for your records/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Archive' }));
    await waitFor(() =>
      expect(calls.filter((c) => c.path.endsWith('/status-transitions')).map((c) => c.body)).toEqual([
        { action: 'HIDE' },
        { action: 'ARCHIVE' },
      ]),
    );
    expect(await screen.findByText(/cannot be changed or shown again/)).toBeInTheDocument();
  });

  it('sends a stock count as a correction at the version shown and refuses one below reserved', async () => {
    const calls = server((m, p) => {
      if (p.startsWith(`${BASE}/inventory?`) || p === `${BASE}/inventory`)
        return [200, { items: [balance()] }];
      if (p === `${BASE}/inventory/adjustments`)
        return [201, balance({ onHand: 7, available: 5, version: 5 })];
      return undefined;
    });
    await renderApp('/stock');
    await userEvent.click(await screen.findByRole('button', { name: 'Change' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change stock' });
    await userEvent.selectOptions(within(dialog).getByLabelText('What happened?'), 'COUNT');
    await userEvent.type(within(dialog).getByLabelText(/How many do you have now/), '1');
    expect(within(dialog).getByText(/Stock cannot go below that/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Save stock' })).toBeDisabled();
    await userEvent.clear(within(dialog).getByLabelText(/How many do you have now/));
    await userEvent.type(within(dialog).getByLabelText(/How many do you have now/), '7');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save stock' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const sent = calls.filter((c) => c.path.endsWith('/inventory/adjustments'));
    expect(sent.map((c) => c.body)).toEqual([
      {
        skuId: SKU,
        type: 'MANUAL_CORRECTION',
        quantityDelta: '2',
        reasonNote: 'Stock count',
        expectedVersion: 4,
      },
    ]);
    expect(await screen.findByText(/On hand 7/)).toBeInTheDocument();
  });

  it('explains why a category that is still in use cannot be removed', async () => {
    server((m, p) => {
      if (p === `${BASE}/categories` && m === 'GET')
        return [200, { items: [{ categoryId: OTHER, name: { en: 'Drinks' }, productCount: 2, version: 0 }] }];
      if (m === 'DELETE') return [409, { status: 409, code: 'CATEGORY_NOT_EMPTY' }];
      return undefined;
    });
    await renderApp('/store/categories');
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Drinks' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove' }));
    expect(await screen.findByText(/still has products or subcategories/)).toBeInTheDocument();
  });

  it('asks only for the current store, and shows Khmer labels in Khmer', async () => {
    const calls = server(
      (m, p) => (p.includes('/products') && m === 'GET' ? [200, { items: [], total: 0 }] : undefined),
      [STORE, OTHER],
    );
    await renderApp('/products', 'km');
    expect(await screen.findByRole('heading', { name: 'មិនទាន់មានផលិតផលនៅឡើយ' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'មឺនុយមេ' });
    expect(within(nav).getByRole('link', { name: 'ស្តុក' })).toBeInTheDocument();
    const productCalls = calls.filter((c) => c.path.includes('/products'));
    expect(productCalls.every((c) => c.path.startsWith(`${BASE}/`))).toBe(true);
  });
});

describe('catalog logic', () => {
  it('builds stock changes as the server expects them', () => {
    const b = balance() as never;
    expect(adjustmentFor('RESTOCK', 4, b, 'New stock arrived')).toEqual({
      skuId: SKU,
      type: 'RESTOCK',
      quantityDelta: '4',
      reasonNote: 'New stock arrived',
    });
    expect(adjustmentFor('EXTERNAL_SALE', 2, b, '')).toEqual({
      skuId: SKU,
      type: 'EXTERNAL_SALE',
      quantityDelta: '2',
    });
    expect(adjustmentFor('COUNT', 3, b, 'Stock count')).toMatchObject({
      quantityDelta: '-2',
      expectedVersion: 4,
    });
    expect(onHandAfter('DAMAGED', 1, b)).toBe(4);
    expect(onHandAfter('COUNT', 9, b)).toBe(9);
  });

  it('keeps the other language when one is edited, and shows price ranges', () => {
    expect(merged({ km: 'តែ', en: 'Tea' }, 'en', 'Green tea')).toEqual({ km: 'តែ', en: 'Green tea' });
    expect(merged({ km: 'តែ' }, 'en', '')).toEqual({ km: 'តែ' });
    expect(merged(undefined, 'en', ' ')).toBeUndefined();
    const variable = product({
      type: 'VARIABLE',
      basePrice: usd('10'),
      variants: [
        { variantId: 'a', skuId: 'a', skuCode: 'A', active: true, price: usd('12'), version: 0 },
        { variantId: 'b', skuId: 'b', skuCode: 'B', active: true, version: 0 },
        { variantId: 'c', skuId: 'c', skuCode: 'C', active: false, price: usd('99'), version: 0 },
      ],
    });
    expect(priceText(variable as never)).toBe('$10.00 – $12.00');
  });

  it('orders subcategories under their parent and goes back one level', () => {
    const items = [{ categoryId: 'b', parentId: 'a' }, { categoryId: 'a' }, { categoryId: 'c' }];
    expect(ordered(items).map((c) => c.categoryId)).toEqual(['a', 'b', 'c']);
    expect(parentOf(`/products/${PRODUCT}/options`)).toBe(`/products/${PRODUCT}`);
    expect(parentOf(`/products/${PRODUCT}`)).toBe('/products');
    expect(parentOf('/stock/history')).toBe('/stock');
    // PROMPT-016B (OI-091): store settings live under Home.
    expect(parentOf('/store/categories')).toBe('/');
    expect([...tabScreens(true)]).toEqual(['/', '/products', '/orders', '/stock']);
    expect([...tabScreens(false)]).toEqual(['/', '/account']);
  });

  it('PROMPT-016A/016B: lists order requests and shows one with contact details and only the actions the server allows', async () => {
    const ORDER = '0198a4b2-1c3d-7e4f-8a9b-0c1d2e3f4f01';
    server((m, p) => {
      if (m !== 'GET') return undefined;
      if (p.startsWith(`${BASE}/orders/${ORDER}`))
        return [
          200,
          {
            orderId: ORDER,
            reference: 'TC-ABCD2345',
            status: 'PENDING_CONFIRMATION',
            lines: [
              {
                lineId: 'l1',
                productName: { en: 'Synthetic Tea' },
                quantity: 2,
                unitPrice: usd('2.50'),
                lineTotal: usd('5.00'),
              },
            ],
            merchandiseTotal: usd('5.00'),
            deliveryFeeStatus: 'PENDING',
            fulfillment: { method: 'DELIVERY_BY_STORE', deliveryAddress: 'Street 2004, Synthetic Village' },
            paymentMethod: 'CASH_ON_DELIVERY',
            contactName: 'Sokha Synthetic',
            contactPhone: '+85512345678',
            confirmationDeadline: '2026-12-25T09:00:00Z',
            createdAt: '2026-12-24T09:00:00Z',
            history: [],
            allowedActions: [],
            version: 3,
          },
        ];
      if (p.startsWith(`${BASE}/orders`))
        return [
          200,
          {
            items: [
              {
                orderId: ORDER,
                reference: 'TC-ABCD2345',
                status: 'PENDING_CONFIRMATION',
                merchandiseTotal: usd('5.00'),
                fulfillmentMethod: 'DELIVERY_BY_STORE',
                itemCount: 2,
                contactName: 'Sokha Synthetic',
                createdAt: '2026-12-24T09:00:00Z',
                confirmationDeadline: '2026-12-25T09:00:00Z',
              },
            ],
            nextCursor: null,
            pendingCount: 1,
          },
        ];
      return undefined;
    });
    await renderApp('/orders');
    expect(await screen.findByRole('heading', { level: 1, name: 'Order requests' })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('link', { name: /TC-ABCD2345/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'TC-ABCD2345' })).toBeInTheDocument();
    expect(screen.getByText('Street 2004, Synthetic Village')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+85512345678' })).toHaveAttribute('href', 'tel:+85512345678');
    expect(screen.getByText('Not quoted yet')).toBeInTheDocument();
    // PROMPT-016B: actions come only from allowedActions; none are allowed here.
    expect(screen.queryByRole('button', { name: /confirm|decline|accept|quote/i })).not.toBeInTheDocument();
    expect(parentOf('/orders/' + ORDER)).toBe('/orders');
  });
});
