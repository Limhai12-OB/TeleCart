import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { createI18n, I18nextProvider } from '@telecart/i18n';
import { App } from '../App';
import { CustomerContext, type CustomerContextValue } from '../customer/useCustomer';
import { resources } from '../locales';
import { multiply, parentOf } from './logic';

/** Synthetic storefront data; no real store, product or person (AGENTS.md §8). */
const outside = {
  insideTelegram: false,
  platform: null,
  version: null,
  colorScheme: null,
  languageCode: null,
  startParam: null,
} as const;
const STORE = {
  storeId: '00000000-0000-4000-8000-0000000000a1',
  slug: 'demo-store',
  canonicalSlug: 'demo-store',
  name: 'Demo Store',
  status: 'PUBLISHED',
  // As the real backend answers today: published, but sending orders is not available yet.
  acceptingOrders: false,
  primaryCurrency: 'USD',
  attribution: 'Powered by TeleCart',
};
const usd = (amount: string) => ({ amount, currency: 'USD' });
const SHIRT = '00000000-0000-4000-8000-0000000000b1';
const MUG = '00000000-0000-4000-8000-0000000000b2';
const SKU = {
  sBlack: '00000000-0000-4000-8000-0000000000c1',
  sWhite: '00000000-0000-4000-8000-0000000000c2',
  mBlack: '00000000-0000-4000-8000-0000000000c3',
  mug: '00000000-0000-4000-8000-0000000000c4',
};
const value = (en: string) => ({ en });
const shirtDetail = {
  productId: SHIRT,
  type: 'VARIABLE',
  name: value('Classic Cotton T-Shirt'),
  description: value('Soft synthetic test shirt'),
  attributes: [
    { name: value('Size'), values: [value('S'), value('M')] },
    { name: value('Color'), values: [value('Black'), value('White')] },
  ],
  images: [],
  variants: [
    {
      skuId: SKU.sBlack,
      label: value('S / Black'),
      attributeValues: [value('S'), value('Black')],
      price: usd('12.00'),
      available: true,
    },
    {
      skuId: SKU.sWhite,
      label: value('S / White'),
      attributeValues: [value('S'), value('White')],
      price: usd('12.00'),
      available: false,
    },
    {
      skuId: SKU.mBlack,
      label: value('M / Black'),
      attributeValues: [value('M'), value('Black')],
      price: usd('14.50'),
      available: true,
    },
  ],
};

type Cart = Record<string, unknown>;
const emptyCart: Cart = {
  storeId: STORE.storeId,
  items: [],
  subtotal: usd('0.00'),
  warnings: [],
  itemCount: 0,
  acceptingOrders: true,
};

interface Backend {
  calls: string[];
  cart: Cart;
  productsFail?: boolean;
}

