import { expect, test, type Locator, type Page } from '@playwright/test';
import { sizeClass } from '../support';
import { IDS, stubApi, type Variant } from '../visual/fixtures';
import { baseUrl, layoutFindings, SCREENS, type Screen } from '../visual/screens';

/**
 * Keyboard, focus, announcement, motion and zoom behaviour in every engine (TASK-013.2), with the
 * synthetic fixtures of the visual suite: no backend. Runs only with TELECART_E2E_BROWSERS set
 * (e2e/cross-browser/run.sh). Automated checks are not a screen reader test.
 */
const S = `/stores/${IDS.store}`;

async function open(
  page: Page,
  app: Screen['app'],
  path: string,
  variant: Variant,
  lang: 'en' | 'km' = 'en',
  reducedMotion: 'reduce' | 'no-preference' = 'reduce',
) {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion });
  await page.addInitScript((l) => localStorage.setItem('telecart.language', l), lang);
  await stubApi(page, variant);
  await page.goto(`${baseUrl(app)}${path}`);
  await page.waitForLoadState('networkidle');
}

const problem = (status: number, code: string) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'urn:x', title: code, status, code, correlationId: 'fixture' }),
});

/** Presses Tab until the control has focus, as a keyboard user does; fails if it is not reachable. */
async function tabTo(page: Page, target: Locator, limit = 60) {
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((el) => el === document.activeElement)) return;
  }
  throw new Error(`not reachable with ${limit} Tab presses: ${String(target)}`);
}

/** The focused control shows an outline or a ring and lies inside the window. */
async function expectFocusShown(target: Locator) {
  await expect(target).toBeFocused();
  await expect(target).toBeInViewport();
  const shown = await target.evaluate((el) => {
    const indicator = (node: Element) => {
      const style = getComputedStyle(node);
      return (
        (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== 'none'
      );
    };
    return indicator(el);
  });
  expect(shown, 'focus indicator').toBe(true);
}

/** Tab and Shift+Tab, more often than the dialog has controls, never leave it. */
async function expectTrapped(page: Page, dialog: Locator) {
  const count = await dialog.locator('a[href], button, input, select, textarea').count();
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < count + 2; i++) {
      await page.keyboard.press(key);
      const inside = await dialog.evaluate((el) => el.contains(document.activeElement));
      expect(inside, `${key} number ${i + 1} stays in the dialog`).toBe(true);
    }
  }
}

