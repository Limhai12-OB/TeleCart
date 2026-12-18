import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { URLS } from './support';

/** Each app's landing view and the API call that proves it reached the real backend. */
const DASHBOARDS = [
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
const LANDINGS = [
  { name: 'customer', url: `${URLS.customer}/`, heading: 'Shop your favourite stores on Telegram' },
  ...DASHBOARDS,
];

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem('telecart.language', 'en'));
});

for (const app of DASHBOARDS) {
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
}

for (const app of LANDINGS) {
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

test('customer guest state is shown outside Telegram without developer diagnostics', async ({ page }) => {
  await page.goto(URLS.customer);
  await expect(page.getByRole('heading', { name: 'Browsing as a guest' })).toBeVisible();
  await expect(page.getByText('Developer diagnostics')).toHaveCount(0); // production build
  await expect(page.getByText('Connected to TeleCart')).toHaveCount(0);
});

test('layouts have no horizontal scrolling from 360 to 1440 px, in English and Khmer', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'viewport sweep runs once');
  for (const language of ['en', 'km']) {
    await page.addInitScript((l) => localStorage.setItem('telecart.language', l), language);
    for (const width of [360, 390, 430, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      for (const url of [URLS.customer, `${URLS.seller}/`, `${URLS.seller}/register`, URLS.admin]) {
        await page.goto(url);
        await page.waitForLoadState('networkidle');
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${url} at ${width}px (${language})`).toBeLessThanOrEqual(0);
      }
    }
  }
});

test('protected API stays protected through the frontend proxy', async ({ request }) => {
  const response = await request.get(`${URLS.seller}/api/v1/seller/stores`);
  expect(response.status()).toBe(401);
  expect((await response.json()).code).toBe('AUTHENTICATION_REQUIRED');
  const admin = await request.get(`${URLS.admin}/api/v1/admin/sellers`);
  expect(admin.status()).toBe(401);
});
