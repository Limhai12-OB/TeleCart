import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { backend, json, OTHER, problem, renderAt, SID, SID2, STORE } from './test-support';

const CHECKLIST = `GET /seller/stores/${SID}/publication-checklist`;
const todo = {
  ready: false,
  items: [
    { code: 'STORE_NAME', satisfied: true },
    { code: 'LEGAL_APPROVAL', satisfied: false, blockedBy: 'OI-019' },
    { code: 'ACTIVE_PRODUCT', satisfied: false },
  ],
};

describe('Home (SW-01, S-7, S-9, S-12, S-13)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('says honestly that this is an early build and what already works (S-7)', async () => {
    backend({}, []);
    await renderAt('/');
    expect(
      await screen.findByText('Early build. Orders and payments arrive in a later release.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/add products and stock/)).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Create your first store' })).toHaveAttribute(
      'href',
      '/stores',
    );
  });

  it.each([
    ['DRAFT', 'Finish setting up Dara Shop', `/stores/${SID}/publication`],
    ['PUBLISHED', 'Dara Shop is live', `/stores/${SID}`],
    ['PAUSED', 'Dara Shop is paused', `/stores/${SID}/publication`],
    ['SUSPENDED', 'Dara Shop is suspended', `/stores/${SID}`],
    ['CLOSING', 'Dara Shop is closing', `/stores/${SID}`],
    ['CLOSED', 'Dara Shop is closed', `/stores/${SID}`],
  ])('explains a %s store and leads to the right place (S-9)', async (status, title, href) => {
    const { count } = backend({}, [{ ...STORE, status }]);
    await renderAt('/');
    expect(await screen.findByRole('link', { name: title })).toHaveAttribute('href', href);
    // Only a store that can still go live has setup steps. A suspended, closing or closed store is
    // not offered "Add product" as its main action (L-6).
    expect(count(CHECKLIST)).toBe(['DRAFT', 'PAUSED'].includes(status) ? 1 : 0);
    expect(screen.queryAllByRole('link', { name: 'Add product' })).toHaveLength(
      ['SUSPENDED', 'CLOSING', 'CLOSED'].includes(status) ? 0 : 1,
    );
  });

  it('shows the next step that waits for the seller, never an internal code', async () => {
    backend({ [CHECKLIST]: () => json(todo) });
    await renderAt('/');
    expect(await screen.findByText('1 of 3 ready')).toBeInTheDocument();
    expect(screen.getByText('Next: At least one product in your store with a price')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/OI-\d|ACTIVE_PRODUCT/);
  });

  it('names an unknown requirement without its code', async () => {
    backend({
      [CHECKLIST]: () => json({ ready: false, items: [{ code: 'NEW_RULE', satisfied: false }] }),
    });
    await renderAt('/');
    expect(await screen.findByText('Next: Another requirement')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('NEW_RULE');
  });

  it('says when only TeleCart has something left to do', async () => {
    backend({ [CHECKLIST]: () => json({ ready: false, items: todo.items.slice(0, 2) }) });
    await renderAt('/');
    expect(await screen.findByText('Waiting for TeleCart. Nothing to do on your side.')).toBeInTheDocument();
  });

  it('shows a failed checklist with a retry that works (S-12)', async () => {
    let fail = true;
    backend({ [CHECKLIST]: () => (fail ? problem(500, 'INTERNAL_ERROR') : json(todo)) });
    await renderAt('/');
    expect(await screen.findByText('The setup steps could not be loaded.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Finish setting up Dara Shop' })).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('1 of 3 ready')).toBeInTheDocument();
    expect(screen.queryByText('The setup steps could not be loaded.')).not.toBeInTheDocument();
  });

  it('does not claim that everything is done when the account could not be loaded', async () => {
    backend({ 'GET /seller/account': () => problem(500, 'INTERNAL_ERROR') }, [
      { ...STORE, status: 'PUBLISHED' },
    ]);
    await renderAt('/');
    expect(await screen.findByText('Some information could not be loaded.')).toBeInTheDocument();
    expect(screen.queryByText('Nothing needs your attention right now.')).not.toBeInTheDocument();
  });

  it('asks which store to work on when there are several and none is remembered (S-13)', async () => {
    backend({}, [STORE, OTHER]);
    await renderAt('/');
    const list = await screen.findByRole('list', { name: 'Choose a store to work on' });
    expect(
      within(list)
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toEqual(['Dara Shop', 'Second Shop']);
    expect(screen.queryByRole('link', { name: 'Add product' })).not.toBeInTheDocument();
    await userEvent.click(within(list).getByRole('link', { name: 'Second Shop' }));
    expect(await screen.findByRole('link', { name: 'Finish setting up Second Shop' })).toBeInTheDocument();
    expect(localStorage.getItem('telecart.seller.activeStore')).toBe(SID2);
  });

  it('keeps a short label for the store tab on phones', async () => {
    backend({});
    await renderAt('/');
    const tabs = await screen.findByRole('navigation', { name: 'Main sections' });
    await waitFor(() =>
      expect(
        within(tabs)
          .getAllByRole('link')
          .map((l) => l.textContent),
      ).toEqual(['Home', 'Products', 'Stock', 'Store']),
    );
  });

  it('offers the way home on an unknown address', async () => {
    backend({});
    await renderAt('/orders');
    const title = await screen.findByRole('heading', { level: 1, name: 'Page not found' });
    expect(title).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  });
});

describe('main navigation entries without an active store (S-10)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('has a title, a retry and no leftover error on the next destination', async () => {
    let fail = true;
    backend({
      'GET /seller/stores': () =>
        fail
          ? problem(500, 'INTERNAL_ERROR')
          : json({ items: [STORE, OTHER].map((s) => ({ ...s, counted: true })) }),
    });
    const { router } = await renderAt('/products');
    expect(await screen.findByRole('heading', { level: 1, name: 'Products' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    fail = false;
    await router.navigate('/stock');
    expect(await screen.findByRole('heading', { level: 1, name: 'Stock' })).toBeInTheDocument();
    const list = await screen.findByRole('list', { name: 'Choose a store to work on' });
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(within(list).getByRole('link', { name: 'Second Shop' })).toHaveAttribute(
      'href',
      `/stores/${SID2}/inventory`,
    );
  });

  it('loads again after "Try again"', async () => {
    let fail = true;
    backend({
      'GET /seller/stores': () =>
        fail ? problem(500, 'INTERNAL_ERROR') : json({ items: [{ ...STORE, counted: true }] }),
    });
    await renderAt('/products');
    const retry = await screen.findByRole('button', { name: 'Try again' });
    fail = false;
    await userEvent.click(retry);
    expect(await screen.findByText('No products yet')).toBeInTheDocument();
  });
});
