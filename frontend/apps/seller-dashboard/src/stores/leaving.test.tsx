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
