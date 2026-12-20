import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { backend, json, OTHER, problem, renderAt, SESSION, SID, SID2, STORE } from '../test-support';

const BASE = `/seller/stores/${SID}`;
const PRODUCT = {
  productId: 'p1',
  type: 'SIMPLE',
  status: 'DRAFT',
  moderationHidden: false,
  name: { en: 'Green tea' },
  basePrice: { amount: '2.50', currency: 'USD' },
  variants: [
    {
      variantId: 'v1',
      skuId: 'v1',
      skuCode: 'SKU-1',
      attributeValues: [],
      active: true,
      available: 0,
      version: 0,
    },
  ],
  images: [],
  version: 1,
};
const fieldProblem = (field: string, code = 'VALIDATION_FAILED') =>
  problem(422, 'VALIDATION_FAILED', { errors: [{ field, code, message: 'Raw server text' }] });

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('unsaved changes in the product editor', () => {
  const editor = () => backend({ [`GET ${BASE}/products/p1`]: () => json(PRODUCT) }, [STORE, OTHER]);
  const typeName = async () => {
    const name = await screen.findByLabelText('Product name (English)');
    await userEvent.type(name, ' XL');
    expect(screen.getByText('You have unsaved changes.')).toBeInTheDocument();
    return name;
  };
  const question = () => screen.findByRole('dialog', { name: 'Leave without saving?' });

  it('asks in our own dialog, keeps the typing on "Keep editing" and leaves on request', async () => {
    const native = [vi.fn(() => true), vi.fn()] as const;
    vi.stubGlobal('confirm', native[0]);
    vi.stubGlobal('alert', native[1]);
    editor();
    const { router } = await renderAt(`/stores/${SID}/products/p1`);
    const name = await typeName();
    await userEvent.click(screen.getByRole('link', { name: 'Back to products' }));
    await userEvent.click(within(await question()).getByRole('button', { name: 'Keep editing' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/stores/${SID}/products/p1`);
    expect(name).toHaveValue('Green tea XL');
    await userEvent.click(screen.getByRole('link', { name: 'Back to products' }));
    await userEvent.click(within(await question()).getByRole('button', { name: 'Leave without saving' }));
    expect(await screen.findByText('No products yet')).toBeInTheDocument();
    expect(native[0]).not.toHaveBeenCalled();
    expect(native[1]).not.toHaveBeenCalled();
  });

  it("asks on the browser's back button", async () => {
    editor();
    const { router } = await renderAt(`/stores/${SID}/products`);
    await screen.findByText('No products yet');
    await act(() => router.navigate(`/stores/${SID}/products/p1`));
    await typeName();
    await act(() => router.navigate(-1));
    expect(await question()).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/stores/${SID}/products/p1`);
  });

  it('does not change the active store when the seller cancels a store switch', async () => {
    editor();
    await renderAt(`/stores/${SID}/products/p1`);
    await typeName();
    const selector = await screen.findByRole('combobox', { name: 'Active store' });
    await userEvent.selectOptions(selector, SID2);
    await userEvent.click(within(await question()).getByRole('button', { name: 'Keep editing' }));
    expect(selector).toHaveValue(SID);
    expect(localStorage.getItem('telecart.seller.activeStore')).toBe(SID);
  });

  it('never asks after discarding or after saving', async () => {
    backend({
      [`GET ${BASE}/products/p1`]: () => json(PRODUCT),
      [`PATCH ${BASE}/products/p1`]: (body) => json({ ...PRODUCT, ...(body as object), version: 2 }),
    });
    await renderAt(`/stores/${SID}/products/p1`);
    const name = await typeName();
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(name).toHaveValue('Green tea');
    expect(screen.queryByText('You have unsaved changes.')).not.toBeInTheDocument();
    await typeName();
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Product saved.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Back to products' }));
    expect(await screen.findByText('No products yet')).toBeInTheDocument();
  });

  it('never holds up signing out', async () => {
    let out = false;
    backend({
      [`GET ${BASE}/products/p1`]: () => json(PRODUCT),
      'GET /seller/auth/session': () => json(out ? { state: 'ANONYMOUS', csrfToken: 'a' } : SESSION),
      'POST /seller/auth/logout': () => {
        out = true;
        return new Response(null, { status: 204 });
      },
    });
    const { router } = await renderAt(`/stores/${SID}/products/p1`);
    await typeName();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(
      await screen.findByRole('heading', { name: 'Sign in to your seller account' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('never holds up the session lock', async () => {
    let locked = false;
    backend({
      [`GET ${BASE}/products/p1`]: () => json(PRODUCT),
      'GET /seller/auth/session': () =>
        json(locked ? { state: 'LOCKED', username: 'dara.shop', csrfToken: 'l' } : SESSION),
      [`PATCH ${BASE}/products/p1`]: () => {
        locked = true;
        return problem(401, 'SESSION_LOCKED');
      },
    });
    await renderAt(`/stores/${SID}/products/p1`);
    await typeName();
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('heading', { name: 'Session locked' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('product editor', () => {
  it('links the fixed product type to its explanation (S-14)', async () => {
    backend({ [`GET ${BASE}/products/p1`]: () => json(PRODUCT) });
    await renderAt(`/stores/${SID}/products/p1`);
    const hint = await screen.findByText('This cannot be changed after the product is created.');
    const type = hint.closest('[role="group"]');
    expect(type).toHaveAttribute('aria-describedby', hint.id);
    within(type as HTMLElement)
      .getAllByRole('radio')
      .forEach((r) => expect(r).toBeDisabled());
  });

  it('explains a refused "Show in store" without the server text', async () => {
    backend({
      [`GET ${BASE}/products/p1`]: () => json(PRODUCT),
      [`POST ${BASE}/products/p1/status-transitions`]: () => fieldProblem('variants'),
    });
    await renderAt(`/stores/${SID}/products/p1`);
    await userEvent.click(await screen.findByRole('button', { name: 'Show in store' }));
    expect(await screen.findByText(/Set a price above zero/)).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('Raw server text');
  });

  it('names a reached product limit in plain words', async () => {
    backend({
      [`POST ${BASE}/products`]: () => problem(409, 'QUOTA_EXCEEDED', { detail: 'Raw server text' }),
    });
    await renderAt(`/stores/${SID}/products/new`);
    await userEvent.type(await screen.findByLabelText('Product name (English)'), 'Rice');
    await userEvent.type(screen.getByLabelText(/^Price \(USD\)/), '4');
    await userEvent.click(screen.getByRole('button', { name: 'Save as draft' }));
    expect(await screen.findByText(/reached its product limit/)).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('Raw server text');
  });
});

describe('stock, one row at a time (SW-04)', () => {
  const row = (n: number, onHand: number, reserved = 0) => ({
    skuId: `v${n}`,
    skuCode: `SKU-${n}`,
    productId: `p${n}`,
    productName: { en: `Tea ${n}` },
    attributeValues: [],
    onHand,
    reserved,
    available: onHand - reserved,
    effectiveThreshold: 5,
    availability: 'IN_STOCK',
    version: n,
  });

  it('sends nothing until Save on the row, then only that row with a reason', async () => {
    const { calls } = backend({
      [`GET ${BASE}/inventory`]: () => json({ items: [row(1, 8), row(2, 9)] }),
      [`GET ${BASE}/inventory/low-stock-settings`]: () => problem(404, 'NOT_FOUND'),
      [`POST ${BASE}/inventory/adjustments`]: () => json(row(1, 10), 201),
    });
    await renderAt(`/stores/${SID}/inventory`);
    const more = await screen.findByRole('button', { name: 'One more: Tea 1' });
    await userEvent.click(more);
    await userEvent.click(more);
    await userEvent.click(screen.getByRole('button', { name: 'One less: Tea 2' }));
    expect(screen.getByLabelText('In stock: Tea 1')).toHaveValue('10');
    const posts = () => calls.filter((c) => c.key.startsWith('POST '));
    expect(posts()).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: /^Save\s*SKU-1$/ }));
    const dialog = screen.getByRole('dialog', { name: 'Adjust stock: Tea 1' });
    expect(within(dialog).getByLabelText(/^Quantity/)).toHaveValue('2');
    expect(within(dialog).getByRole('button', { name: 'Save adjustment' })).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/^Reason/), 'Delivery');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save adjustment' }));
    expect(await screen.findByText('Stock updated.')).toBeInTheDocument();
    expect(posts().map((c) => c.body)).toEqual([
      { skuId: 'v1', type: 'RESTOCK', quantityDelta: '2', reasonNote: 'Delivery', expectedVersion: 1 },
    ]);
    // The number typed for the other row is still there, waiting for its own Save.
    expect(await screen.findByLabelText('In stock: Tea 2')).toHaveValue('8');
    expect(screen.getByRole('button', { name: /^Save\s*SKU-2$/ })).toBeInTheDocument();
  });

  it('does not step below the stock held for orders and explains a lower typed number', async () => {
    backend({
      [`GET ${BASE}/inventory`]: () => json({ items: [row(1, 3, 3)] }),
      [`GET ${BASE}/inventory/low-stock-settings`]: () => problem(404, 'NOT_FOUND'),
    });
    await renderAt(`/stores/${SID}/inventory`);
    const input = await screen.findByLabelText('In stock: Tea 1');
    expect(screen.getByRole('button', { name: 'One less: Tea 1' })).toBeDisabled();
    await userEvent.clear(input);
    await userEvent.type(input, '1');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    await userEvent.click(screen.getByRole('button', { name: /^Save\s*SKU-1$/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/below the 3 held for orders/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Save adjustment' })).toBeDisabled();
  });
});

describe('store settings', () => {
  it('never carries typed values into another store', async () => {
    backend({}, [STORE, OTHER]);
    await renderAt(`/stores/${SID}`);
    const name = await screen.findByLabelText(/^Store name/);
    await userEvent.type(name, ' changed');
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Active store' }), SID2);
    await userEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }));
    await waitFor(() => expect(screen.getByLabelText(/^Store name/)).toHaveValue('Second Shop'));
  });

  it('offers a colour picker that stays in step with the checked text (AUD-04)', async () => {
    const { count } = backend({ [`PATCH ${BASE}`]: () => json(STORE) });
    await renderAt(`/stores/${SID}`);
    const code = await screen.findByLabelText(/^Theme colour/);
    const picker = screen.getByLabelText('Pick a theme colour');
    await userEvent.type(code, 'blue');
    expect(code).toHaveAttribute('aria-invalid', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(count(`PATCH ${BASE}`)).toBe(0);
    await userEvent.clear(code);
    await userEvent.type(code, '#1E5AA8');
    expect(code).not.toHaveAttribute('aria-invalid');
    expect(picker).toHaveValue('#1e5aa8');
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    await waitFor(() => expect(count(`PATCH ${BASE}`)).toBe(1));
  });

  it('closes a store only from its own page, after the link name and the confirmation (AUD-05)', async () => {
    const { calls } = backend({
      [`POST ${BASE}/closure`]: () => json({ ...STORE, status: 'CLOSED' }),
    });
    await renderAt(`/stores/${SID}/pause-or-close`);
    const close = await screen.findByRole('button', { name: 'Close store' });
    expect(screen.getByText('Only a published store can be paused.')).toBeInTheDocument();
    expect(close).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Type dara-shop to confirm'), 'dara-shop');
    expect(close).toBeDisabled();
    await userEvent.click(screen.getByLabelText('I understand that this cannot be undone.'));
    expect(close).toBeEnabled();
    expect(calls.some((c) => c.key.startsWith('POST '))).toBe(false);
  });

  it('keeps its title and can try again when the store cannot be loaded', async () => {
    let fail = true;
    backend({ [`GET ${BASE}`]: () => (fail ? problem(500, 'INTERNAL_ERROR') : json(STORE)) });
    await renderAt(`/stores/${SID}/products`);
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByRole('heading', { level: 1, name: 'Products' })).toBeInTheDocument();
    fail = false;
    await userEvent.click(retry);
    expect(await screen.findByText('No products yet')).toBeInTheDocument();
  });

  it('shows our text, not the server text, for a refused field', async () => {
    backend({ [`PATCH ${BASE}`]: () => fieldProblem('contact.phone', 'PHONE_INVALID') });
    await renderAt(`/stores/${SID}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Save profile' }));
    await waitFor(() => expect(screen.getByLabelText(/phone/i)).toHaveAttribute('aria-invalid', 'true'));
    expect(document.body).not.toHaveTextContent('Raw server text');
  });
});