function backend(state: Backend): typeof fetch {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://test');
    const method = init?.method ?? 'GET';
    state.calls.push(`${method} ${url.pathname}${url.search}`);
    const json = (body: unknown, status = 200) => Response.json(body, { status });
    const path = url.pathname;
    if (path.endsWith('/cart/items/' + SKU.mBlack) && method === 'PUT') {
      const { quantity } = JSON.parse(String(init?.body)) as { quantity: number };
      state.cart = {
        ...emptyCart,
        cartId: 'c',
        items: [
          {
            skuId: SKU.mBlack,
            productId: SHIRT,
            productName: value('Classic Cotton T-Shirt'),
            variantLabel: value('M / Black'),
            quantity,
            unitPrice: usd('14.50'),
            lineTotal: usd(multiply('14.50', quantity)),
            purchasable: true,
          },
        ],
        subtotal: usd(multiply('14.50', quantity)),
        itemCount: quantity,
      };
      return json(state.cart);
    }
    if (path.endsWith('/cart') && method === 'DELETE') {
      state.cart = emptyCart;
      return json(state.cart);
    }
    if (path.endsWith('/cart')) return json(state.cart);
    if (path.endsWith('/categories')) {
      return json({ items: [{ categoryId: 'cat-1', name: value('Clothing'), productCount: 1 }] });
    }
    if (path.endsWith(`/products/${SHIRT}`)) return json(shirtDetail);
    if (path.endsWith('/products')) {
      if (state.productsFail) throw new TypeError('offline');
      const all = [
        {
          productId: SHIRT,
          type: 'VARIABLE',
          name: value('Classic Cotton T-Shirt'),
          price: usd('12.00'),
          maxPrice: usd('14.50'),
          available: true,
          categoryId: 'cat-1',
        },
        { productId: MUG, type: 'SIMPLE', name: value('Enamel Mug'), price: usd('5.00'), available: false },
      ];
      const q = url.searchParams.get('q');
      const items = all.filter((p) => !q || p.name.en.toLowerCase().includes(q.toLowerCase()));
      return json({ items, nextCursor: null });
    }
    if (path.endsWith('/policies')) return json({}, 404);
    if (path.includes('/platform-policies')) return json({ items: [], status: 'UNAVAILABLE' });
    if (path.endsWith('/stores/demo-store')) return json(STORE);
    return json({ maintenanceScheduled: false });
  }) as unknown as typeof fetch;
}

const signedIn: CustomerContextValue = {
  status: 'signed-in',
  profile: null,
  errorCode: null,
  retry: () => undefined,
  webApp: null,
};

async function open(path: string, state: Backend, customer?: CustomerContextValue, inside = false) {
  vi.stubGlobal('fetch', backend(state));
  const i18n = await createI18n('en', resources);
  const tree = (
    <MemoryRouter initialEntries={[path]}>
      <App telegram={{ ...outside, insideTelegram: inside }} />
    </MemoryRouter>
  );
  render(
    <I18nextProvider i18n={i18n}>
      {customer ? <CustomerContext.Provider value={customer}>{tree}</CustomerContext.Provider> : tree}
    </I18nextProvider>,
  );
}