test.describe('keyboard only', () => {
  test('seller sign-in: fields in order, refused sign-in announced, Enter submits', async ({ page }) => {
    await open(page, 'seller', '/', { seller: 'anonymous' });
    await page.route('**/seller/auth/login', (r) => r.fulfill(problem(401, 'AUTHENTICATION_FAILED')));
    const username = page.getByLabel('Username');
    const password = page.getByLabel('Password', { exact: true });
    await tabTo(page, username);
    await expectFocusShown(username);
    await page.keyboard.type('sokha.crafts');
    await tabTo(page, password, 2);
    await expectFocusShown(password);
    await page.keyboard.type('not the password');
    const sent = page.waitForRequest('**/seller/auth/login');
    await page.keyboard.press('Enter');
    expect((await sent).postDataJSON()).toMatchObject({ username: 'sokha.crafts' });
    await expect(page.getByRole('alert')).toContainText('The username or password is incorrect.');
    await expect(username).toHaveValue('sokha.crafts');
    await expect(password).toHaveValue('');
    // Focus is not lost: the next Tab continues in the form, not at the top of the page.
    await expect(password).toBeFocused();
  });

  test('administrator code: name, hint and announced error', async ({ page }) => {
    await open(page, 'admin', '/', { admin: 'mfa' });
    await page.route('**/admin/auth/mfa-verification*', (r) =>
      r.fulfill(problem(401, 'AUTHENTICATION_FAILED')),
    );
    const code = page.getByRole('textbox', { name: 'Authenticator code or recovery code' });
    await tabTo(page, code);
    await expectFocusShown(code);
    await expect(code).toHaveAccessibleDescription(/.+/);
    await page.keyboard.type('000000');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('alert')).toContainText('The sign-in details are incorrect.');
  });

  test('store navigation: reach a section and arrive on its page', async ({ page }, testInfo) => {
    await open(page, 'seller', '/', { seller: 'active', rememberedStore: IDS.store });
    const products = page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Products' });
    if (sizeClass(testInfo.project.name) === 'mobile') {
      const menu = page.getByRole('button', { name: 'Menu' });
      await tabTo(page, menu);
      await expectFocusShown(menu);
      await page.keyboard.press('Enter');
      await expect(menu).toHaveAttribute('aria-expanded', 'true');
      // Escape closes the drawer and returns to the Menu button.
      await page.locator('#dash-nav').getByRole('link').first().waitFor();
      await page.keyboard.press('Escape');
      await expect(menu).toBeFocused();
      await page.keyboard.press('Enter');
      await products.waitFor();
    }
    await tabTo(page, products);
    await expectFocusShown(products);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: 'Products' })).toBeVisible();
  });

  test('product editor: unsaved changes dialog holds focus and gives it back', async ({ page }) => {
    await open(page, 'seller', `${S}/products/${IDS.product}`, { seller: 'active' });
    const name = page.getByLabel(/^Product name \(English/);
    await name.focus();
    await page.keyboard.press('End');
    await page.keyboard.type(' 2');
    const back = page.getByRole('link', { name: 'Back to products' });
    await back.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toHaveAccessibleName(/.+/);
    await expect(dialog).toHaveAccessibleDescription(/.+/);
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect.poll(() => dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await expectTrapped(page, dialog);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(back).toBeFocused();
    await expect(name).toHaveValue(/ 2$/);
  });

  for (const opener of ['keyboard', 'pointer'] as const) {
    test(`stock dialog opened by ${opener}: focus inside, trapped, returned to the row`, async ({ page }) => {
      await open(page, 'seller', `${S}/inventory`, { seller: 'active' });
      const adjust = page.getByRole('button', { name: 'Adjust SCARF-SILK-RED' });
      if (opener === 'keyboard') {
        await adjust.focus();
        await page.keyboard.press('Enter');
      } else {
        await adjust.click();
      }
      const dialog = page.getByRole('dialog');
      await expect(dialog).toHaveAccessibleName(/.+/);
      await expect(dialog.getByLabel('Type of change')).toBeFocused();
      await expectTrapped(page, dialog);
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(adjust).toBeFocused();
    });
  }

  test('stock dialog: a refused save is announced and the number is kept', async ({ page }) => {
    await open(page, 'seller', `${S}/inventory`, { seller: 'active' });
    await page.route('**/inventory/adjustments', (r) => r.fulfill(problem(503, 'SERVICE_UNAVAILABLE')));
    await page.getByRole('button', { name: 'Adjust SCARF-SILK-RED' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Type of change').selectOption('RESTOCK');
    await dialog.getByLabel(/^Quantity/).fill('5');
    await dialog.getByLabel(/^Reason/).fill('Synthetic delivery');
    await dialog.getByRole('button', { name: 'Save adjustment' }).focus();
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('alert')).toContainText(/\S/);
    await expect(dialog.getByLabel(/^Quantity/)).toHaveValue('5');
  });

  test('sensitive seller change: the password question takes focus, names the command, errors announced', async ({
    page,
  }) => {
    await open(page, 'seller', '/settings/security', { seller: 'active' });
    await page.route('**/seller/account/recovery-email', (r) =>
      r.fulfill(problem(403, 'REAUTHENTICATION_REQUIRED')),
    );
    await page.route('**/seller/auth/reauthentication*', (r) =>
      r.fulfill(problem(401, 'AUTHENTICATION_FAILED')),
    );
    await page.getByLabel('New recovery email').fill('synthetic@example.test');
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Confirm it is you' });
    const password = dialog.getByLabel('Password', { exact: true });
    await expect(dialog).toContainText('Change recovery email');
    await expectFocusShown(password);
    await page.keyboard.type('wrong synthetic password');
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('alert')).toContainText('The username or password is incorrect.');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByLabel('New recovery email')).toHaveValue('synthetic@example.test');
  });

  test('administrator decision: the code question takes focus and names the decision', async ({ page }) => {
    await open(page, 'admin', '/verification', { admin: 'active' });
    await page.route('**/admin/verification-submissions/*/decision*', (r) =>
      r.fulfill(problem(403, 'MFA_STEP_UP_REQUIRED')),
    );
    const details = page.getByRole('button', { name: 'Open' }).first();
    await details.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 2, name: 'sokha.crafts' })).toBeFocused();
    await tabTo(page, page.getByRole('button', { name: 'Approve' }), 10);
    await page.keyboard.press('Enter');
    const prompt = page.locator('section').filter({
      has: page.getByRole('heading', { name: 'Confirm with your authenticator code to continue' }),
    });
    await expect(prompt.last()).toContainText('Approve: sokha.crafts');
    await expectFocusShown(page.getByLabel('Authenticator code or recovery code'));
  });

  test('customer store: every stop is visible and named', async ({ page }) => {
    await open(page, 'customer', '/s/sokha-crafts', { telegram: 'signed-in' });
    await expect(page.getByRole('heading', { name: 'Sokha Crafts' })).toBeVisible();
    const stops = new Set<string>();
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      const focused = page.locator(':focus');
      if ((await focused.count()) === 0) continue;
      await expect(focused).toHaveAccessibleName(/\S/);
      await expectFocusShown(focused);
      stops.add(await focused.evaluate((el) => el.outerHTML.slice(0, 120)));
    }
    expect(stops.size).toBeGreaterThan(0);
  });
});

