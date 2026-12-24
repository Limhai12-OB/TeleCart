import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { sizeClass } from '../support';
import { stubApi } from './fixtures';
import { baseUrl, layoutFindings, SCREENS, type Screen } from './screens';

/**
 * Visual regression and layout checks (PROMPT-008.1 Batch I) with synthetic fixtures: no backend and
 * no personal data. Layout assertions run for every screen; screenshots cover a risk-based matrix.
 * Baselines are Linux images generated in the official Playwright container (see the visual
 * regression strategy); `TELECART_VISUAL_SNAPSHOTS=1` enables the screenshot comparisons.
 */
test.use({ timezoneId: 'Asia/Phnom_Penh', locale: 'en-US' });

async function load(page: Page, screen: Screen, theme: 'light' | 'dark', lang: 'en' | 'km') {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await page.addInitScript((l) => localStorage.setItem('telecart.language', l), lang);
  await stubApi(page, screen.variant);
  await page.goto(`${baseUrl(screen.app)}${screen.path}`);
  await page.getByText(screen.ready).first().waitFor({ state: 'attached', timeout: 10_000 });
  await page.waitForLoadState('networkidle');
  if (screen.act) await screen.act(page);
  await page.evaluate(() => document.fonts.ready);
}

for (const screen of SCREENS) {
  test(`layout: ${screen.id}`, async ({ page }) => {
    for (const [theme, lang] of [
      ['light', 'en'],
      ['dark', 'km'],
    ] as const) {
      await load(page, screen, theme, lang);
      expect(await layoutFindings(page), `${screen.id} ${theme} ${lang}`).toEqual([]);
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    }
  });
}

