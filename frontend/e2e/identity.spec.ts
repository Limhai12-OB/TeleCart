import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './diagnostics';
import { linkFromMail, signInitData, STRONG_PASSWORD, totp, uniqueName, URLS } from './support';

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

async function toggleNav(page: Page) {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
}

test('seller registers, verifies the recovery email, signs out and signs in again', async ({
  page,
  request,
}) => {
  const username = uniqueName('e2e');
  await register(page, username);
  await expect(page.getByText('Not verified')).toBeVisible();
  await axeClean(page);
  const cookies = await page.context().cookies();
  const session = cookies.find((c) => c.name === 'tc_sid');
  expect(session?.httpOnly).toBe(true);
  expect(session?.sameSite).toBe('Strict');
  // the session secret is not readable by page scripts
  expect(await page.evaluate(() => document.cookie)).not.toContain('tc_sid');

  const link = await linkFromMail(request, `${username}@example.test`, 'confirm your recovery email');
  expect(link.pathname).toBe('/verify-email');
  await page.goto(`${URLS.seller}${link.pathname}${link.hash}`);
  await expect(page).toHaveURL(`${URLS.seller}/verify-email`); // token removed from the address bar
  await page.getByRole('button', { name: 'Confirm email' }).click();
  await expect(page.getByText('Your recovery email is confirmed.')).toBeVisible();

  await toggleNav(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to your seller account' })).toBeVisible();
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill('not the right password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('The username or password is incorrect.')).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill(STRONG_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: /^Welcome/ })).toBeVisible();
  await expect(page.getByText('Connected to TeleCart')).toBeVisible();
});

test('password reset by email link, without automatic sign-in', async ({ page, request }) => {
  const username = uniqueName('e2r');
  await register(page, username);
  const verify = await linkFromMail(request, `${username}@example.test`, 'confirm your recovery email');
  await page.goto(`${URLS.seller}${verify.pathname}${verify.hash}`);
  await page.getByRole('button', { name: 'Confirm email' }).click();
  await expect(page.getByText('Your recovery email is confirmed.')).toBeVisible();
  await toggleNav(page);
  await page.getByRole('button', { name: 'Sign out' }).click();

  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await page.getByLabel('Username or recovery email').fill(username);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText(/If an account matches, a reset link has been sent/)).toBeVisible();
  const reset = await linkFromMail(request, `${username}@example.test`, 'reset your password');
  await page.goto(`${URLS.seller}${reset.pathname}${reset.hash}`);
  await page.getByLabel('New password').fill('amber valley kite 19');
  await page.getByRole('button', { name: 'Set new password' }).click();
  await expect(
    page.getByText(/Your password was changed and all your sessions were signed out/),
  ).toBeVisible();
  // the same link cannot be used twice (load the page afresh, as opening the email link again would)
  await page.goto('about:blank');
  await page.goto(`${URLS.seller}${reset.pathname}${reset.hash}`);
  await page.getByLabel('New password').fill('another fresh phrase 5');
  await page.getByRole('button', { name: 'Set new password' }).click();
  await expect(page.getByText('This link is invalid or has expired. Request a new one.')).toBeVisible();
  await page.goto(`${URLS.seller}/`);
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill('amber valley kite 19');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: /^Welcome/ })).toBeVisible();
});

test('idle seller session locks on the server and unlocks only with the password', async ({ page }) => {
  test.setTimeout(150_000);
  const username = uniqueName('e2l');
  await register(page, username);
  // e2e profile: idle lock after 1 minute (production default: 30 minutes)
  await page.waitForTimeout(65_000);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Session locked' })).toBeVisible();
  await expect(page.getByText(new RegExp(`session for ${username} was locked`))).toBeVisible();
  const api = await page.request.get(`${URLS.seller}/api/v1/seller/account`);
  expect(api.status()).toBe(401);
  expect((await api.json()).code).toBe('SESSION_LOCKED');
  await axeClean(page);
  await page.getByLabel('Password', { exact: true }).fill('wrong password for unlock');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByText('The username or password is incorrect.')).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill(STRONG_PASSWORD);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByRole('heading', { name: 'Account security' })).toBeVisible();
});

