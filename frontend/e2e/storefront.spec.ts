import { expect, test, type Json } from './acceptance/fixtures';
import { URLS } from './support';
import {
  buildShop,
  customerWindow,
  newUser,
  openStore,
  PSQL,
  setStatus,
  signInBearer,
  usd,
} from './shopFixture';

/**
 * PROMPT-015 real-backend journeys: a synthetic seller builds a store through the real API; the
 * customer browses it and keeps a cart in the customer Mini App, signed in with validated Telegram
 * data (synthetic bot token). Publication stays gated in the product (OI-019 legal gate): the
 * published state is a TEST-ONLY database fixture, the same one the backend integration tests use,
 * run with the isolated QA or CI database's own superuser. Without that database the test is skipped.
 */
test.skip(!PSQL, 'TELECART_E2E_PSQL not set (isolated QA or CI database only)');
test.skip(!process.env.TELECART_TELEGRAM_BOT_TOKEN, 'synthetic TELECART_TELEGRAM_BOT_TOKEN not set');

test.describe('@customer storefront and cart (PROMPT-015)', () => {
  test('browse, search, choose options and keep a cart across reopening (journeys 1–9)', async ({
    seller,
    browser,
  }) => {
    const shop = await buildShop(seller, 'QA Storefront');
    const user = newUser();
    const first = await customerWindow(browser, user);
    const page = first.page;
    await openStore(page, shop.slug);

    // 1–3: the published store, its categories and products; search narrows the list.
    await expect(page.getByRole('heading', { level: 1, name: 'QA Storefront' })).toBeVisible();
    const grid = page.getByRole('list', { name: 'Products' });
    await expect(grid.getByRole('link', { name: /Enamel Mug/ })).toBeVisible();
    await expect(grid.getByRole('link', { name: /Classic Cotton T-Shirt/ })).toContainText('From $12.00');
    await page.getByRole('button', { name: 'Clothing' }).click();
    await expect(grid.getByRole('link', { name: /Enamel Mug/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await page.getByRole('searchbox', { name: 'Search products' }).fill('mug');
    await expect(grid.getByRole('link', { name: /Classic Cotton T-Shirt/ })).toHaveCount(0);

    // 4–5: a simple product is added to the cart.
    await grid.getByRole('link', { name: /Enamel Mug/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Enamel Mug' })).toBeVisible();
    await page.getByRole('button', { name: 'Add to cart · $5.00' }).click();
    await expect(page.getByText('Added to your cart')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Cart (1 item)' })).toBeVisible();

    // 6–7: an option combination resolves to its SKU; the sold-out option cannot be chosen.
    await page.getByRole('link', { name: 'Store', exact: true }).click();
    await page.getByRole('searchbox', { name: 'Search products' }).fill('');
    await grid.getByRole('link', { name: /Classic Cotton T-Shirt/ }).click();
    const p2 = page;
    await p2.getByRole('radio', { name: 'S', exact: true }).click();
    await expect(p2.getByRole('radio', { name: /White/ })).toBeDisabled();
    await p2.getByRole('radio', { name: 'M', exact: true }).click();
    await p2.getByRole('radio', { name: 'Black', exact: true }).click();
    await p2.getByRole('button', { name: 'One more Classic Cotton T-Shirt' }).click();
    await p2.getByRole('button', { name: 'Add to cart · $29.00' }).click();
    await expect(p2.getByText('Added to your cart')).toBeVisible();

    // 8: quantities change and items are removed; amounts come from the server.
    await p2.getByRole('link', { name: 'Cart (3 items)' }).click();
    await expect(p2.getByRole('heading', { level: 1, name: 'Your cart' })).toBeVisible();
    await expect(p2.getByText('$34.00', { exact: true })).toBeVisible();
    await p2.getByRole('button', { name: 'One fewer Classic Cotton T-Shirt' }).click();
    await expect(p2.getByText('Products (2 items)')).toBeVisible();
    await p2.getByRole('button', { name: 'Remove Enamel Mug' }).click();
    await expect(p2.getByText('Products (1 item)')).toBeVisible();
    await expect(p2.getByText('Confirmed by the store')).toBeVisible();
    // This shop offers no way to receive orders, so checkout stays closed (PROMPT-016A).
    await expect(p2.getByRole('button', { name: 'Continue to checkout' })).toBeDisabled();

    // 9: closing and reopening Telegram (new signed data, same Telegram user) keeps the cart.
    await first.context.close();
    const third = await customerWindow(browser, user);
    await openStore(third.page, shop.slug, '/cart');
    await expect(third.page.getByText('Products (1 item)')).toBeVisible();
    await expect(third.page.getByText('M / Black')).toBeVisible();
    await third.context.close();
  });

  test('carts are per store and per customer; seller changes are explained (journeys 10–14, 16)', async ({
    seller,
    browser,
  }) => {
    const shop = await buildShop(seller, 'QA Changes Shop');
    const other = await buildShop(seller, 'QA Second Shop');
    const user = newUser();
    const c = await customerWindow(browser, user);
    await openStore(c.page, shop.slug, `/p/${shop.mug}`);
    await c.page.getByRole('button', { name: 'One more Enamel Mug' }).click();
    await c.page.getByRole('button', { name: 'Add to cart · $10.00' }).click();
    await expect(c.page.getByText('Added to your cart')).toBeVisible();

    // 10: the second store has its own, empty cart.
    const api = c.page.request;
    const token = await signInBearer(api, user);
    const otherCart = await api.get(`${URLS.customer}/api/v1/customer/stores/${other.slug}/cart`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(((await otherCart.json()) as Json).items).toEqual([]);

    // 16: another customer sees none of it, and a SKU of another store is refused.
    const stranger = await signInBearer(api, newUser());
    const theirs = await api.get(`${URLS.customer}/api/v1/customer/stores/${shop.slug}/cart`, {
      headers: { Authorization: `Bearer ${stranger}` },
    });
    expect(((await theirs.json()) as Json).items).toEqual([]);
    const crossStore = await api.put(
      `${URLS.customer}/api/v1/customer/stores/${shop.slug}/cart/items/${other.mugSku}`,
      { headers: { Authorization: `Bearer ${token}` }, data: { quantity: 1 } },
    );
    expect(crossStore.status()).toBe(404);

    // 11–14: the seller changes the price, lowers stock and hides a product.
    const mug = await seller.call('GET', `/seller/stores/${shop.storeId}/products/${shop.mug}`);
    await seller.call(
      'PATCH',
      `/seller/stores/${shop.storeId}/products/${shop.mug}`,
      { basePrice: usd('6.00') },
      { 'If-Match': `"${String(mug.version)}"` },
    );
    await seller.adjust(shop.storeId, shop.mugSku, 'EXTERNAL_SALE', '9');
    const reopened = await customerWindow(browser, user);
    await c.context.close();
    await openStore(reopened.page, shop.slug, '/cart');
    const page = reopened.page;
    await expect(page.getByText('Price changed from $5.00 to $6.00')).toBeVisible();
    // The store shows stock as a state (the default), so the cart says that fewer are available
    // without a number; lowering the quantity resolves it.
    await expect(page.getByText('Fewer are available than you chose')).toBeVisible();
    await expect(page.getByRole('button', { name: 'One more Enamel Mug' })).toBeDisabled();
    await page.getByRole('button', { name: 'One fewer Enamel Mug' }).click();
    await expect(page.getByText('Fewer are available than you chose')).toHaveCount(0);

    await seller.transition(shop.storeId, shop.mug, 'HIDE');
    const again = await customerWindow(browser, user);
    await reopened.context.close();
    await openStore(again.page, shop.slug, '/cart');
    await expect(again.page.getByText('No longer available')).toBeVisible();
    await again.page.getByRole('link', { name: 'Store' }).click();
    await expect(again.page.getByRole('list', { name: 'Products' }).getByText('Enamel Mug')).toHaveCount(0);

    // 14: a sold-out product stays visible and cannot be added.
    await seller.adjust(shop.storeId, shop.sBlack, 'EXTERNAL_SALE', '5');
    await seller.adjust(shop.storeId, shop.mBlack, 'EXTERNAL_SALE', '3');
    const last = await customerWindow(browser, user);
    await again.context.close();
    await openStore(last.page, shop.slug, `/p/${shop.shirt}`);
    await expect(last.page.getByText('Sold out').first()).toBeVisible();
    await last.context.close();
  });

  test('unpublished and paused stores; seller and administrator routes stay closed (journeys 15, 17)', async ({
    seller,
    browser,
  }) => {
    const draft = await seller.store('USD', 'QA Draft Storefront');
    const shop = await buildShop(seller, 'QA Paused Shop');
    const user = newUser();
    const c = await customerWindow(browser, user);
    await openStore(c.page, String(draft.slug));
    await expect(c.page.getByText('This store link is not open, or the store has closed.')).toBeVisible();
    const api = c.page.request;
    for (const path of ['', '/categories', '/products']) {
      expect(
        (await api.get(`${URLS.customer}/api/v1/public/stores/${String(draft.slug)}${path}`)).status(),
      ).toBe(404);
    }

    // A paused store can be read, but nothing can be added to its cart.
    setStatus(shop.storeId, 'PAUSED');
    const token = await signInBearer(api, user);
    const add = await api.put(
      `${URLS.customer}/api/v1/customer/stores/${shop.slug}/cart/items/${shop.mugSku}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        data: { quantity: 1 },
      },
    );
    expect(add.status()).toBe(409);
    expect(((await add.json()) as Json).code).toBe('STORE_NOT_ACCEPTING_ORDERS');

    // A suspended store disappears completely.
    setStatus(shop.storeId, 'SUSPENDED');
    expect((await api.get(`${URLS.customer}/api/v1/public/stores/${shop.slug}/products`)).status()).toBe(404);

    // A customer bearer opens no seller or administrator API.
    for (const path of [
      `/api/v1/seller/stores/${shop.storeId}/products`,
      '/api/v1/seller/stores',
      '/api/v1/admin/stores',
    ]) {
      const r = await api.get(`${URLS.customer}${path}`, { headers: { Authorization: `Bearer ${token}` } });
      expect([401, 403, 404], path).toContain(r.status());
    }
    await c.context.close();
  });
});

/** A customer session from freshly signed Telegram data (validated by the backend). */