/** Risk-based screenshot matrix: the screens with the most form controls, both themes, both languages. */
const MATRIX: ReadonlyArray<[string, 'light' | 'dark', 'en' | 'km', 'mobile' | 'desktop']> = [
  ['seller-store-profile', 'light', 'en', 'desktop'],
  ['seller-store-profile', 'light', 'km', 'mobile'],
  ['seller-store-payments', 'dark', 'en', 'desktop'],
  ['seller-store-delivery', 'light', 'en', 'mobile'],
  ['seller-store-policies', 'light', 'km', 'desktop'],
  ['seller-stores', 'light', 'en', 'mobile'],
  ['seller-verification', 'dark', 'en', 'desktop'],
  ['seller-login', 'light', 'en', 'mobile'],
  ['seller-register', 'dark', 'km', 'mobile'],
  ['admin-login', 'light', 'en', 'desktop'],
  ['admin-sellers', 'light', 'en', 'desktop'],
  ['admin-payment-reviews', 'dark', 'en', 'desktop'],
  ['admin-stores', 'light', 'km', 'mobile'],
  ['customer-home', 'light', 'km', 'mobile'],
  ['customer-store', 'light', 'en', 'mobile'],
  ['customer-store', 'dark', 'en', 'mobile'],
  // PROMPT-015: storefront product, cart and store information.
  ['customer-store', 'light', 'km', 'desktop'],
  ['customer-product', 'light', 'en', 'mobile'],
  ['customer-product', 'dark', 'km', 'mobile'],
  ['customer-cart', 'light', 'en', 'mobile'],
  ['customer-cart', 'dark', 'km', 'mobile'],
  ['customer-store-info', 'light', 'en', 'mobile'],
  // PROMPT-016A: checkout, order request, orders; the seller's read-only order requests.
  ['customer-checkout', 'light', 'en', 'mobile'],
  ['customer-checkout', 'dark', 'km', 'mobile'],
  ['customer-order', 'light', 'en', 'mobile'],
  ['customer-order', 'dark', 'km', 'mobile'],
  ['customer-orders', 'light', 'en', 'mobile'],
  ['seller-app-orders', 'light', 'en', 'mobile'],
  ['seller-app-order', 'light', 'km', 'mobile'],
  ['seller-app-order-quoted', 'light', 'en', 'mobile'],
  ['seller-app-order-quoted', 'dark', 'km', 'mobile'],
  ['customer-order-quote', 'light', 'en', 'mobile'],
  ['customer-order-quote', 'dark', 'km', 'mobile'],
  ['seller-products', 'light', 'en', 'desktop'],
  ['seller-products', 'light', 'km', 'mobile'],
  ['seller-product-edit', 'light', 'en', 'desktop'],
  ['seller-product-edit', 'dark', 'km', 'mobile'],
  ['seller-categories', 'light', 'en', 'mobile'],
  ['seller-inventory', 'dark', 'en', 'desktop'],
  ['seller-inventory', 'light', 'en', 'mobile'],
  ['seller-inventory-adjust', 'light', 'en', 'mobile'],
  ['seller-disclosures', 'light', 'km', 'desktop'],
  ['seller-home-store', 'light', 'en', 'desktop'],
  ['seller-home-store', 'light', 'km', 'mobile'],
  ['seller-drawer', 'light', 'en', 'mobile'],
  ['seller-app-welcome', 'light', 'en', 'mobile'],
  ['seller-app-welcome', 'dark', 'km', 'mobile'],
  ['seller-app-link', 'light', 'km', 'mobile'],
  ['seller-app-home', 'light', 'en', 'mobile'],
  ['seller-app-home', 'dark', 'en', 'mobile'],
  ['seller-app-home', 'light', 'km', 'mobile'],
  ['seller-app-empty', 'light', 'en', 'mobile'],
  ['seller-app-create', 'light', 'en', 'mobile'],
  ['seller-app-payments', 'light', 'en', 'mobile'],
  ['seller-app-payments', 'dark', 'km', 'mobile'],
  ['seller-app-delivery', 'light', 'en', 'mobile'],
  ['seller-app-policies', 'light', 'km', 'mobile'],
  ['seller-app-share', 'dark', 'en', 'mobile'],
  ['seller-app-account', 'light', 'en', 'mobile'],
  ['seller-app-verification', 'light', 'km', 'mobile'],
  // PROMPT-014C: products, product, options, stock and its change dialog, history, categories.
  ['seller-app-products', 'light', 'en', 'mobile'],
  ['seller-app-products', 'dark', 'km', 'mobile'],
  ['seller-app-product-new', 'light', 'en', 'mobile'],
  ['seller-app-product', 'light', 'km', 'mobile'],
  ['seller-app-options', 'light', 'en', 'mobile'],
  ['seller-app-stock', 'dark', 'en', 'mobile'],
  ['seller-app-stock-change', 'light', 'en', 'mobile'],
  ['seller-app-stock-history', 'light', 'km', 'mobile'],
  ['seller-app-categories', 'light', 'en', 'mobile'],
];

test.describe('screenshots', () => {
  test.skip(!process.env.TELECART_VISUAL_SNAPSHOTS, 'TELECART_VISUAL_SNAPSHOTS not set (Linux baselines)');
  for (const [id, theme, lang, project] of MATRIX) {
    test(`screenshot: ${id} ${theme} ${lang} ${project}`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== project, `runs in the ${project} project`);
      const screen = SCREENS.find((s) => s.id === id);
      if (!screen) throw new Error(`unknown screen ${id}`);
      await load(page, screen, theme, lang);
      await expect(page).toHaveScreenshot(`${id}-${theme}-${lang}-${project}.png`, {
        fullPage: true,
        animations: 'disabled',
        caret: 'hide',
        maxDiffPixelRatio: 0.01,
      });
    });
  }
});

/** F3 responsive sweep: every screen at the nine reference viewports, light theme, Khmer and English. */
const VIEWPORTS = [
  [320, 568],
  [360, 800],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
] as const;

