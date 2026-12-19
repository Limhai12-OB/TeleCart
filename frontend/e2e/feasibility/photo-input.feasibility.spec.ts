import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/**
 * OI-076 feasibility (PROMPT-011 Batch J) — TEST-ONLY. Proves what an ordinary browser engine does
 * with the harness page (desktop Chrome and Android-emulated Chrome). It does NOT prove behaviour in
 * Telegram's in-app web views; that needs the owner checklist in the feasibility report.
 */
test.skip(!process.env.TELECART_FEASIBILITY, 'Feasibility checks run only with TELECART_FEASIBILITY=1');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PAGE = `file://${path.resolve(HERE, 'photo-input-harness.html')}`;
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYPgPAAEDAQAIicLsAAAAAElFTkSuQmCC',
  'base64',
);
const results: Record<string, unknown> = {};

test.beforeEach(async ({ page }) => {
  // Never load Telegram's script from the network in tests; the page must work without it.
  await page.route('https://telegram.org/**', (r) => r.abort());
  await page.goto(PAGE);
});

test('single, multiple and camera inputs open a chooser with the expected options', async ({
  page,
}, testInfo) => {
  const out: Record<string, unknown> = {};
  for (const [id, multiple] of [
    ['single', false],
    ['multiple', true],
    ['camera', false],
  ] as const) {
    const chooser = page.waitForEvent('filechooser');
    await page.locator(`#${id}`).click();
    const fc = await chooser;
    out[id] = { opened: true, isMultiple: fc.isMultiple() };
    expect(fc.isMultiple()).toBe(multiple);
    await fc.setFiles({ name: `${id}.png`, mimeType: 'image/png', buffer: PNG });
  }
  out.captureAttribute = await page.locator('#camera').getAttribute('capture');
  await expect(page.getByTestId('log')).toContainText('camera: change with 1 file(s)');
  results[testInfo.project.name] = { ...(results[testInfo.project.name] as object), choosers: out };
});

test('several photos are received with names, types and sizes, and previews render', async ({ page }) => {
  await page.locator('#multiple').setInputFiles([
    { name: 'a.png', mimeType: 'image/png', buffer: PNG },
    { name: 'b.png', mimeType: 'image/png', buffer: PNG },
    { name: 'c.png', mimeType: 'image/png', buffer: PNG },
  ]);
  await expect(page.locator('#previews img')).toHaveCount(3);
  await expect(page.getByTestId('log')).toContainText('multiple: change with 3 file(s): a.png image/png');
});

test('a failed upload keeps the selection and can be retried', async ({ page }) => {
  await page.locator('#single').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: PNG });
  await page.getByLabel('Make the next upload fail (simulated)').check();
  await page.getByRole('button', { name: 'Upload', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Upload failed. Your photos are kept; try again.');
  await expect(page.locator('#previews img')).toHaveCount(1);
  await page.getByRole('button', { name: 'Retry upload' }).click();
  await expect(page.getByRole('status')).toHaveText('Uploaded 1 file(s).');
});

test('outside Telegram the page reports that no Telegram environment exists', async ({ page }, testInfo) => {
  await expect(page.locator('#env')).toContainText('"inTelegram": false');
  results[testInfo.project.name] = {
    ...(results[testInfo.project.name] as object),
    userAgent: await page.evaluate(() => navigator.userAgent),
  };
  const dir = path.resolve(HERE, '../../qa-reports/feasibility');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `results-${testInfo.project.name}.json`), JSON.stringify(results, null, 2));
});
