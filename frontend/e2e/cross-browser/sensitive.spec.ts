import type { Page } from '@playwright/test';
import { expect, test } from '../acceptance/fixtures';
import { linkFromMail, STRONG_PASSWORD, totp, URLS } from '../support';

/**
 * Sensitive operations against the REAL backend (TASK-013.2). run.sh starts the isolated QA backend
 * with short confirmation windows (TELECART_E2E_CONFIRMATION_WINDOW seconds instead of 10 minutes for
 * the seller password and 5 minutes for the administrator code), so the server itself asks again.
 * The code is the production code; only these two durations differ.
 */
const WINDOW = Number(process.env.TELECART_E2E_CONFIRMATION_WINDOW ?? 0);
test.skip(
  !WINDOW,
  'TELECART_E2E_CONFIRMATION_WINDOW not set (needs a backend with short windows, see run.sh)',
);

/** Lets the server window pass: a server-side timer, so there is nothing on the page to wait for. */
const windowPasses = (page: Page) => page.waitForTimeout((WINDOW + 1) * 1000);

async function nextCode(secret: string, used: string) {
  let code = used;
  // Each code is accepted once: wait for the next 30-second step.
  await expect.poll(() => (code = totp(secret)), { timeout: 35_000, intervals: [1000] }).not.toBe(used);
  return code;
}

test('sellers sign in with the keyboard only and reach their store', async ({ page, seller, app }) => {
  const store = await seller.store('USD', 'QA Keyboard Shop');
  await page.context().clearCookies();
  await app.open('/');
  await page.getByLabel('Username').focus();
  await page.keyboard.type(seller.username);
  await page.getByLabel('Password', { exact: true }).focus();
  await page.keyboard.type(STRONG_PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: /^Welcome/ })).toBeVisible();
  await app.open(`/stores/${String(store.storeId)}/products`);
  await app.expectStorePage('Products', 'QA Keyboard Shop');
});

test('seller changes the recovery email: the server asks for the password first', async ({
  page,
  request,
  seller,
  app,
}) => {
  await app.open('/settings/security');
  const next = `${seller.username}.new@example.test`;
  await page.getByLabel('New recovery email').fill(next);
  await windowPasses(page);
  const refused = page.waitForResponse((r) => r.url().endsWith('/seller/account/recovery-email'));
  await page.keyboard.press('Enter');
  expect((await refused).status()).toBe(403);
  const dialog = page.getByRole('dialog', { name: 'Confirm it is you' });
  const password = dialog.getByLabel('Password', { exact: true });
  await expect(password).toBeFocused();
  await password.fill('not the right password');
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('alert')).toContainText('The username or password is incorrect.');
  await password.fill(STRONG_PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Recovery email changed.' })).toBeVisible();
  await expect(dialog).toHaveCount(0);
  expect((await linkFromMail(request, next, 'confirm your recovery email')).pathname).toBe('/verify-email');
});

test('administrator restricts a seller: the server asks for a fresh code first', async ({
  page,
  seller,
}, testInfo) => {
  test.setTimeout(150_000);
  const prefix = process.env.TELECART_E2E_ADMIN_PREFIX ?? 'e2e.admin.';
  await page.goto(URLS.admin);
  await page.getByLabel('Username').fill(`${prefix}${testInfo.project.name.replace('-', '.')}`);
  await page.getByLabel('Password', { exact: true }).fill(process.env.TELECART_E2E_ADMIN_PASSWORD ?? '');
  await page.getByRole('button', { name: 'Continue' }).click();
  const secret = (await page.getByLabel('Setup key').textContent()) ?? '';
  const first = totp(secret);
  await page.getByLabel('6-digit code from your authenticator app').fill(first);
  await page.getByRole('button', { name: 'Confirm and continue' }).click();
  await page.getByLabel('I have stored these recovery codes safely').check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: /^Welcome/ })).toBeVisible();

  await page.goto(`${URLS.admin}/sellers`);
  await page.getByRole('searchbox').fill(seller.username);
  await page.keyboard.press('Enter');
  const row = page.getByRole('row').filter({ hasText: seller.username });
  await row.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByRole('heading', { level: 2, name: seller.username })).toBeFocused();
  await page.getByLabel(/^Reason/).fill('Synthetic cross-browser check');
  await windowPasses(page);
  await page.getByRole('button', { name: 'Restrict', exact: true }).click();
  const code = page.getByLabel('Authenticator code or recovery code');
  await expect(code).toBeFocused();
  await expect(page.getByText(`Restrict: ${seller.username}`)).toBeVisible();
  await code.fill('000000');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toBeVisible();
  // The refused code changed nothing.
  expect((await seller.call('GET', '/seller/account')).restriction).toBe('ACTIVE');
  await code.fill(await nextCode(secret, first));
  await page.keyboard.press('Enter');
  await expect(code).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'Seller updated.' })).toBeVisible();
  await expect(row.getByText('Restricted', { exact: true })).toBeVisible();
  // A restriction ends the seller's sessions at once.
  expect((await page.request.get(`${URLS.seller}/api/v1/seller/account`)).status()).toBe(401);
});