test.describe('responsive sweep', () => {
  test.skip(
    !process.env.TELECART_VISUAL_VIEWPORTS,
    'TELECART_VISUAL_VIEWPORTS not set (full viewport sweep)',
  );
  for (const screen of SCREENS) {
    test(`viewports: ${screen.id}`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'desktop', 'one browser project is enough');
      for (const [width, height] of VIEWPORTS) {
        await page.setViewportSize({ width, height });
        for (const lang of ['en', 'km'] as const) {
          await load(page, screen, 'light', lang);
          expect(await layoutFindings(page), `${screen.id} ${width}x${height} ${lang}`).toEqual([]);
          await page.unrouteAll({ behavior: 'ignoreErrors' });
        }
      }
    });
  }
});

/** Focus and axe run on desktop, except for the menu, which only opens on phones and tablets. */
const stateProject = (id: string) => (id === 'seller-drawer' ? 'mobile' : 'desktop');

/**
 * A7 keyboard reachability and focus styles: on every screen, Tab moves through visible controls and
 * each focused control shows a focus indicator (outline or focus ring), in both themes.
 */
test.describe('keyboard focus', () => {
  for (const screen of SCREENS) {
    test(`focus: ${screen.id}`, async ({ page }, testInfo) => {
      test.skip(
        sizeClass(testInfo.project.name) !== stateProject(screen.id),
        'keyboard focus runs once per screen',
      );
      for (const theme of ['light', 'dark'] as const) {
        await load(page, screen, theme, 'en');
        const findings: string[] = [];
        let reached = 0;
        for (let i = 0; i < 12; i++) {
          await page.keyboard.press('Tab');
          const focus = await page.evaluate(() => {
            const el = document.activeElement as HTMLElement | null;
            if (!el || el === document.body) return null;
            const style = getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            const outline = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
            const ring = style.boxShadow !== 'none' && style.boxShadow !== '';
            // A list row link draws its ring on ::after so it covers the whole row (@telecart/ui ListRow).
            const after = getComputedStyle(el, '::after');
            const afterRing = after.outlineStyle !== 'none' && parseFloat(after.outlineWidth) > 0;
            const name = `${el.tagName.toLowerCase()}${el.getAttribute('aria-label') ? `[${el.getAttribute('aria-label')}]` : ''}${el.textContent ? ` "${el.textContent.trim().slice(0, 24)}"` : ''}`;
            return {
              name,
              visible: rect.width > 0 && rect.height > 0,
              indicator: outline || ring || afterRing,
            };
          });
          if (!focus) continue;
          reached++;
          if (!focus.visible) findings.push(`${focus.name}: focused but not visible`);
          if (!focus.indicator) findings.push(`${focus.name}: no focus indicator`);
        }
        expect(reached, `${screen.id} ${theme}: no keyboard-focusable control`).toBeGreaterThan(0);
        expect(findings, `${screen.id} ${theme}`).toEqual([]);
        await page.unrouteAll({ behavior: 'ignoreErrors' });
      }
    });
  }
});

/**
 * Automated accessibility checks (axe-core, WCAG 2.1 A/AA rules) on every screen in light and
 * dark themes. Serious and critical findings fail. This is not a full WCAG conformance evaluation.
 */
test.describe('accessibility', () => {
  for (const screen of SCREENS) {
    test(`a11y: ${screen.id}`, async ({ page }, testInfo) => {
      test.skip(sizeClass(testInfo.project.name) !== stateProject(screen.id), 'axe runs once per screen');
      for (const theme of ['light', 'dark'] as const) {
        await load(page, screen, theme, theme === 'light' ? 'en' : 'km');
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        const blocking = results.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map(
            (v) =>
              `${v.id}: ${v.nodes
                .map((n) => n.target.join(' '))
                .slice(0, 3)
                .join(', ')}`,
          );
        expect(blocking, `${screen.id} ${theme}`).toEqual([]);
        await page.unrouteAll({ behavior: 'ignoreErrors' });
      }
    });
  }
});
