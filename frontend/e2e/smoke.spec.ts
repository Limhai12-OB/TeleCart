import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { URLS } from './support';

/** Each app's landing view and the API call that proves it reached the real backend. */
const APPS = [
  {
    name: 'customer',
    url: `${URLS.customer}/`,
    heading: 'Welcome to TeleCart',
    probe: '/api/v1/public/platform-status',
  },
  {
    name: 'seller',
    url: `${URLS.seller}/`,
    heading: 'Sign in to your seller account',
    probe: '/api/v1/seller/auth/session',
  },
  {
    name: 'admin',
    url: `${URLS.admin}/`,
    heading: 'Administrator sign-in',
    probe: '/api/v1/admin/auth/session',
  },
];

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem('telecart.language', 'en'));
});

for (const app of APPS) {
  test(`${app.name} renders and reaches the real backend`, async ({ page }) => {
    const probe = page.waitForResponse((r) => r.url().endsWith(app.probe));
    await page.goto(app.url);
    await expect(page.getByRole('heading', { name: app.heading })).toBeVisible();
    const response = await probe;
    expect(response.status()).toBe(200);
    expect(response.headers()['x-correlation-id']).toBeTruthy();
  });

  test(`${app.name} shows an error state when the backend is unreachable`, async ({ page }) => {
    // Simulated network failure for this request only (the real backend keeps running).
    await page.route(`**${app.probe}`, (route) => route.abort('connectionrefused'));
    await page.goto(app.url);
    await expect(page.getByRole('alert')).toContainText('cannot be reached');
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  test(`${app.name} switches to Khmer`, async ({ page }) => {
    await page.goto(app.url);
    await page.getByRole('button', { name: 'ខ្មែរ' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'km');
  });

  test(`${app.name} has no serious or critical axe violations`, async ({ page }) => {
    await page.goto(app.url);
    await expect(page.getByRole('heading', { name: app.heading })).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(blocking.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}

test('customer status is shown on the landing page', async ({ page }) => {
  await page.goto(URLS.customer);
  await expect(page.getByText('Connected to TeleCart')).toBeVisible();
  await expect(page.getByText('Browsing as a guest. Open the shop from Telegram to sign in.')).toBeVisible();
});

test('protected API stays protected through the frontend proxy', async ({ request }) => {
  const response = await request.get(`${URLS.seller}/api/v1/seller/stores`);
  expect(response.status()).toBe(401);
  expect((await response.json()).code).toBe('AUTHENTICATION_REQUIRED');
  const admin = await request.get(`${URLS.admin}/api/v1/admin/sellers`);
  expect(admin.status()).toBe(401);
});
