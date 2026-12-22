import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './diagnostics';
import { STRONG_PASSWORD, uniqueName, URLS } from './support';

/**
 * IM3 end-to-end workflow against the real backend (synthetic data only): categories, a simple and
 * a variable product, variant generation, images, stock adjustments, history, the publication
 * checklist with the legal gate, disclosures and tenant isolation of product pages.
 */
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem('telecart.language', 'en'));
});

async function axeClean(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(blocking.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

async function registerWithStore(page: Page, prefix: string) {
  const username = uniqueName(prefix);
  await page.goto(`${URLS.seller}/register`);
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(STRONG_PASSWORD);
  await page.getByLabel('Recovery email').fill(`${username}@example.test`);
  await page.getByLabel(/I accept the TeleCart seller terms/).check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Account security' })).toBeVisible();
  await page.goto(`${URLS.seller}/stores`);
  await page.getByLabel('Store name').fill('E2E Catalog Shop');
  await page.getByLabel('Link name').fill(`${username}-c`.slice(0, 32).replace(/-+$/, ''));
  await page.getByLabel('Currency').selectOption('USD');
  await page.getByRole('button', { name: 'Create store' }).click();
  await expectStorePage(page, 'Store settings', 'E2E Catalog Shop');
  return new URL(page.url()).pathname.match(/\/stores\/([0-9a-f-]{36})/)?.[1] ?? '';
}

/** The store workspace is titled by its section; the store name is shown above the title (IA V2). */
async function expectStorePage(page: Page, section: string, storeName: string) {
  const title = page.getByRole('heading', { level: 1, name: section, exact: true });
  await expect(title).toBeVisible();
  await expect(page.locator('header').filter({ has: title })).toContainText(storeName);
}

/** A tiny valid PNG (1x1), as in the IM2 spec: synthetic test content only. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYPgPAAEDAQAIicLsAAAAAElFTkSuQmCC',
  'base64',
);

test('seller builds a catalog, manages stock and sees the publication gate', async ({ page, browser }) => {
  test.setTimeout(180_000);
  const storeId = await registerWithStore(page, 'e2ec');

  // 1–2. The Products tab starts empty.
  await page.getByRole('link', { name: 'Products', exact: true }).first().click();
  await expect(page.getByText('No products yet')).toBeVisible();
  await axeClean(page);

  // 3. A category and a subcategory.
  await page.getByRole('link', { name: 'Categories' }).click();
  await page.getByLabel('Category name (English)').fill('Drinks');
  await page.getByRole('button', { name: 'Add category' }).click();
  await expect(page.getByText('Category created.')).toBeVisible();
  await page.getByLabel('Category name (English)').fill('Tea');
  await page.getByLabel('Parent category').selectOption({ label: 'Drinks' });
  await page.getByRole('button', { name: 'Add category' }).click();
  await expect(page.getByText('— Tea')).toBeVisible();
  await axeClean(page);

  // 4–6. A simple product: decimals beyond cents are refused, then created as a draft and activated.
  await page.goto(`${URLS.seller}/stores/${storeId}/products/new`);
  await page.getByLabel('Product name (English)').fill('Jasmine tea');
  await page.getByRole('button', { name: /^More details/ }).click();
  await page.getByLabel(/^Category/).selectOption({ label: '— Tea' });
  await page.getByLabel(/^Price \(USD\)/).fill('2.505');
  await expect(page.getByText('Enter an amount with at most 2 decimals.')).toBeVisible();
  await page.getByLabel(/^Price \(USD\)/).fill('2.50');
  await page.getByRole('button', { name: 'Save as draft' }).click();
  await expect(page.getByRole('heading', { name: 'Product details' })).toBeVisible();
  await page.getByRole('button', { name: /^Product code/ }).click();
  await expect(page.getByText(/^SKU-[A-Z2-9]{8}$/)).toBeVisible();

  // 7. An image is re-encoded by the server and shown as the main image.
  await page
    .getByLabel('Product photo')
    .setInputFiles({ name: 'tea.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByText('Photo uploaded.')).toBeVisible();
  await expect(page.getByText('Main photo', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Show in store' }).click();
  await expect(page.getByText('Status updated.')).toBeVisible();
  await axeClean(page);

  // 8–10. A variable product with attributes from a template and generated variants.
  await page.goto(`${URLS.seller}/stores/${storeId}/products/new`);
  await page.getByRole('radio', { name: 'Yes, it has options' }).check();
  await page.getByLabel('Product name (English)').fill('Cotton tee');
  await page.getByLabel(/^Price \(USD\)/).fill('12');
  await page.getByRole('button', { name: 'Save as draft' }).click();
  await expect(page.getByRole('heading', { name: 'Option types' })).toBeVisible();
  await page.getByLabel('Start from a template').selectOption({ label: 'Size' });
  await page.getByLabel('Choices, separated by commas').fill('S, M');
  await page.getByRole('button', { name: 'Save option types' }).click();
  await expect(page.getByText('Option types saved.')).toBeVisible();
  await page.getByRole('button', { name: 'Create options' }).click();
  const generate = page.getByRole('dialog', { name: 'Create options' });
  await expect(generate.getByText('2 new combinations will be created.', { exact: false })).toBeVisible();
  await generate.getByLabel(/Product code prefix/).fill('tee');
  await generate.getByRole('button', { name: 'Create 2 options' }).click();
  await expect(page.getByText('TEE-S', { exact: true })).toBeVisible();
  await expect(page.getByText('TEE-M', { exact: true })).toBeVisible();
  await axeClean(page);

  // 11–14. Inventory: initial stock, a refused removal below zero, a restock with a reason.
  await page.goto(`${URLS.seller}/stores/${storeId}/inventory`);
  const row = page.getByRole('row').filter({ hasText: 'TEE-S' });
  await row.getByRole('button', { name: /^Adjust/ }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('Type of change').selectOption('INITIAL_STOCK');
  await dialog.getByLabel(/^Quantity/).fill('10');
  await dialog.getByRole('button', { name: 'Save adjustment' }).click();
  await expect(page.getByText('Stock updated.')).toBeVisible();
  await expect(row.getByText('10', { exact: true }).first()).toBeVisible();

  await row.getByRole('button', { name: /^Adjust/ }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Type of change').selectOption('LOST');
  await dialog.getByLabel(/^Quantity/).fill('11');
  await dialog.getByLabel(/^Reason/).fill('Count');
  await expect(dialog.getByText(/Not possible/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Save adjustment' })).toBeDisabled();
  await dialog.getByLabel('Type of change').selectOption('RESTOCK');
  await dialog.getByLabel(/^Quantity/).fill('5');
  await dialog.getByLabel(/^Reason/).fill('Supplier delivery');
  await dialog.getByRole('button', { name: 'Save adjustment' }).click();
  await expect(row.getByText('15', { exact: true }).first()).toBeVisible();
  await axeClean(page);

  // 15. History lists both movements, newest first.
  await page.getByRole('link', { name: 'Stock history' }).click();
  await expect(page.getByText('Supplier delivery', { exact: true })).toBeVisible();
  await expect(page.getByText('Initial stock', { exact: true })).toBeVisible();

  // 16. The checklist counts the active product; legal approval stays with TeleCart (OI-019).
  await page.goto(`${URLS.seller}/stores/${storeId}/publication`);
  await expect(page.getByText('Legal check by TeleCart')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish store' })).toBeDisabled();
  await page.goto(`${URLS.seller}/stores/${storeId}/disclosures`);
  await expect(page.getByText('Incomplete', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /approve/i })).toHaveCount(0);
  await axeClean(page);

  // 17. Another seller cannot open this store's products (same answer as a missing store).
  const other = await browser.newPage();
  await other.addInitScript(() => localStorage.setItem('telecart.language', 'en'));
  await registerWithStore(other, 'e2ex');
  await other.goto(`${URLS.seller}/stores/${storeId}/products`);
  await expect(other.getByText('This item was not found.')).toBeVisible();
  await other.close();
});
