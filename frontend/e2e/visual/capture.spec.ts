import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from '@playwright/test';
import { stubApi } from './fixtures';
import { baseUrl, layoutFindings, SCREENS } from './screens';

/**
 * UI audit capture (not a regression test): screenshots of every implemented screen with synthetic
 * fixtures, plus automatic layout findings. Runs only when TELECART_UI_CAPTURE_DIR is set.
 */
const OUT = process.env.TELECART_UI_CAPTURE_DIR;
test.skip(!OUT, 'TELECART_UI_CAPTURE_DIR not set (UI audit capture only)');

// TELECART_UI_CAPTURE_FOCUS=1: English and Khmer in light and dark, on the mobile project only (focused
// checks of new screens, e.g. PROMPT-017); otherwise the three audit variants below.
const FOCUS = process.env.TELECART_UI_CAPTURE_FOCUS === '1';
const VARIANTS = FOCUS
  ? ([
      { theme: 'light', lang: 'en' },
      { theme: 'dark', lang: 'en' },
      { theme: 'light', lang: 'km' },
      { theme: 'dark', lang: 'km' },
    ] as const)
  : ([
      { theme: 'light', lang: 'en' },
      { theme: 'dark', lang: 'en' },
      { theme: 'light', lang: 'km' },
    ] as const);

for (const screen of SCREENS) {
  test(`capture ${screen.id}`, async ({ page }, testInfo) => {
    const results: Record<string, unknown> = {};
    for (const v of VARIANTS) {
      if (FOCUS && testInfo.project.name !== 'mobile') continue;
      if (!FOCUS && testInfo.project.name === 'desktop' && v.lang === 'km') continue;
      if (!FOCUS && testInfo.project.name === 'mobile' && v.theme === 'dark') continue;
      await page.emulateMedia({ colorScheme: v.theme, reducedMotion: 'reduce' });
      await page.addInitScript((lang) => localStorage.setItem('telecart.language', lang), v.lang);
      await stubApi(page, screen.variant);
      await page.goto(`${baseUrl(screen.app)}${screen.path}`);
      await page.getByText(screen.ready).first().waitFor({ state: 'attached', timeout: 10_000 });
      await page.waitForLoadState('networkidle');
      if (screen.act) await screen.act(page);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(150);
      const name = `${screen.id}__${testInfo.project.name}-${v.theme}-${v.lang}`;
      results[name] = await layoutFindings(page);
      mkdirSync(OUT ?? '.', { recursive: true });
      await page.screenshot({
        path: path.join(OUT ?? '.', `${name}.jpg`),
        type: 'jpeg',
        quality: 70,
        fullPage: true,
      });
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    }
    writeFileSync(
      path.join(OUT ?? '.', `${screen.id}__${testInfo.project.name}.json`),
      JSON.stringify(results, null, 1),
    );
  });
}