test('administrator enrols TOTP, receives recovery codes once and signs in with MFA', async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  const password = process.env.TELECART_E2E_ADMIN_PASSWORD;
  test.skip(!password, 'TELECART_E2E_ADMIN_PASSWORD not set (provision e2e administrators first)');
  const username = `${process.env.TELECART_E2E_ADMIN_PREFIX ?? 'e2e.admin.'}${testInfo.project.name.replace('-', '.')}`;
  await page.goto(URLS.admin);
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password ?? '');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Set up two-step verification' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'QR code for your authenticator app' })).toBeVisible();
  await axeClean(page);
  const secret = (await page.getByLabel('Setup key').textContent()) ?? '';
  await page.getByLabel('6-digit code from your authenticator app').fill(totp(secret));
  await page.getByRole('button', { name: 'Confirm and continue' }).click();
  await expect(page.getByRole('heading', { name: 'Save your recovery codes' })).toBeVisible();
  const codes = await page.locator('.auth-codes code').allTextContents();
  expect(codes).toHaveLength(10);
  await page.getByLabel('I have stored these recovery codes safely').check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: /^Welcome/ })).toBeVisible();
  await toggleNav(page);
  await expect(
    page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Seller verification' }),
  ).toBeVisible();
  await toggleNav(page); // close the narrow-screen menu again

  // administrator cookies do not work on seller endpoints
  const seller = await page.request.get(`${URLS.admin}/api/v1/seller/account`);
  expect(seller.status()).toBe(401);

  await toggleNav(page); // sign-out lives in the menu on narrow screens (AUD-15)
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password ?? '');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Two-step verification' })).toBeVisible();
  // a recovery code works once
  await page.getByLabel('Authenticator code or recovery code').fill(codes[0] ?? '');
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByRole('heading', { name: /^Welcome/ })).toBeVisible();
  await toggleNav(page); // sign-out lives in the menu on narrow screens (AUD-15)
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password ?? '');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Authenticator code or recovery code').fill(codes[0] ?? '');
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByText('The sign-in details are incorrect.')).toBeVisible();
});

test('customer signs in from validated Telegram data; replayed and forged data are refused', async ({
  page,
  context,
}) => {
  test.skip(!process.env.TELECART_TELEGRAM_BOT_TOKEN, 'synthetic TELECART_TELEGRAM_BOT_TOKEN not set');
  const userId = 700_000_000 + Math.floor(Math.random() * 100_000_000);
  const initData = signInitData(userId, 'Sokha');
  await context.addInitScript((data) => {
    (window as unknown as { Telegram: unknown }).Telegram = {
      WebApp: {
        initData: data,
        platform: 'android',
        version: '10.1',
        colorScheme: 'light',
        initDataUnsafe: {},
      },
    };
  }, initData);
  const created = page.waitForResponse((r) => r.url().endsWith('/api/v1/customer/auth/telegram-sessions'));
  await page.goto(URLS.customer);
  expect((await created).status()).toBe(201);
  await expect(page.getByRole('heading', { name: 'Hi, Sokha' })).toBeVisible();
  await expect(page.getByText('Verified with Telegram')).toBeVisible();
  const stored = await page.evaluate(
    () => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie,
  );
  expect(stored).not.toMatch(/accessToken|Bearer/);
  // reopening with the same payload is a replay
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Please reopen TeleCart');
});

test('forged Telegram data is refused', async ({ page, context }) => {
  test.skip(!process.env.TELECART_TELEGRAM_BOT_TOKEN, 'synthetic TELECART_TELEGRAM_BOT_TOKEN not set');
  const forged = signInitData(123456, 'Mallory').replace('Mallory', 'Admin');
  await context.addInitScript((data) => {
    (window as unknown as { Telegram: unknown }).Telegram = {
      WebApp: { initData: data, initDataUnsafe: {} },
    };
  }, forged);
  await page.goto(URLS.customer);
  await expect(page.getByText(/could not be verified/)).toBeVisible();
});

test('customer Mini App follows the Telegram dark theme and recovers from a network failure', async ({
  page,
  context,
}) => {
  test.skip(!process.env.TELECART_TELEGRAM_BOT_TOKEN, 'synthetic TELECART_TELEGRAM_BOT_TOKEN not set');
  const initData = signInitData(600_000_000 + Math.floor(Math.random() * 100_000_000), 'Dara');
  await context.addInitScript((data) => {
    (window as unknown as { Telegram: unknown }).Telegram = {
      WebApp: {
        initData: data,
        platform: 'ios',
        version: '8.0',
        colorScheme: 'dark',
        initDataUnsafe: {},
        themeParams: {},
      },
    };
  }, initData);
  let failOnce = true;
  await page.route('**/api/v1/customer/auth/telegram-sessions', async (route) => {
    if (failOnce) {
      failOnce = false;
      await route.abort('internetdisconnected');
    } else {
      await route.continue();
    }
  });
  await page.goto(URLS.customer);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('alert')).toContainText('No connection to TeleCart');
  await axeClean(page);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Dara' })).toBeVisible();
});
