import { expect, test, type Json, type SellerApi } from './fixtures';

/**
 * IM3 catalog and inventory acceptance through the seller UI on the real backend (PROMPT-009.1
 * Batch D). Setup goes through the API; every assertion is about what the seller sees.
 */
const id = (v: unknown) => String((v as Json).productId ?? (v as Json).skuId ?? (v as Json).storeId);

async function tshirtStore(seller: SellerApi) {
  const store = await seller.store('USD');
  const storeId = String(store.storeId);
  const product = await seller.variable(storeId, 'Synthetic cotton T-shirt', '12.50', {
    Size: ['XS', 'S', 'M'],
    Color: ['Black', 'White'],
  });
  const productId = id(product);
  const skus: Record<string, string> = {};
  const stock: [string, string, number][] = [
    ['XS', 'Black', 0],
    ['S', 'Black', 15],
    ['S', 'White', 8],
    ['M', 'Black', 3],
  ];
  for (const [size, color, qty] of stock) {
    const code = `QA-${size}-${color.toUpperCase()}`;
    const v = await seller.variant(storeId, productId, [size, color], code);
    skus[code] = String(v.skuId);
    if (qty > 0) await seller.adjust(storeId, String(v.skuId), 'INITIAL_STOCK', String(qty));
  }
  return { storeId, productId, skus };
}

test.describe('@catalog IM3 inventory states', () => {
  test('the T-shirt scenario shows the expected states with threshold 5, filters and survives a reload', async ({
    page,
    seller,
    app,
  }) => {
    const { storeId } = await tshirtStore(seller);
    await app.open(`/stores/${storeId}/inventory`);
    const expected: [string, string, string][] = [
      ['QA-XS-BLACK', '0', 'Sold out'],
      ['QA-S-BLACK', '15', 'Enough stock'],
      ['QA-S-WHITE', '8', 'Enough stock'],
      ['QA-M-BLACK', '3', 'Running low'],
    ];
    const check = async () => {
      for (const [sku, available, state] of expected) {
        const row = app.inventoryRow(sku);
        await expect(row.getByText(state, { exact: true })).toBeVisible();
        await expect(row.getByText(available, { exact: true }).first()).toBeVisible();
      }
    };
    await check();
    await page.reload();
    await check();

    const level = page.getByRole('group', { name: 'Stock level' });
    await level.getByRole('button', { name: 'Running low' }).click();
    await expect(app.inventoryRow('QA-M-BLACK')).toBeVisible();
    await expect(app.inventoryRow('QA-S-BLACK')).toHaveCount(0);
    await level.getByRole('button', { name: 'All' }).click();
    await page.getByLabel('Search products or product codes').fill('qa-s-white');
    await expect(app.inventoryRow('QA-S-WHITE')).toBeVisible();
    await expect(app.inventoryRow('QA-S-BLACK')).toHaveCount(0);
    await page.getByLabel('Search products or product codes').fill('cotton');
    await expect(app.inventoryRow('QA-XS-BLACK')).toBeVisible();
    await page.getByLabel('Search products or product codes').fill('nothing-matches-this');
    await expect(page.getByText('Nothing matches these filters.')).toBeVisible();
    await app.axeClean();
  });

  test('boundaries 0, 1, 5 and 6 around the default threshold', async ({ seller, app }) => {
    const storeId = String((await seller.store('KHR')).storeId);
    for (const qty of [0, 1, 5, 6]) {
      const p = await seller.simple(storeId, `Boundary ${qty}`, '1000', 'KHR');
      const sku = String(((p.variants as Json[])[0] as Json).skuId);
      if (qty > 0) await seller.adjust(storeId, sku, 'INITIAL_STOCK', String(qty));
    }
    await app.open(`/stores/${storeId}/inventory`);
    const state = (name: string) => app.page.getByRole('row').filter({ hasText: name });
    await expect(state('Boundary 0').getByText('Sold out', { exact: true })).toBeVisible();
    await expect(state('Boundary 1').getByText('Running low', { exact: true })).toBeVisible();
    await expect(state('Boundary 5').getByText('Running low', { exact: true })).toBeVisible();
    await expect(state('Boundary 6').getByText('Enough stock', { exact: true })).toBeVisible();
  });
});

