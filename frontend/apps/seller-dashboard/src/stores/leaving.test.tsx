import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { backend, json, later, OTHER, problem, renderAt, SESSION, settle, SID, SID2 } from '../test-support';

const BASE = `/seller/stores/${SID}`;
const PRODUCT = {
  productId: 'p1',
  type: 'SIMPLE',
  status: 'DRAFT',
  moderationHidden: false,
  name: { en: 'Rice' },
  basePrice: { amount: '4.00', currency: 'USD' },
  variants: [],
  images: [],
  version: 1,
};
const ACTIVE_STORE = 'telecart.seller.activeStore';

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

it('asks again on Back after signing out and in (M-1)', async () => {
  let out = false;
  backend({
    'GET /seller/auth/sessions': () => json({ items: [] }),
    'GET /seller/auth/session': () => json(out ? { state: 'ANONYMOUS', csrfToken: 'a' } : SESSION),
    'POST /seller/auth/logout': () => {
      out = true;
      return new Response(null, { status: 204 });
    },
    'POST /seller/auth/login': () => {
      out = false;
      return json(SESSION);
    },
  });
  // Signing out from a page with typed work is not held up.
  const { router } = await renderAt(`/stores/${SID}/products/new`);
  await userEvent.type(await screen.findByLabelText('Product name (English)'), 'Dropped by signing out');
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await screen.findByRole('heading', { name: 'Sign in to your seller account' });
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(router.state.location.state).toBeNull();

  await userEvent.type(screen.getByLabelText(/^Username/), 'dara.shop');
  await userEvent.type(screen.getByLabelText(/^Password/), 'synthetic-pass-1');
  await userEvent.click(screen.getByRole('button', { name: /^Sign in/ }));
  await screen.findByRole('heading', { name: /Welcome/ });
  await act(() => router.navigate(`/stores/${SID}/products/new`));
  const name = await screen.findByLabelText('Product name (English)');
  await userEvent.type(name, 'Typed work');
  void router.navigate(-1);
  expect(await screen.findByRole('dialog', { name: 'Leave without saving?' })).toBeInTheDocument();
  expect(name).toHaveValue('Typed work');
});

describe('a late answer after the seller left (M-7)', () => {
  it('of creating a product does not move them back or change the remembered store', async () => {
    const slow = later();
    const { count } = backend(
      { [`POST ${BASE}/products`]: () => slow.answer, [`GET ${BASE}/products/p1`]: () => json(PRODUCT) },
      [{ ...OTHER, storeId: SID, name: 'Dara Shop', slug: 'dara-shop' }, OTHER],
    );
    const { router } = await renderAt(`/stores/${SID}/products/new`);
    await userEvent.type(await screen.findByLabelText('Product name (English)'), 'Rice');
    await userEvent.type(screen.getByLabelText(/^Price \(USD\)/), '4');
    await userEvent.click(screen.getByRole('button', { name: 'Save as draft' }));
    await waitFor(() => expect(count(`POST ${BASE}/products`)).toBe(1));
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Active store' }), SID2);
    await userEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(localStorage.getItem(ACTIVE_STORE)).toBe(SID2));
    const path = router.state.location.pathname;
    slow.send(json(PRODUCT, 201));
    await act(settle);
    expect(router.state.location.pathname).toBe(path);
    expect(localStorage.getItem(ACTIVE_STORE)).toBe(SID2);
  });

  it('of creating a store does not move them to it', async () => {
    const slow = later();
    const { count } = backend({
      'GET /seller/quotas': () => json({ stores: { counted: 1, limit: 3 } }),
      'POST /seller/stores': () => slow.answer,
    });
    const { router } = await renderAt('/stores');
    await userEvent.type(await screen.findByLabelText(/^Store name/), 'Second Shop');
    await userEvent.click(screen.getByRole('button', { name: 'Create store' }));
    await waitFor(() => expect(count('POST /seller/stores')).toBe(1));
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    await userEvent.click(within(nav).getByRole('link', { name: 'Home' }));
    slow.send(json(OTHER, 201));
    await act(settle);
    expect(router.state.location.pathname).toBe('/');
    expect(localStorage.getItem(ACTIVE_STORE)).toBeNull();
  });
});

it('a failed stores request does not offer to create a store in the header (L-3)', async () => {
  const { count } = backend({ 'GET /seller/stores': () => problem(500, 'INTERNAL_ERROR') });
  await renderAt(`/stores/${SID}/products`);
  expect(await screen.findByText('No products yet')).toBeInTheDocument();
  await waitFor(() => expect(count('GET /seller/stores')).toBeGreaterThan(0));
  await act(settle);
  expect(screen.queryByRole('link', { name: /Create/ })).not.toBeInTheDocument();
});

describe('typed text that is not saved yet (B4)', () => {
  const VARIANT = {
    variantId: 'v1',
    skuId: 'v1',
    skuCode: 'SKU-1',
    attributeValues: [],
    active: true,
    version: 0,
  };
  const CATEGORY = { categoryId: 'c1', name: { en: 'Tea' }, version: 0, productCount: 0 };
  const BALANCE = {
    skuId: 'v1',
    productId: 'p1',
    productName: { en: 'Rice' },
    skuCode: 'SKU-1',
    onHand: 5,
    reserved: 0,
    available: 5,
    version: 2,
  };
  const routes = {
    [`GET ${BASE}/categories`]: () => json({ items: [CATEGORY] }),
    [`GET ${BASE}/products/p1`]: () => json({ ...PRODUCT, variants: [VARIANT] }),
    [`GET ${BASE}/inventory`]: () => json({ items: [BALANCE], total: 1 }),
    'GET /seller/business-profile': () => json({ version: 1, sellerType: 'INDIVIDUAL', legalName: 'Dara' }),
  };

  it.each([
    ['a new category', `/stores/${SID}/categories`, [], 'Category name (English)'],
    ['a renamed category', `/stores/${SID}/categories`, [/^Rename/], 'Category name (English)'],
    ['the business profile', '/verification', [], /^Trading name/],
    ['a product code', `/stores/${SID}/products/p1`, [/^Product code/, /^Edit/], /^Product code/],
    ['a stock change', `/stores/${SID}/inventory`, [/^Adjust/], /^Reason/],
  ] as const)('asks before %s is lost, above any dialog', async (_name, path, open, label) => {
    backend(routes);
    const { router } = await renderAt(path);
    for (const name of open)
      await userEvent.click((await screen.findAllByRole('button', { name }))[0] as HTMLElement);
    const scope = open.length ? within(await screen.findByRole('dialog')) : screen;
    const field = (await scope.findAllByLabelText(label))[0] as HTMLElement;
    await userEvent.type(field, 'x');
    act(() => void router.navigate('/'));
    const question = await screen.findByRole('dialog', { name: 'Leave without saving?' });
    expect([...document.querySelectorAll('[role="dialog"]')].at(-1)).toBe(question);
    expect(router.state.location.pathname).toBe(path);
    await userEvent.click(within(question).getByRole('button', { name: 'Keep editing' }));
    expect(field).toHaveDisplayValue(/x$/);
  });

  it('does not ask after the business profile was saved', async () => {
    backend({
      ...routes,
      'PUT /seller/business-profile': () => json({ version: 2 }),
    });
    const { router } = await renderAt('/verification');
    await userEvent.type(await screen.findByLabelText(/^Trading name/), 'Dara Crafts');
    await userEvent.click(screen.getByRole('button', { name: 'Save business profile' }));
    expect(await screen.findByText('Business profile saved.')).toBeInTheDocument();
    act(() => void router.navigate('/'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });
});
