import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const APPS = [
  { name: 'customer', url: 'http://127.0.0.1:3000/', heading: 'Welcome to TeleCart' },
  { name: 'seller', url: 'http://127.0.0.1:3001/', heading: 'Overview' },
  { name: 'admin', url: 'http://127.0.0.1:3002/', heading: 'Overview' },
];

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem('telecart.language', 'en'));
});

for (const app of APPS) {
  test(`${app.name} shell renders and reaches the real backend`, async ({ page }) => {
    const statusResponse = page.waitForResponse((r) => r.url().endsWith('/api/v1/public/platform-status'));
    await page.goto(app.url);
    await expect(page.getByRole('heading', { name: app.heading })).toBeVisible();
    const response = await statusResponse;
    expect(response.status()).toBe(200);
    expect(response.headers()['x-correlation-id']).toBeTruthy();
    await expect(page.getByText('Connected to TeleCart')).toBeVisible();
  });

  test(`${app.name} shows an error state when the backend is unreachable`, async ({ page }) => {
    // Simulated network failure for this request only (the real backend keeps running).
    await page.route('**/api/v1/public/platform-status', (route) => route.abort('connectionrefused'));
    await page.goto(app.url);
    await expect(page.getByRole('alert')).toContainText('cannot be reached');
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  test(`${app.name} switches to Khmer`, async ({ page }) => {
    await page.goto(app.url);
    await page.getByRole('button', { name: 'ខ្មែរ' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'km');
  });
}

test('admin app is a separate application from the seller app', async ({ page }) => {
  await page.goto('http://127.0.0.1:3002/');
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) {
    // Narrow viewport: navigation is collapsed behind the menu toggle (responsive layout).
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
  }
  await expect(page.getByRole('link', { name: 'Seller verification' })).toBeVisible();
  await page.goto('http://127.0.0.1:3001/');
  await expect(page.getByRole('link', { name: 'Seller verification' })).toHaveCount(0);
});

test('protected API stays protected through the frontend proxy', async ({ request }) => {
  const response = await request.get('http://127.0.0.1:3001/api/v1/seller/stores');
  expect(response.status()).toBe(401);
  expect((await response.json()).code).toBe('AUTHENTICATION_REQUIRED');
});

for (const app of APPS) {
  test(`${app.name} has no serious or critical axe violations`, async ({ page }) => {
    await page.goto(app.url);
    await expect(page.getByRole('heading', { name: app.heading })).toBeVisible();
    await expect(page.getByText('Connected to TeleCart')).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(blocking.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}
