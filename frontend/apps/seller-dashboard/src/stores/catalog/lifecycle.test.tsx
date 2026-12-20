import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { backend, json, later, renderAt, SID, STORE } from '../../test-support';

const BASE = `/seller/stores/${SID}`;
const SHIRT = {
  productId: 'p1',
  type: 'VARIABLE',
  status: 'DRAFT',
  moderationHidden: false,
  name: { en: 'Shirt' },
  basePrice: { amount: '4.00', currency: 'USD' },
  attributes: [{ name: { km: 'ពណ៌', en: 'Color' }, values: [{ km: 'ក្រហម', en: 'Red' }] }],
  variants: [],
  images: [],
  version: 1,
};
const add = () => screen.queryAllByRole('link', { name: /add.*product|new product/i });

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('adding products by store status (B3)', () => {
  it.each([
    ['SUSPENDED', /suspended and cannot take new orders/],
    ['CLOSING', /closing and cannot take new orders/],
    ['CLOSED', /This store is closed/],
  ])('is not promoted when %s, with the reason', async (status, reason) => {
    backend({}, [{ ...STORE, status }]);
    await renderAt(`/stores/${SID}/products`);
    expect(await screen.findByText('No products yet')).toBeInTheDocument();
    expect(screen.getByText(reason)).toBeInTheDocument();
    expect(add()).toHaveLength(0);
    expect(screen.queryByText(/Add your first product/)).not.toBeInTheDocument();
  });

  it('is promoted in a draft store', async () => {
    backend({});
    await renderAt(`/stores/${SID}/products`);
    expect(await screen.findByText(/^Add your first product\. It stays/)).toBeInTheDocument();
    expect(add().length).toBeGreaterThan(0);
  });

  it('keeps the products of a suspended store editable', async () => {
    backend({ [`GET ${BASE}/products/p1`]: () => json(SHIRT) }, [{ ...STORE, status: 'SUSPENDED' }]);
    await renderAt(`/stores/${SID}/products/p1`);
    expect(await screen.findByLabelText('Product name (English)')).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
  });
});

describe('option texts in Khmer and English (FR-CAT-004)', () => {
  it('saves both names and keeps the Khmer text of stored and template values', async () => {
    const { calls } = backend({
      [`GET ${BASE}/products/p1`]: () => json(SHIRT),
      [`PATCH ${BASE}/products/p1`]: () => json(SHIRT),
      'GET /seller/attribute-templates': () =>
        json({
          items: [{ templateId: 't1', name: { km: 'ទំហំ', en: 'Size' }, values: [{ km: 'តូច', en: 'Small' }] }],
        }),
    });
    await renderAt(`/stores/${SID}/products/p1`);
    expect(await screen.findByLabelText(/^Option type \(Khmer\)/)).toHaveValue('ពណ៌');
    await userEvent.type(screen.getByLabelText(/^Choices/), ', Blue, ខ្មៅ');
    await screen.findByRole('option', { name: 'Size' });
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /template/i }), 't1');
    await userEvent.click(screen.getByRole('button', { name: 'Save option types' }));
    await waitFor(() => expect(calls.some((c) => c.init.method === 'PATCH')).toBe(true));
    expect(calls.find((c) => c.init.method === 'PATCH')?.body).toEqual({
      attributes: [
        {
          name: { km: 'ពណ៌', en: 'Color' },
          values: [{ km: 'ក្រហម', en: 'Red' }, { en: 'Blue' }, { km: 'ខ្មៅ' }],
        },
        { name: { km: 'ទំហំ', en: 'Size' }, values: [{ km: 'តូច', en: 'Small' }] },
      ],
    });
  });
});

describe('forms that the answer replaces are locked while sent (B6)', () => {
  it('product details and the new category', async () => {
    const product = later();
    const category = later();
    backend({
      [`GET ${BASE}/products/p1`]: () => json(SHIRT),
      [`PATCH ${BASE}/products/p1`]: () => product.answer,
      [`POST ${BASE}/categories`]: () => category.answer,
    });
    const { router } = await renderAt(`/stores/${SID}/products/p1`);
    const name = await screen.findByLabelText('Product name (English)');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(name).toBeDisabled();
    product.send(json(SHIRT));
    await waitFor(() => expect(name).toBeEnabled());

    void router.navigate(`/stores/${SID}/categories`);
    const field = await screen.findByLabelText('Category name (English)');
    await userEvent.type(field, 'Tea');
    const form = within(field.closest('form') as HTMLElement);
    await userEvent.click(form.getByRole('button', { name: /Add category/ }));
    expect(field).toBeDisabled();
    category.send(json({ categoryId: 'c1', name: { en: 'Tea' } }, 201));
    await waitFor(() => expect(field).toBeEnabled());
    expect(field).toHaveValue('');
  });
});
