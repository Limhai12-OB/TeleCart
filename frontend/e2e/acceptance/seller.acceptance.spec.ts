import { expect, test } from './fixtures';

/** Seller regression and IM2/IM3 acceptance through the UI on the real backend (PROMPT-009.1 Batch C). */
test.describe('@seller business profile, stores and selector', () => {
  test('the business profile shows conditional fields, persists and stays private', async ({
    page,
    seller,
    app,
  }) => {
    const storeId = String((await seller.store('USD')).storeId);
    await app.open('/verification');
    const type = page.getByLabel('I sell as');
    await type.selectOption('BUSINESS');
    await expect(page.getByLabel(/^Business registration number/)).toBeVisible();
    await expect(page.getByLabel(/^Registered business name/)).toBeVisible();
    await type.selectOption('INDIVIDUAL');
    await expect(page.getByLabel(/^Business registration number/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Save business profile' }).click();
    await expect(page.getByText('Enter your full legal name.')).toBeVisible();
    await page.getByLabel(/^Full legal name/).fill('Synthetic QA Person');
    await page.getByLabel(/^Business address/).fill('Synthetic street 1');
    await page.getByRole('button', { name: 'Save business profile' }).click();
    await expect(page.getByText('Business profile saved.')).toBeVisible();
    await page.reload();
    await expect(page.getByLabel(/^Full legal name/)).toHaveValue('Synthetic QA Person');
    await expect(page.getByLabel(/^Business address/)).toHaveValue('Synthetic street 1');
    // The private legal name and address never appear on the disclosures screen.
    await app.open(`/stores/${storeId}/disclosures`);
    await expect(page.getByRole('heading', { name: 'Business details shown to customers' })).toBeVisible();
    await expect(page.getByText('Synthetic QA Person')).toHaveCount(0);
    await expect(page.getByText('Synthetic street 1')).toHaveCount(0);
    await app.axeClean();
  });

  test('three stores, the quota, slug rules and a selector that survives reload and navigation', async ({
    page,
    seller,
    app,
  }) => {
    const first = await seller.store('USD', 'QA Store One');
    const second = await seller.store('KHR', 'QA Store Two');
    await seller.store('USD', 'QA Store Three');
    await app.open('/stores');
    await expect(page.getByText('3 of 3 stores used')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create store' })).toBeDisabled();

    await app.open(`/stores/${String(second.storeId)}/products`);
    const selector = page.getByRole('combobox', { name: 'Active store' });
    await expect(selector).toHaveValue(String(second.storeId));
    await page.reload();
    await expect(selector).toHaveValue(String(second.storeId));
    await app.open('/');
    await app.navigate('Products');
    await app.expectStorePage('Products', 'QA Store Two');
    await selector.selectOption(String(first.storeId));
    await app.expectStorePage('Products', 'QA Store One');
    await expect(page).toHaveURL(new RegExp(`/stores/${String(first.storeId)}/products$`));
  });

  test('slug validation and uniqueness on store creation', async ({ page, seller, app }) => {
    const existing = await seller.store('USD', 'QA Slug Owner');
    await app.open('/stores');
    await page.getByLabel('Store name').fill('QA Slug Test');
    await page.getByLabel('Link name').fill('Bad Slug!');
    await page.getByRole('button', { name: 'Create store' }).click();
    await expect(page.getByLabel('Link name')).toHaveAttribute('aria-invalid', 'true');
    await page.getByLabel('Link name').fill(String(existing.slug));
    await page.getByRole('button', { name: 'Create store' }).click();
    await expect(page.getByText('This link name is not available. Choose another one.')).toBeVisible();
    // Neither attempt created a store: still on the list, which has only the first store.
    await expect(page).toHaveURL(/\/stores$/);
    await page.reload();
    await expect(page.getByText('1 of 3 stores used')).toBeVisible();
    await expect(page.getByRole('link', { name: 'QA Slug Owner' })).toBeVisible();
    await expect(page.getByText('QA Slug Test')).toHaveCount(0);
  });

  test('the overview no longer says that selling tools arrive later (QA-D01)', async ({
    page,
    seller,
    app,
  }) => {
    await app.open('/');
    await expect(page.getByText(/add products and stock/)).toBeVisible();
    await expect(page.getByText(/selling tools arrive in later releases/)).toHaveCount(0);
    expect(seller.username).toBeTruthy();
  });
});