describe('storefront and cart (PROMPT-015)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists products with price ranges and availability, searches, and keeps the filter when going back', async () => {
    const state: Backend = { calls: [], cart: emptyCart };
    // Inside a Telegram client without a native back button, the in-page back link is used.
    await open('/s/demo-store', state, signedIn, true);
    const grid = await screen.findByRole('list', { name: 'Products' });
    expect(within(grid).getByText('From $12.00')).toBeInTheDocument();
    expect(within(grid).getByText('Sold out')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Clothing', pressed: false })).toBeInTheDocument();

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search products' }), 'shirt');
    await waitFor(() => expect(state.calls.some((c) => c.includes('q=shirt'))).toBe(true));
    await waitFor(() => expect(screen.queryByText('Enamel Mug')).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('link', { name: /Classic Cotton T-Shirt/ }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Classic Cotton T-Shirt' }),
    ).toBeInTheDocument();
    // Back returns to the filtered list.
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/s/demo-store?q=shirt');
  });

  it('keeps the newest filters when a search finishes after the category changed (regression)', async () => {
    const state: Backend = { calls: [], cart: emptyCart };
    await open('/s/demo-store', state, signedIn, true);
    await userEvent.click(await screen.findByRole('button', { name: 'Clothing', pressed: false }));
    await waitFor(() => expect(state.calls.some((c) => c.includes('categoryId=cat-1'))).toBe(true));
    // Typing starts the delayed search; choosing All before it runs must not bring Clothing back.
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search products' }), 'mug');
    await userEvent.click(screen.getByRole('button', { name: /^All$/ }));
    await waitFor(() =>
      expect(state.calls.some((c) => c.includes('q=mug') && !c.includes('categoryId'))).toBe(true),
    );
    await new Promise((r) => setTimeout(r, 400));
    expect(screen.getByRole('button', { name: /^All$/ })).toHaveAttribute('aria-pressed', 'true');
    expect(state.calls.at(-1)).not.toContain('categoryId');
  });

  it('shows a clear empty-result state and a retryable error', async () => {
    const state: Backend = { calls: [], cart: emptyCart, productsFail: true };
    await open('/s/demo-store', state);
    expect(await screen.findByText('Products could not be loaded')).toBeInTheDocument();
    state.productsFail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Enamel Mug')).toBeInTheDocument();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search products' }), 'zzz');
    expect(await screen.findByText('No products found')).toBeInTheDocument();
  });

  it('resolves options to one SKU, disables sold-out combinations and adds an absolute quantity', async () => {
    const state: Backend = { calls: [], cart: emptyCart };
    await open(`/s/demo-store/p/${SHIRT}`, state, signedIn);
    expect(await screen.findByText('Choose your options')).toBeInTheDocument();
    const add = await screen.findByRole('button', { name: 'Add to cart' });
    expect(add).toBeDisabled();

    await userEvent.click(screen.getByRole('radio', { name: 'S' }));
    // S / White is sold out: the White choice is shown but cannot be picked.
    expect(screen.getByRole('radio', { name: /White/ })).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: 'M' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Black' }));
    expect(screen.getByText('$14.50')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'One more Classic Cotton T-Shirt' }));
    const addTwo = screen.getByRole('button', { name: 'Add to cart · $29.00' });
    await userEvent.dblClick(addTwo);
    expect(await screen.findByText('Added to your cart')).toBeInTheDocument();
    const puts = state.calls.filter((c) => c.startsWith('PUT'));
    expect(puts[0]).toContain(`/cart/items/${SKU.mBlack}`);
    // A double tap sends the same absolute quantity at most once more; it never doubles the cart.
    expect((state.cart.items as { quantity: number }[])[0]?.quantity).toBe(2);
    expect(screen.getByRole('link', { name: 'Cart (2 items)' })).toBeInTheDocument();
  });

  it('still lets customers add to the cart of a published store that is not taking orders (PROMPT-016A regression)', async () => {
    const state: Backend = { calls: [], cart: { ...emptyCart, acceptingOrders: false } };
    await open(`/s/demo-store/p/${SHIRT}`, state, signedIn);
    expect(await screen.findByText('Choose your options')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'M' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Black' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart · $14.50' }));
    expect(await screen.findByText('Added to your cart')).toBeInTheDocument();
    expect(state.calls.some((c) => c.startsWith('PUT'))).toBe(true);
  });

  it('lets guests browse but not keep a cart', async () => {
    const state: Backend = { calls: [], cart: emptyCart };
    await open(`/s/demo-store/p/${SHIRT}`, state);
    expect(await screen.findByText('Open the store in Telegram to shop')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add to cart/ })).not.toBeInTheDocument();
    expect(state.calls.some((c) => c.includes('/cart'))).toBe(false);
  });

  it('shows the cart with explained changes, a pending delivery fee and checkout blocked until fixed', async () => {
    const state: Backend = {
      calls: [],
      cart: {
        ...emptyCart,
        cartId: 'c',
        items: [
          {
            skuId: SKU.mBlack,
            productId: SHIRT,
            productName: value('Classic Cotton T-Shirt'),
            variantLabel: value('M / Black'),
            quantity: 3,
            unitPrice: usd('14.50'),
            previousUnitPrice: usd('13.00'),
            lineTotal: usd('43.50'),
            purchasable: true,
            availableQuantity: 2,
          },
          {
            skuId: SKU.mug,
            productId: MUG,
            productName: value('Enamel Mug'),
            quantity: 1,
            unitPrice: usd('5.00'),
            lineTotal: usd('5.00'),
            purchasable: false,
          },
        ],
        subtotal: usd('43.50'),
        itemCount: 4,
        warnings: [
          { skuId: SKU.mBlack, code: 'PRICE_CHANGED' },
          { skuId: SKU.mBlack, code: 'INSUFFICIENT_STOCK' },
          { skuId: SKU.mug, code: 'NOT_PURCHASABLE' },
        ],
      },
    };
    await open('/s/demo-store/cart', state, signedIn);
    expect(await screen.findByRole('heading', { level: 1, name: 'Your cart' })).toBeInTheDocument();
    expect(screen.getByText('Price changed from $13.00 to $14.50')).toBeInTheDocument();
    expect(screen.getByText('Only 2 available')).toBeInTheDocument();
    expect(screen.getByText('No longer available')).toBeInTheDocument();
    expect(screen.getByText('Products (4 items)')).toBeInTheDocument();
    expect(screen.getByText('$43.50', { selector: 'dd' })).toBeInTheDocument();
    // The delivery fee is never shown as zero and no payable total is calculated.
    expect(screen.getByText('Confirmed by the store')).toBeInTheDocument();
    expect(screen.queryByText(/\$0\.00/)).not.toBeInTheDocument();
    // Lines that cannot be ordered must be fixed before checkout (FR-CHK-009).
    expect(screen.getByRole('button', { name: 'Continue to checkout' })).toBeDisabled();
    expect(screen.getByText('Fix the items marked above to continue.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'One more Classic Cotton T-Shirt' })).toBeDisabled();
  });

  it('asks before emptying the cart and empties only this store', async () => {
    const state: Backend = {
      calls: [],
      cart: {
        ...emptyCart,
        cartId: 'c',
        items: [
          {
            skuId: SKU.mBlack,
            productName: value('Classic Cotton T-Shirt'),
            quantity: 1,
            unitPrice: usd('14.50'),
            lineTotal: usd('14.50'),
            purchasable: true,
          },
        ],
        subtotal: usd('14.50'),
        itemCount: 1,
      },
    };
    await open('/s/demo-store/cart', state, signedIn);
    await userEvent.click(await screen.findByRole('button', { name: 'Empty cart' }));
    const dialog = screen.getByRole('dialog', { name: 'Empty your cart?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep items' }));
    expect(state.calls.some((c) => c.startsWith('DELETE'))).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Empty cart' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Empty cart' }));
    expect(await screen.findByText('Your cart is empty')).toBeInTheDocument();
    expect(state.calls).toContain('DELETE /api/v1/customer/stores/demo-store/cart');
  });

  it('shows a Khmer storefront', async () => {
    const state: Backend = { calls: [], cart: emptyCart };
    vi.stubGlobal('fetch', backend(state));
    const i18n = await createI18n('km', resources);
    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/s/demo-store/cart']}>
          <App telegram={outside} />
        </MemoryRouter>
      </I18nextProvider>,
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'រទេះរបស់អ្នក' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'ការរុករកហាង' })).toBeInTheDocument();
  });
});

describe('storefront helpers', () => {
  it('multiplies decimal amounts exactly', () => {
    expect(multiply('0.10', 3)).toBe('0.30');
    expect(multiply('14.50', 2)).toBe('29.00');
    expect(multiply('4000', 3)).toBe('12000');
    expect(multiply('19.99', 99)).toBe('1979.01');
  });

  it('goes one level up and accepts only a list of the same store as the way back', () => {
    expect(parentOf('/')).toBeNull();
    expect(parentOf('/s/demo-store')).toBe('/');
    expect(parentOf('/s/demo-store/cart')).toBe('/s/demo-store');
    expect(parentOf(`/s/demo-store/p/${SHIRT}`, '/s/demo-store?q=shirt')).toBe('/s/demo-store?q=shirt');
    expect(parentOf(`/s/demo-store/p/${SHIRT}`, '/s/other-store')).toBe('/s/demo-store');
    expect(parentOf(`/s/demo-store/p/${SHIRT}`, 'https://example.com')).toBe('/s/demo-store');
    expect(parentOf('/unknown')).toBe('/');
  });
});