/** After a question closes, focus goes back to where the person was (as the stock dialog does). */
test.describe('focus after cancelling a confirmation', () => {
  test('seller password question', async ({ page }) => {
    await open(page, 'seller', '/settings/security', { seller: 'active' });
    await page.route('**/seller/account/recovery-email', (r) =>
      r.fulfill(problem(403, 'REAUTHENTICATION_REQUIRED')),
    );
    await page.getByLabel('New recovery email').fill('synthetic@example.test');
    const submit = page.getByRole('button', { name: 'Change recovery email' });
    await submit.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(submit).toBeFocused();
  });

  test('administrator code question', async ({ page }) => {
    await open(page, 'admin', '/verification', { admin: 'active' });
    await page.route('**/admin/verification-submissions/*/decision*', (r) =>
      r.fulfill(problem(403, 'MFA_STEP_UP_REQUIRED')),
    );
    await page.getByRole('button', { name: 'Open' }).first().click();
    const approve = page.getByRole('button', { name: 'Approve' });
    await approve.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Authenticator code or recovery code')).toBeFocused();
    await tabTo(page, page.getByRole('button', { name: 'Cancel' }), 4);
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Authenticator code or recovery code')).toHaveCount(0);
    await expect(approve).toBeFocused();
  });
});

test.describe('motion, zoom and Khmer', () => {
  test('reduced motion removes animations and transitions', async ({ page }) => {
    const longest = () =>
      page.evaluate(() => {
        const seconds = (v: string) =>
          Math.max(...v.split(',').map((x) => parseFloat(x) * (x.trim().endsWith('ms') ? 0.001 : 1)));
        return Math.max(
          ...Array.from(document.querySelectorAll('*')).map((el) => {
            const style = getComputedStyle(el);
            const animation = style.animationName === 'none' ? 0 : seconds(style.animationDuration);
            return Math.max(animation, seconds(style.transitionDuration));
          }),
        );
      });
    await open(page, 'seller', `${S}/inventory`, { seller: 'active' }, 'en', 'no-preference');
    await page.getByRole('button', { name: 'Adjust SCARF-SILK-RED' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await longest(), 'motion exists without the preference').toBeGreaterThan(0.01);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(longest).toBeLessThanOrEqual(0.001);
  });

  /**
   * Browser zoom cannot be driven by Playwright. Zooming to 200% halves the window in CSS pixels, so a
   * half-size window is the equivalent for layout; 320 px is 400% zoom of a 1280 px window (WCAG 1.4.10).
   */
  const ZOOMED = [
    'seller-login',
    'seller-home-store',
    'seller-product-edit',
    'seller-inventory',
    'seller-inventory-adjust',
    'seller-store-confirm',
    'seller-security',
    'admin-login',
    'admin-verification',
    'admin-payment-reviews',
    'customer-store',
  ];
  for (const id of ZOOMED) {
    test(`200% and 400% zoom equivalent: ${id}`, async ({ page }, testInfo) => {
      test.skip(
        sizeClass(testInfo.project.name) !== 'desktop',
        'the window size is set here; once per engine',
      );
      const screen = SCREENS.find((s) => s.id === id);
      if (!screen) throw new Error(`unknown screen ${id}`);
      for (const [width, height] of [
        [640, 400],
        [320, 568],
      ] as const) {
        await page.setViewportSize({ width, height });
        for (const lang of ['en', 'km'] as const) {
          await open(page, screen.app, screen.path, screen.variant, lang);
          await page.getByText(screen.ready).first().waitFor({ state: 'attached' });
          if (screen.act) await screen.act(page);
          const where = `${id} ${width}px ${lang}`;
          // A long Khmer button label may wrap to two lines here (text must wrap at this zoom, WCAG
          // 1.4.4). Every other height difference still fails: see singleLineHeights.
          const findings = (await layoutFindings(page)).filter(
            (f) => f.type !== 'inconsistent-control-heights',
          );
          expect(findings, where).toEqual([]);
          // At most one height: a page without controls (the customer store) has none to compare.
          expect((await singleLineHeights(page)).length, where).toBeLessThanOrEqual(1);
          expect(await clippedText(page), where).toEqual([]);
          await page.unrouteAll({ behavior: 'ignoreErrors' });
        }
      }
    });
  }

  test('Khmer: language, bundled font and unclipped text', async ({ page }) => {
    for (const id of [
      'seller-login',
      'seller-home-store',
      'seller-inventory',
      'admin-sellers',
      'customer-store',
    ]) {
      const screen = SCREENS.find((s) => s.id === id);
      if (!screen) throw new Error(`unknown screen ${id}`);
      await open(page, screen.app, screen.path, screen.variant, 'km');
      await page.getByText(screen.ready).first().waitFor({ state: 'attached' });
      await expect(page.locator('html')).toHaveAttribute('lang', 'km');
      const fonts = await page.evaluate(async () => {
        await document.fonts.ready;
        return Array.from(document.fonts)
          .filter((f) => f.status === 'loaded')
          .map((f) => f.family.replace(/["']/g, ''));
      });
      expect(
        fonts.some((f) => /Khmer/i.test(f)),
        `${id}: ${fonts.join(', ')}`,
      ).toBe(true);
      expect(await clippedText(page), id).toEqual([]);
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    }
  });
});

/** Visible text cut off by its own box without an ellipsis (visually hidden text is meant to be cut). */
function clippedText(page: Page) {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('h1, h2, h3, p, label, button, a, dt, dd, th, td, legend, span'))
      .filter((el) => {
        const style = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        if (box.width <= 1 || box.height <= 1 || style.visibility === 'hidden') return false;
        if (!Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent?.trim())) return false;
        if (el.closest('.tc-visually-hidden') || style.textOverflow === 'ellipsis') return false;
        const cutX = ['hidden', 'clip'].includes(style.overflowX) && el.scrollWidth > el.clientWidth + 1;
        const cutY = ['hidden', 'clip'].includes(style.overflowY) && el.scrollHeight > el.clientHeight + 1;
        return cutX || cutY;
      })
      .map((el) => `${el.tagName.toLowerCase()}.${el.className}: ${el.textContent?.trim().slice(0, 40)}`),
  );
}

/** Distinct heights of the controls (as layoutFindings measures them), without buttons on two lines. */
function singleLineHeights(page: Page) {
  return page.evaluate(() => {
    const controls = document.querySelectorAll(
      'input:not([type=checkbox]):not([type=radio]):not([type=file]):not(.tc-visually-hidden), select, .tc-button:not(.tc-button--sm)',
    );
    const heights = Array.from(controls)
      .filter((el) => {
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (box.width === 0 || box.height === 0 || style.visibility === 'hidden') return false;
        if (el.closest('.dash-store-switcher')) return false;
        if (el.tagName !== 'BUTTON') return true;
        const text = document.createRange();
        text.selectNodeContents(el);
        return text.getBoundingClientRect().height < parseFloat(style.lineHeight) * 1.5;
      })
      .map((el) => Math.round(el.getBoundingClientRect().height));
    return [...new Set(heights)];
  });
}
