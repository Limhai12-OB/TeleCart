import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './diagnostics';
import { STRONG_PASSWORD, uniqueName, URLS } from './support';

/**
 * IM2 end-to-end flows against the real backend: store creation and setup, the publication
 * checklist (blocked without products and by the legal gate), verification without a phone provider, tenant
 * isolation through the API and the public store page of the customer Mini App.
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

async function register(page: Page, username: string) {
  await page.goto(`${URLS.seller}/register`);
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(STRONG_PASSWORD);
  await page.getByLabel('Recovery email').fill(`${username}@example.test`);
  await page.getByLabel(/I accept the TeleCart seller terms/).check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Account security' })).toBeVisible();
}

/** The store workspace is titled by its section; the store name is shown above the title (IA V2). */
async function expectStorePage(page: Page, section: string, storeName: string) {
  const title = page.getByRole('heading', { level: 1, name: section, exact: true });
  await expect(title).toBeVisible();
  await expect(page.locator('header').filter({ has: title })).toContainText(storeName);
}

/** A tiny valid PNG (1x1), generated in memory: synthetic test content only. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYPgPAAEDAQAIicLsAAAAAElFTkSuQmCC',
  'base64',
);

test('seller creates and sets up a store; publication waits for products and legal approval', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const username = uniqueName('e2es');
  await register(page, username);
  await page.goto(`${URLS.seller}/stores`);
  await expect(page.getByText('0 of 3 stores used')).toBeVisible();
  await axeClean(page);

  const slug = `${username}-shop`.slice(0, 32).replace(/-+$/, '');
  await page.getByLabel('Store name').fill('E2E Synthetic Shop');
  await page.getByLabel('Link name').fill(slug);
  await page.getByLabel('Currency').selectOption('KHR');
  await page.getByRole('button', { name: 'Create store' }).click();
  await expectStorePage(page, 'Store settings', 'E2E Synthetic Shop');
  await expect(page.getByText('Draft', { exact: true })).toBeVisible();

  await page.getByLabel('Telegram contact username').fill('e2e_synthetic_shop');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await page.getByLabel(/^Logo/).setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByRole('img', { name: 'Logo' })).toBeVisible();
  await axeClean(page);

  // AUD-05: closing the store has its own section, with the same confirmation as before.
  await page.getByRole('link', { name: 'Pause or close store' }).click();
  await expect(page.getByRole('button', { name: 'Close store' })).toBeDisabled();

  await page.getByRole('link', { name: 'Payments' }).click();
  await expect(page.getByText(/stay unavailable to customers until TeleCart has reviewed/)).toBeVisible();

  await page.getByRole('link', { name: 'Go live' }).click();
  await expect(page.getByText('At least one product in your store with a price')).toBeVisible();
  // Both wait for TeleCart while no platform policies are published (PROMPT-014B.1, OI-019): accepting the
  // TeleCart policies and the legal check itself.
  const waiting = 'Waiting for TeleCart — we are completing legal checks. Nothing to do on your side.';
  for (const item of ['TeleCart policies accepted', 'Legal check by TeleCart']) {
    await expect(page.getByRole('listitem').filter({ hasText: item }).getByText(waiting)).toBeVisible();
  }
  await expect(page.getByText(waiting)).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Publish store' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Close store' })).toHaveCount(0);
  await axeClean(page);

  // A draft store is not public: the customer Mini App shows the not-open message.
  await page.goto(`${URLS.customer}/s/${slug}`);
  await expect(page.getByText('This store link is not open, or the store has closed.')).toBeVisible();
});

test('verification asks for Telegram first, then shares the phone number from Telegram (RD-K01)', async ({
  page,
}) => {
  const username = uniqueName('e2ev');
  await register(page, username);
  await page.goto(`${URLS.seller}/verification`);
  await expect(page.getByRole('heading', { name: 'Seller verification' })).toBeVisible();
  await expect(page.getByText('Not submitted')).toBeVisible();
  await page.getByLabel(/^Phone number/).fill('012 345 678');
  await page.getByRole('button', { name: 'Send code' }).click();
  // Without a verified Telegram account the number cannot be shared from Telegram; where no bot is
  // configured (CI) phone verification is reported unavailable. Neither marks the phone verified.
  await expect(
    page.getByText(
      /Verify your Telegram account and phone number first\.|Phone verification is not available/,
    ),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit for review' })).toBeDisabled();
  await axeClean(page);
});

test("a seller cannot read or change another seller's store", async ({ browser }) => {
  const owner = await browser.newContext();
  const intruder = await browser.newContext();
  try {
    const ownerPage = await owner.newPage();
    await ownerPage.addInitScript(() => localStorage.setItem('telecart.language', 'en'));
    await register(ownerPage, uniqueName('e2eo'));
    const session = await ownerPage.request.get(`${URLS.seller}/api/v1/seller/auth/session`);
    const csrf = (await session.json()).csrfToken as string;
    const created = await ownerPage.request.post(`${URLS.seller}/api/v1/seller/stores`, {
      headers: { 'X-CSRF-Token': csrf, 'Idempotency-Key': crypto.randomUUID(), Origin: URLS.seller },
      data: { name: 'Owner Store', slug: uniqueName('own').slice(0, 30), primaryCurrency: 'USD' },
    });
    expect(created.status()).toBe(201);
    const storeId = (await created.json()).storeId as string;

    const intruderPage = await intruder.newPage();
    await intruderPage.addInitScript(() => localStorage.setItem('telecart.language', 'en'));
    await register(intruderPage, uniqueName('e2ei'));
    for (const path of ['', '/payment-settings', '/fulfillment-settings', '/publication-checklist']) {
      const r = await intruderPage.request.get(`${URLS.seller}/api/v1/seller/stores/${storeId}${path}`);
      expect(r.status(), path).toBe(404);
    }
    await intruderPage.goto(`${URLS.seller}/stores/${storeId}`);
    await expect(intruderPage.getByText('This item was not found.')).toBeVisible();
  } finally {
    await owner.close();
    await intruder.close();
  }
});

test('the Telegram webhook refuses requests without the secret', async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'HTTP-level check runs once');
  const r = await request.post(`${URLS.seller}/api/v1/integrations/telegram/webhook`, {
    data: { update_id: 1 },
    headers: { 'X-Telegram-Bot-Api-Secret-Token': 'not-the-configured-secret' },
  });
  // 401 when a webhook secret is configured, 404 when the webhook is disabled; never processed.
  expect([401, 404]).toContain(r.status());
});
