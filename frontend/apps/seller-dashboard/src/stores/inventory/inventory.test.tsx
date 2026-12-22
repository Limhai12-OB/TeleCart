import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { backend, json, later, OTHER, problem, renderAt, SID, SID2, STORE } from '../../test-support';

const BASE = `/seller/stores/${SID}`;
const LIST = `GET ${BASE}/inventory`;
const ADJUST = `POST ${BASE}/inventory/adjustments`;
const SETTINGS = `GET ${BASE}/inventory/low-stock-settings`;
const row = (n: number, onHand: number, version = n) => ({
  skuId: `v${n}`,
  skuCode: `SKU-${n}`,
  productId: `p${n}`,
  productName: { en: `Tea ${n}` },
  attributeValues: [],
  onHand,
  reserved: 0,
  available: onHand,
  effectiveThreshold: 5,
  availability: onHand === 0 ? 'OUT_OF_STOCK' : 'IN_STOCK',
  version,
});
const noSettings = { [SETTINGS]: () => problem(404, 'NOT_FOUND') };
const more = (n: number) => screen.findByRole('button', { name: `One more: Tea ${n}` });
const openRow = async (n: number) => {
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^Save\\s*SKU-${n}$`) }));
  return screen.getByRole('dialog', { name: `Adjust stock: Tea ${n}` });
};
const question = () => screen.findByRole('dialog', { name: 'Leave without saving?' });

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('stock changed elsewhere (M-4)', () => {
  async function conflict() {
    let stock = row(1, 8, 1);
    const { calls, count } = backend({
      ...noSettings,
      [LIST]: () => json({ items: [stock, row(2, 9)] }),
      [ADJUST]: (body) =>
        (body as { expectedVersion: number }).expectedVersion === stock.version
          ? json(stock, 201)
          : problem(412, 'VERSION_CONFLICT'),
    });
    await renderAt(`/stores/${SID}/inventory`);
    await userEvent.click(await more(1));
    await userEvent.click(await more(1));
    await userEvent.click(await more(2));
    stock = row(1, 5, 2);
    const dialog = await openRow(1);
    await userEvent.type(within(dialog).getByLabelText(/^Reason/), 'Delivery');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save adjustment' }));
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('The stock was changed elsewhere. It is now 5; it was 8.');
    return { dialog, calls, posts: () => count(ADJUST) };
  }

  it('shows the new number, keeps the quantity and sends again only when the seller saves', async () => {
    const { dialog, calls, posts } = await conflict();
    expect(within(dialog).getByLabelText(/^Quantity/)).toHaveValue('2');
    expect(within(dialog).getByLabelText(/^Reason/)).toHaveValue('Delivery');
    expect(within(dialog).getByText('In stock after this change: 7 (can sell 7).')).toBeInTheDocument();
    expect(posts()).toBe(1);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save adjustment' }));
    expect(await screen.findByText('Stock updated.')).toBeInTheDocument();
    expect(posts()).toBe(2);
    expect(calls.filter((c) => c.key === ADJUST)[1]?.body).toMatchObject({
      quantityDelta: '2',
      expectedVersion: 2,
    });
    expect(await screen.findByLabelText('In stock: Tea 2')).toHaveValue('10');
  });

  it('keeps every typed number and says on the row what it was based on', async () => {
    const { dialog } = await conflict();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByLabelText('In stock: Tea 1')).toHaveValue('10');
    expect(screen.getByLabelText('In stock: Tea 2')).toHaveValue('10');
    expect(screen.getByText('Changed elsewhere: now 5, it was 8 when you typed.')).toBeInTheDocument();
    // Opened again from the row, the dialog still says so beside the new difference (10 - 5).
    const again = await openRow(1);
    expect(within(again).getByRole('alert')).toHaveTextContent('It is now 5; it was 8.');
    expect(within(again).getByLabelText(/^Quantity/)).toHaveValue('5');
  });

  it('a save that ends after the dialog was closed keeps a number typed since', async () => {
    const slow = later();
    backend({
      ...noSettings,
      [LIST]: () => json({ items: [row(1, 8), row(2, 9)] }),
      [ADJUST]: () => slow.answer,
    });
    await renderAt(`/stores/${SID}/inventory`);
    await userEvent.click(await more(1));
    const dialog = await openRow(1);
    await userEvent.type(within(dialog).getByLabelText(/^Reason/), 'Delivery');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save adjustment' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await userEvent.click(await more(1));
    slow.send(json(row(1, 9), 201));
    expect(await screen.findByText('Stock updated.')).toBeInTheDocument();
    expect(await screen.findByLabelText('In stock: Tea 1')).toHaveValue('10');
  });
});

describe('unsaved stock and settings (M-5)', () => {
  it('asks before typed numbers are lost: history, store switch and Back', async () => {
    backend({ ...noSettings, [LIST]: () => json({ items: [row(1, 8)] }) }, [STORE, OTHER]);
    const { router } = await renderAt(`/stores/${SID}/inventory`);
    await userEvent.click(await more(1));
    const path = router.state.location.pathname;
    const keep = async () => {
      const dialog = await question();
      expect(within(dialog).getByText('Your changes on this page have not been saved.')).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Keep editing' }));
      expect(router.state.location.pathname).toBe(path);
      expect(screen.getByLabelText('In stock: Tea 1')).toHaveValue('9');
    };
    await userEvent.click(screen.getByRole('link', { name: 'Stock history' }));
    await keep();
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Active store' }), SID2);
    await keep();
    // Back to the original number: nothing to ask about.
    await userEvent.click(screen.getByRole('button', { name: 'One less: Tea 1' }));
    await userEvent.click(screen.getByRole('link', { name: 'Stock history' }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/history$/));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('the same number written with a zero in front is not a change', async () => {
    backend({ ...noSettings, [LIST]: () => json({ items: [row(1, 8)] }) });
    const { router } = await renderAt(`/stores/${SID}/inventory`);
    const stock = await screen.findByLabelText('In stock: Tea 1');
    await userEvent.type(stock, '08', { initialSelectionStart: 0, initialSelectionEnd: 1 });
    expect(stock).toHaveValue('8');
    await userEvent.click(screen.getByRole('link', { name: 'Stock history' }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/history$/));
  });

  it('says when a changed row is hidden by the filter', async () => {
    let items = [row(1, 8), row(2, 9)];
    backend({ ...noSettings, [LIST]: () => json({ items }) });
    await renderAt(`/stores/${SID}/inventory`);
    await userEvent.click(await more(1));
    const text = '1 unsaved change is on another page or hidden by the search or filter.';
    expect(screen.queryByText(text)).not.toBeInTheDocument();
    items = [row(2, 9)];
    await userEvent.click(screen.getByRole('button', { name: 'Running low' }));
    expect(await screen.findByText(text)).toBeInTheDocument();
    items = [row(1, 8), row(2, 9)];
    await userEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(await screen.findByLabelText('In stock: Tea 1')).toHaveValue('9');
    expect(screen.queryByText(text)).not.toBeInTheDocument();
  });

  it('asks before typed store settings are lost, and not after they were saved', async () => {
    // The server stores the phone number in another form than the seller typed it.
    const saved = { ...STORE, version: 1, contact: { phone: '+85512345678' } };
    backend({
      [`PATCH ${BASE}`]: () => json(saved),
      'GET /seller/quotas': () => json({ stores: { counted: 1, limit: 3 } }),
    });
    const { router } = await renderAt(`/stores/${SID}`);
    await userEvent.type(await screen.findByLabelText(/^Contact phone/), '012 345 678');
    await act(() => router.navigate('/stores'));
    await userEvent.click(within(await question()).getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByLabelText(/^Contact phone/)).toHaveValue('012 345 678');
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(await screen.findByText(/saved/i)).toBeInTheDocument();
    await act(() => router.navigate('/stores'));
    expect(router.state.location.pathname).toBe('/stores');
  });

  const text = { en: 'Text' };
  const zone = {
    zoneId: 'z1',
    name: { en: 'City' },
    fee: { amount: '1.50', currency: 'USD' },
    active: true,
  };
  // Delivery fees are agreed per order now (PROMPT-014B.1); the earlier area stays stored and is not edited here.
  const delivery = {
    deliveryEnabled: true,
    deliveryByAppEnabled: false,
    deliveryByStoreEnabled: true,
    pickupEnabled: true,
    pickup: { enabled: true, location: 'Synthetic stall' },
    zones: [zone],
    version: 1,
  };
  const policy = {
    policyVersionId: 'v1',
    versionNumber: 1,
    returnWindowDays: 7,
    returnConditions: text,
    deliveryFeeRefundable: 'NO',
    policyModel: 'CUSTOM',
    effectiveFrom: '2026-12-18T01:00:00Z',
  };
  const disclosures = {
    publicSellerName: 'Dara Shop',
    showRegistration: false,
    sections: [],
    legalStatus: 'INCOMPLETE',
    version: 1,
  };
  const transfer = {
    method: 'BANK_TRANSFER',
    enabled: true,
    accountName: 'Synthetic Seller',
    bankName: 'Synthetic Bank',
    status: 'ENABLED',
    version: 1,
  };
  const alerts = { defaultThreshold: 5, quantityDisplay: 'STATE', soldOutDisplay: 'SHOW', version: 1 };
  it.each([
    ['delivery', 'fulfillment-settings', delivery, /^Pickup location/, 'Synthetic kiosk', /^Save/],
    ['disclosures', 'disclosures', disclosures, /name/i, 'Dara', /^Save/],
    ['payments', 'payment-settings', { methods: [transfer] }, /^Account number/, '000000000', /^Save/],
    ['inventory', 'inventory/low-stock-settings', alerts, /^Low-stock alert/, '9', /^Save settings/],
  ])('%s: asks only between typing and saving', async (page, resource, loaded, field, typed, save) => {
    const answer = () => json(loaded);
    backend({
      [LIST]: () => json({ items: [] }),
      [`GET ${BASE}/${resource}`]: answer,
      [`PUT ${BASE}/${resource}`]: answer,
      [`PATCH ${BASE}/${resource}`]: answer,
      [`POST ${BASE}/${resource}`]: answer,
      [`PUT ${BASE}/payment-settings/methods/BANK_TRANSFER`]: answer,
      'GET /seller/quotas': () => json({ stores: { counted: 1, limit: 3 } }),
    });
    const { router } = await renderAt(`/stores/${SID}/${page}`);
    const here = router.state.location.pathname;
    const find = async () => {
      const found = (await screen.findAllByLabelText(field))[0];
      if (!found) throw new Error('the field is missing');
      return found;
    };
    // Loaded values are not unsaved changes.
    await find();
    await act(() => router.navigate('/stores'));
    expect(router.state.location.pathname).toBe('/stores');
    await act(() => router.navigate(here));
    const input = await find();
    await userEvent.clear(input);
    await userEvent.type(input, typed);
    await act(() => router.navigate('/stores'));
    await userEvent.click(within(await question()).getByRole('button', { name: 'Keep editing' }));
    expect(await find()).toHaveValue(typed);
    await userEvent.click(screen.getByRole('button', { name: save }));
    await waitFor(() => expect(document.querySelector('.tc-alert--success')).not.toBeNull());
    await act(() => router.navigate('/stores'));
    expect(router.state.location.pathname).toBe('/stores');
  });

  it('policies: asks only between choosing a return option and saving it', async () => {
    const posted: unknown[] = [];
    backend({
      [LIST]: () => json({ items: [] }),
      [`GET ${BASE}/policies`]: () => json({ items: [policy] }),
      [`POST ${BASE}/policies`]: (body) => {
        posted.push(body);
        return json({
          ...policy,
          versionNumber: 2,
          policyModel: 'STANDARD',
          returnPreference: 'EXCHANGES_7_DAYS',
        });
      },
      [`GET ${BASE}/platform-policies`]: () =>
        json({ items: [], allAcknowledged: false, status: 'UNAVAILABLE' }),
      'GET /seller/quotas': () => json({ stores: { counted: 1, limit: 3 } }),
    });
    const { router } = await renderAt(`/stores/${SID}/policies`);
    const here = router.state.location.pathname;
    // The earlier written policy is shown as such, and loading it is not an unsaved change.
    expect(await screen.findByText(/earlier written return policy stays in force/)).toBeInTheDocument();
    await act(() => router.navigate('/stores'));
    expect(router.state.location.pathname).toBe('/stores');
    await act(() => router.navigate(here));
    await userEvent.click(await screen.findByRole('radio', { name: /Exchanges within 7 days/ }));
    await act(() => router.navigate('/stores'));
    await userEvent.click(within(await question()).getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByRole('radio', { name: /Exchanges within 7 days/ })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Save return choice' }));
    await waitFor(() => expect(document.querySelector('.tc-alert--success')).not.toBeNull());
    expect(posted).toEqual([{ returnPreference: 'EXCHANGES_7_DAYS' }]);
    await act(() => router.navigate('/stores'));
    expect(router.state.location.pathname).toBe('/stores');
  });
});

describe('a sold-out option (M-6)', () => {
  const type = (dialog: HTMLElement) => within(dialog).getByRole('combobox', { name: 'Type of change' });

  it.each([
    ['had stock before', 4, 'RESTOCK'],
    ['never had stock', 0, 'INITIAL_STOCK'],
  ])('that %s starts with the right type', async (_, version, expected) => {
    backend({ ...noSettings, [LIST]: () => json({ items: [row(1, 0, version)] }) });
    await renderAt(`/stores/${SID}/inventory`);
    await userEvent.click(await more(1));
    const select = type(await openRow(1));
    expect(select).toHaveValue(expected);
    expect(within(select).getByRole('option', { name: 'Initial stock' })).toBeInTheDocument();
  });

  it('explains on the field when the server refuses initial stock', async () => {
    backend({
      ...noSettings,
      [LIST]: () => json({ items: [row(1, 0, 4)] }),
      [ADJUST]: () =>
        problem(422, 'VALIDATION_FAILED', {
          errors: [{ field: 'type', code: 'VALIDATION_FAILED', message: 'Raw server text' }],
        }),
    });
    await renderAt(`/stores/${SID}/inventory`);
    await userEvent.click(await more(1));
    const dialog = await openRow(1);
    await userEvent.selectOptions(type(dialog), 'INITIAL_STOCK');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save adjustment' }));
    expect(await within(dialog).findByText(/initial stock is recorded only once/)).toBeInTheDocument();
    expect(type(dialog)).toHaveAttribute('aria-invalid', 'true');
    expect(dialog).not.toHaveTextContent('Raw server text');
    await userEvent.selectOptions(type(dialog), 'RESTOCK');
    expect(type(dialog)).not.toHaveAttribute('aria-invalid');
  });
});