test.describe('@catalog IM3 stock history', () => {
  test('adjustments appear newest first with reasons; refused changes leave no record', async ({
    page,
    seller,
    app,
  }) => {
    const { storeId } = await tshirtStore(seller);
    await app.open(`/stores/${storeId}/inventory`);
    let dialog = await app.adjust('QA-M-BLACK', 'RESTOCK', '2', 'Supplier delivery QA');
    await dialog.getByRole('button', { name: 'Save adjustment' }).click();
    await expect(page.getByText('Stock updated.')).toBeVisible();
    // M / Black after restock: 5 available → still low stock (5 ≤ 5).
    await expect(app.inventoryRow('QA-M-BLACK').getByText('Running low', { exact: true })).toBeVisible();

    dialog = await app.adjust('QA-M-BLACK', 'LOST', '6', 'Count');
    await expect(dialog.getByText(/Not possible/)).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Save adjustment' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await page.getByRole('link', { name: 'Stock history' }).click();
    const rows = page.getByRole('row');
    await expect(rows.nth(1)).toContainText('Supplier delivery QA');
    await expect(rows.nth(1)).toContainText('Restock');
    await expect(rows.nth(1)).toContainText('+2');
    await expect(page.getByText('Lost', { exact: true })).toHaveCount(0);
    // Four initial-stock movements plus the restock (XS / Black had no stock).
    await expect(page.getByText('Initial stock', { exact: true })).toHaveCount(3);
  });
});

test.describe('@catalog IM3 product editing', () => {
  test('a variant price override is removed by emptying the price', async ({ page, seller, app }) => {
    const storeId = String((await seller.store('USD')).storeId);
    const product = await seller.variable(storeId, 'Override shirt', '12.50', { Size: ['S', 'M'] });
    const productId = id(product);
    await seller.variant(storeId, productId, ['M'], 'OVR-M', '13.00');
    await app.open(`/stores/${storeId}/products/${productId}`);
    const row = page.getByRole('row').filter({ hasText: 'OVR-M' });
    await expect(row.getByText('$13.00')).toBeVisible();
    await row.getByRole('button', { name: /^Edit/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/^Price for this option/).fill('');
    await dialog.getByRole('button', { name: 'Save option' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(row.getByText('$12.50 · Product price')).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole('row').filter({ hasText: 'OVR-M' }).getByText('$12.50 · Product price'),
    ).toBeVisible();
  });

  test('the category and cost price can be removed and repeated variant generation offers nothing new', async ({
    page,
    seller,
    app,
  }) => {
    const storeId = String((await seller.store('USD')).storeId);
    const category = await seller.category(storeId, 'Drinks');
    const product = await seller.product(storeId, {
      type: 'VARIABLE',
      name: { en: 'Iced tea' },
      basePrice: { amount: '2.00', currency: 'USD' },
      costPrice: { amount: '1.00', currency: 'USD' },
      categoryId: category.categoryId,
      attributes: [{ name: { en: 'Size' }, values: [{ en: 'Small' }, { en: 'Large' }] }],
    });
    await app.open(`/stores/${storeId}/products/${id(product)}`);
    await page.getByLabel(/^Category/).selectOption({ label: 'No category' });
    await page.getByLabel(/^Cost price/).fill('');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Product saved.')).toBeVisible();
    await page.reload();
    await expect(page.getByLabel(/^Category/)).toHaveValue('');
    await expect(page.getByLabel(/^Cost price/)).toHaveValue('');

    await page.getByRole('button', { name: 'Create options' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Create 2 options' }).click();
    await expect(page.getByText('2 options created.')).toBeVisible();
    await page.getByRole('button', { name: 'Create options' }).click();
    const again = page.getByRole('dialog');
    await expect(again.getByText('Every combination already exists.')).toBeVisible();
    await expect(again.getByRole('button', { name: 'Create 0 options' })).toBeDisabled();
  });
});

test.describe('@catalog IM3 publication readiness', () => {
  test('only an eligible active product satisfies the checklist; legal approval stays separate', async ({
    page,
    seller,
    app,
  }) => {
    const storeId = String((await seller.store('USD')).storeId);
    const product = await seller.simple(storeId, 'Readiness tea', '3.00');
    const item = () =>
      page.getByRole('listitem').filter({ hasText: 'At least one product in your store with a price' });
    await app.open(`/stores/${storeId}/publication`);
    await expect(item().getByText('To do')).toBeVisible();
    await seller.transition(storeId, id(product), 'ACTIVATE');
    await page.reload();
    await expect(item().getByText('Done')).toBeVisible();
    await seller.transition(storeId, id(product), 'ARCHIVE');
    await page.reload();
    await expect(item().getByText('To do')).toBeVisible();
    const legal = page.getByRole('listitem').filter({ hasText: 'Legal check by TeleCart' });
    await expect(
      legal.getByText('Waiting for TeleCart — we are completing legal checks. Nothing to do on your side.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publish store' })).toBeDisabled();
    // QA-D07: no obsolete "products arrive in the next release" message.
    await expect(page.getByText(/arrive in the next release/)).toHaveCount(0);
    await expect(page.getByText(/Complete the items marked To do/)).toBeVisible();
    // QA-D08: the overview no longer claims shop features are unavailable.
    await app.open(`/`);
    await expect(
      page.getByText('Early build. Orders and payments arrive in a later release.', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/shop and order features are not available/)).toHaveCount(0);
  });
});
