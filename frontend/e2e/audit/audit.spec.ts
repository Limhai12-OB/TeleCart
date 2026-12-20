import AxeBuilder from '@axe-core/playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { linkFromMail, signInitData, STRONG_PASSWORD, totp, uniqueName, URLS } from '../support';

/**
 * UX audit capture harness (PROMPT-011 Batch B/D/E) — TEST-ONLY, off unless TELECART_UX_AUDIT=1.
 * Runs against the isolated QA stack (scripts/dev.sh qa audit) with synthetic data only:
 *  1. performs the real seller journeys through the UI and counts interactions (scripted minimum);
 *  2. captures every implemented route at the reference viewports, themes and languages;
 *  3. records axe results (all impacts) per route.
 * Telegram-side taps cannot happen in a browser: they are simulated with signed synthetic webhook
 * updates (isolated stack, synthetic token) and counted separately. The only database change made
 * directly is the operator legal-gate setting inside the isolated telecart-qa container.
 */
test.skip(
  !process.env.TELECART_UX_AUDIT,
  'UX audit capture runs only with TELECART_UX_AUDIT=1 (scripts/dev.sh qa audit)',
);
test.describe.configure({ mode: 'serial' });
// Fail fast on a wrong assumption instead of waiting for the long test timeout.
test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

const OUT = path.resolve('qa-reports/audit');
const SECRET = process.env.TELECART_E2E_WEBHOOK_SECRET ?? '';
const PNG_GREEN = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYPgPAAEDAQAIicLsAAAAAElFTkSuQmCC',
  'base64',
);

type Journey = {
  id: string;
  name: string;
  taps: number;
  inputs: number;
  selects: number;
  uploads: number;
  telegram: number;
  screens: string[];
  notes: string[];
};
const journeys: Journey[] = [];
const state: Record<string, string> = {};
let adminSecret = '';

class Tracker {
  readonly j: Journey;
  constructor(
    private readonly page: Page,
    id: string,
    name: string,
  ) {
    this.j = { id, name, taps: 0, inputs: 0, selects: 0, uploads: 0, telegram: 0, screens: [], notes: [] };
    journeys.push(this.j);
  }
  private screen() {
    const u = new URL(this.page.url());
    const p = u.pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ':id');
    if (this.j.screens.at(-1) !== p) this.j.screens.push(p);
  }
  async goto(url: string) {
    await this.page.goto(url);
    this.screen();
  }
  async tap(l: Locator) {
    await l.click();
    this.j.taps++;
    await this.page.waitForLoadState('networkidle').catch(() => undefined);
    this.screen();
  }
  async fill(l: Locator, v: string) {
    await l.fill(v);
    this.j.inputs++;
  }
  async select(l: Locator, v: string | { label: string }) {
    await l.selectOption(v);
    this.j.selects++;
  }
  async upload(l: Locator, name: string) {
    await l.setInputFiles({ name, mimeType: 'image/png', buffer: PNG_GREEN });
    this.j.uploads++;
  }
  telegram(n: number, note: string) {
    this.j.telegram += n;
    this.j.notes.push(note);
  }
  dialog(name: string) {
    this.j.screens.push(`dialog: ${name}`);
  }
}

async function csrf(page: Page) {
  const r = await page.request.get(`${URLS.seller}/api/v1/seller/auth/session`);
  return String((await r.json()).csrfToken);
}

async function api(
  page: Page,
  method: string,
  p: string,
  data?: unknown,
  extra: Record<string, string> = {},
) {
  const r = await page.request.fetch(`${URLS.seller}/api/v1${p}`, {
    method,
    data: data as never,
    headers: {
      'X-CSRF-Token': await csrf(page),
      Origin: URLS.seller,
      'Content-Type': 'application/json',
      ...extra,
    },
  });
  if (r.status() >= 300) throw new Error(`${method} ${p} → ${r.status()} ${(await r.text()).slice(0, 200)}`);
  return r.status() === 204 ? {} : ((await r.json()) as Record<string, unknown>);
}

let updateId = Math.floor(Date.now() / 1000);
async function telegramUpdate(page: Page, message: Record<string, unknown>) {
  const r = await page.request.post(`${URLS.seller}/api/v1/integrations/telegram/webhook`, {
    headers: { 'X-Telegram-Bot-Api-Secret-Token': SECRET, 'Content-Type': 'application/json' },
    data: {
      update_id: ++updateId,
      message: { message_id: updateId, date: Math.floor(Date.now() / 1000), ...message },
    },
  });
  expect(r.status()).toBeLessThan(300);
}

function legalGate(open: boolean) {
  // Isolated QA database only (guarded by the container name); operator mechanism of RD-K04.
  const name = execFileSync('docker', [
    'ps',
    '--filter',
    'name=^telecart-qa-postgres-1$',
    '--format',
    '{{.Names}}',
  ])
    .toString()
    .trim();
  if (name !== 'telecart-qa-postgres-1')
    throw new Error('isolated QA database not found; refusing to change anything');
  execFileSync('docker', [
    'exec',
    name,
    'psql',
    '-U',
    'postgres',
    '-d',
    'telecart',
    '-qc',
    `UPDATE telecart.platform_setting SET value = '{"value": ${open}}' WHERE key = 'legal.disclosures_approved'`,
  ]);
}

async function enrolAdmin(page: Page) {
  const password = process.env.TELECART_E2E_ADMIN_PASSWORD ?? '';
  await page.goto(URLS.admin);
  await page.getByLabel('Username').fill('e2e.admin.desktop');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Continue' }).click();
  const setup = page.getByRole('heading', { name: 'Set up two-step verification' });
  // Wait for whichever MFA screen appears before branching (checking too early picks the wrong path).
  await expect(
    page.getByRole('heading', { name: /^(Set up two-step verification|Two-step verification)$/ }),
  ).toBeVisible();
  if (await setup.isVisible()) {
    await shot(page, 'admin', 'admin-mfa-enrolment', 'light', 'en');
    adminSecret = ((await page.getByLabel('Setup key').textContent()) ?? '').trim();
    await page.getByLabel('6-digit code from your authenticator app').fill(totp(adminSecret));
    await page.getByRole('button', { name: 'Confirm and continue' }).click();
    await shot(page, 'admin', 'admin-recovery-codes', 'light', 'en');
    await page.getByLabel('I have stored these recovery codes safely').check();
    await page.getByRole('button', { name: 'Continue' }).click();
  } else {
    await page.getByLabel('Authenticator code or recovery code').fill(totp(adminSecret));
    await page.getByRole('button', { name: 'Verify' }).click();
  }
  await expect(page.getByRole('heading', { name: /^Welcome/ })).toBeVisible();
}

/** The store workspace is titled by its section; the store name is shown above the title (IA V2). */
async function expectStorePage(page: Page, section: string, storeName: string) {
  const title = page.getByRole('heading', { level: 1, name: section, exact: true });
  await expect(title).toBeVisible();
  await expect(page.locator('header').filter({ has: title })).toContainText(storeName);
}

async function shot(page: Page, app: string, name: string, theme: string, lang: string) {
  const dir = path.join(
    OUT,
    'screens',
    app,
    `${page.viewportSize()?.width}x${page.viewportSize()?.height}-${theme}-${lang}`,
  );
  mkdirSync(dir, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: path.join(dir, `${name}.png`),
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
  });
}

const VIEWPORTS: [number, number][] = [
  [320, 568],
  [360, 800],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
];
const VARIANTS: [number, number, 'light' | 'dark', 'en' | 'km'][] = [
  ...VIEWPORTS.map(([w, h]) => [w, h, 'light', 'en'] as [number, number, 'light', 'en']),
  [390, 844, 'dark', 'en'],
  [390, 844, 'light', 'km'],
  [390, 844, 'dark', 'km'],
  [1440, 900, 'dark', 'en'],
  [1440, 900, 'light', 'km'],
  [1440, 900, 'dark', 'km'],
];
const axeResults: Record<string, unknown>[] = [];

async function capture(
  browser: Browser,
  app: 'seller' | 'seller-auth' | 'admin' | 'customer',
  routes: { name: string; path: string; ready?: RegExp | string; act?: (p: Page) => Promise<void> }[],
  setup: (ctx: BrowserContext, lang: string) => Promise<void>,
  contextPerRoute = false,
) {
  const base =
    app === 'seller' || app === 'seller-auth' ? URLS.seller : app === 'admin' ? URLS.admin : URLS.customer;
  for (const [w, h, theme, lang] of VARIANTS) {
    let ctx = await browser.newContext({
      viewport: { width: w, height: h },
      colorScheme: theme,
      reducedMotion: 'reduce',
    });
    await setup(ctx, lang);
    let page = await ctx.newPage();
    for (const r of routes) {
      if (contextPerRoute && r !== routes[0]) {
        await ctx.close();
        ctx = await browser.newContext({
          viewport: { width: w, height: h },
          colorScheme: theme,
          reducedMotion: 'reduce',
        });
        await setup(ctx, lang);
        page = await ctx.newPage();
      }
      await page.goto(`${base}${r.path}`);
      if (r.ready)
        await page
          .getByText(r.ready)
          .first()
          .waitFor({ timeout: 15_000 })
          .catch(() => undefined);
      await page.waitForLoadState('networkidle').catch(() => undefined);
      if (r.act)
        await r.act(page).catch((e: Error) => axeResults.push({ app, route: r.name, actError: e.message }));
      await shot(page, app, r.name, theme, lang);
      if ((w === 390 || w === 1440) && lang === 'en') {
        const res = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
          .analyze();
        axeResults.push({
          app,
          route: r.name,
          viewport: `${w}x${h}`,
          theme,
          violations: res.violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            nodes: v.nodes.length,
            help: v.help,
          })),
        });
      }
    }
    await ctx.close();
  }
}

test('journeys: seller registration, verification, store set-up, catalog and stock (scripted, counted)', async ({
  page,
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'audit runs once');
  test.setTimeout(600_000);
  await page.context().addInitScript(() => localStorage.setItem('telecart.language', 'en'));
  await page.setViewportSize({ width: 390, height: 844 });

  // J01 — registration and recovery email
  const username = uniqueName('audit');
  state.username = username;
  let t = new Tracker(page, 'J01', 'Seller registration (web) including recovery email confirmation');
  await t.goto(`${URLS.seller}/register`);
  await t.fill(page.getByLabel('Username'), username);
  await t.fill(page.getByLabel('Password', { exact: true }), STRONG_PASSWORD);
  await t.fill(page.getByLabel('Recovery email'), `${username}@example.test`);
  await t.tap(page.getByLabel(/I accept the TeleCart seller terms/));
  await t.tap(page.getByRole('button', { name: 'Create account' }));
  await expect(page.getByRole('heading', { name: 'Account security' })).toBeVisible();
  const link = await linkFromMail(page.request, `${username}@example.test`, 'confirm your recovery email');
  await t.goto(link.toString());
  await t.tap(page.getByRole('button', { name: 'Confirm email' }));
  await expect(page.getByRole('status')).toBeVisible();
  t.j.notes.push('Opening the confirmation email counted as one screen (email client not counted).');

  // J02 — verification: Telegram link, phone by contact sharing, submission
  t = new Tracker(
    page,
    'J02',
    'Seller verification (Telegram account, phone by contact sharing, submission)',
  );
  await t.goto(`${URLS.seller}/verification`);
  const tgUser = 800_000_000 + Math.floor(Math.random() * 90_000_000);
  const tgLink = await api(page, 'POST', '/seller/verification/telegram-links');
  t.j.taps++; // "Verify with Telegram"
  await telegramUpdate(page, {
    from: { id: tgUser, is_bot: false, first_name: 'Audit' },
    chat: { id: tgUser, type: 'private' },
    text: `/start ${String(tgLink.url).split('start=')[1]}`,
  });
  t.telegram(1, 'Telegram: Start in the bot (simulated)');
  await page.reload();
  const phone = `+8551${Math.floor(1_000_000 + Math.random() * 8_999_999)}`;
  await t.fill(page.getByLabel(/^Phone number/), phone.replace('+855', '0'));
  const challenge = await api(page, 'POST', '/seller/verification/phone-challenges', { phoneE164: phone });
  t.j.taps++; // "Send code" (opens Telegram)
  await telegramUpdate(page, {
    from: { id: tgUser, is_bot: false, first_name: 'Audit' },
    chat: { id: tgUser, type: 'private' },
    text: `/start ${String(challenge.telegramLink).split('start=')[1]}`,
  });
  await telegramUpdate(page, {
    from: { id: tgUser, is_bot: false, first_name: 'Audit' },
    chat: { id: tgUser, type: 'private' },
    contact: { phone_number: phone.replace('+', ''), user_id: tgUser, first_name: 'Audit' },
  });
  t.telegram(2, 'Telegram: Start, then Share contact (simulated)');
  await page.reload();
  await t.tap(page.getByRole('button', { name: 'Submit for review' }));
  await expect(page.getByText('Waiting for review').first()).toBeVisible();
  await shot(page, 'seller', 'verification-pending', 'light', 'en');

  // Administrator approval (not a seller journey; enables real publication later)
  const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await adminCtx.addInitScript(() => localStorage.setItem('telecart.language', 'en'));
  const admin = await adminCtx.newPage();
  await enrolAdmin(admin);
  await admin.goto(`${URLS.admin}/verification`);
  await admin.getByRole('button', { name: 'Open' }).first().click();
  await shot(admin, 'admin', 'verification-detail', 'light', 'en');
  await admin.getByRole('button', { name: 'Approve' }).click();
  await expect(admin.getByRole('definition').filter({ hasText: 'Approved' }).first()).toBeVisible();
  await adminCtx.close();

  // J03 — create a store
  t = new Tracker(page, 'J03', 'Create a store');
  await t.goto(`${URLS.seller}/stores`);
  await t.fill(page.getByLabel('Store name'), 'Sokha Audit Crafts');
  await t.fill(page.getByLabel('Link name'), `${username}-a`.slice(0, 32).replace(/-+$/, ''));
  await t.select(page.getByLabel('Currency'), 'USD');
  await t.tap(page.getByRole('button', { name: 'Create store' }));
  await expectStorePage(page, 'Store settings', 'Sokha Audit Crafts');
  state.store = new URL(page.url()).pathname.split('/')[2] ?? '';
  const S = `${URLS.seller}/stores/${state.store}`;

  // J04 — store setup for publication (profile, logo, payment, pickup, policy, business profile, disclosures)
  t = new Tracker(page, 'J04', 'Prepare the store for publication');
  await t.fill(page.getByLabel('Telegram contact username'), 'sokha_audit_shop');
  await t.tap(page.getByRole('button', { name: 'Save profile' }));
  await t.upload(page.getByLabel(/^Logo/), 'logo.png');
  await t.tap(page.getByRole('link', { name: 'Payments' }));
  const cash = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Cash on pickup' }) });
  await t.tap(cash.getByLabel('Offer this payment method'));
  await t.tap(cash.getByRole('button', { name: 'Save' }));
  await t.tap(page.getByRole('link', { name: 'Delivery and pickup' }));
  await t.tap(page.getByLabel('Offer pickup'));
  await t.fill(page.getByLabel(/^Pickup location/), 'Old Market stall 12, Siem Reap (synthetic)');
  await t.tap(page.getByRole('button', { name: 'Save delivery settings' }));
  await t.tap(page.getByRole('link', { name: 'Returns and refunds' }));
  await t.fill(page.getByLabel('Return conditions (English)'), 'Unused items within 7 days.');
  await t.fill(page.getByLabel('Delivery fee refunds (English)'), 'Delivery fees are not refunded.');
  await t.tap(page.getByRole('button', { name: 'Publish new version' }));
  await t.goto(`${URLS.seller}/verification`);
  await t.fill(page.getByLabel(/^Full legal name/), 'Synthetic Audit Seller');
  await t.tap(page.getByRole('button', { name: 'Save business profile' }));
  await t.goto(`${S}/disclosures`);
  await t.fill(page.getByLabel(/^Seller name shown to customers/), 'Sokha Audit Crafts');
  await t.fill(
    page.getByLabel('Privacy notice (English)'),
    'We use your phone number only to deliver your order.',
  );
  await t.fill(page.getByLabel('Store terms (English)'), 'Orders are confirmed by the seller.');
  await t.tap(page.getByRole('button', { name: 'Save business details' }));
  await t.tap(page.getByRole('link', { name: 'Go live' }));
  await shot(page, 'seller', 'publication-before-product', 'light', 'en');

  // J05 — first simple product with photo, stock and activation
  t = new Tracker(page, 'J05', 'Add a simple product (photo, name, price, stock, show in store)');
  await t.tap(page.getByRole('link', { name: 'Products', exact: true }).last());
  await t.tap(page.getByRole('link', { name: 'Add product' }));
  await t.fill(page.getByLabel('Product name (English)'), 'Handwoven Krama Scarf');
  await t.fill(page.getByLabel(/^Price \(USD\)/), '12.50');
  await t.tap(page.getByRole('button', { name: 'Save as draft' }));
  await expect(page.getByRole('heading', { name: 'Product details' })).toBeVisible();
  state.simple = new URL(page.url()).pathname.split('/').pop() ?? '';
  await t.upload(page.getByLabel('Product photo'), 'krama.png');
  await expect(page.getByText('Photo uploaded.')).toBeVisible();
  await t.tap(page.getByRole('button', { name: 'Show in store' }));
  await t.tap(page.getByRole('link', { name: 'Stock', exact: true }));
  await t.tap(
    page
      .getByRole('row')
      .filter({ hasText: 'Handwoven Krama Scarf' })
      .getByRole('button', { name: /^Adjust/ }),
  );
  t.dialog('adjust stock');
  await t.fill(page.getByRole('dialog').getByLabel(/^Quantity/), '20');
  await t.tap(page.getByRole('dialog').getByRole('button', { name: 'Save adjustment' }));
  await expect(page.getByText('Stock updated.')).toBeVisible();

  // J06 — variable product (T-shirt with sizes and colours)
  t = new Tracker(page, 'J06', 'Add a product with variants (sizes and colours) and stock');
  await t.goto(`${S}/products/new`);
  await t.tap(page.getByRole('radio', { name: 'Yes, it has options' }));
  await t.fill(page.getByLabel('Product name (English)'), 'Cotton T-shirt');
  await t.fill(page.getByLabel(/^Price \(USD\)/), '9.00');
  await t.tap(page.getByRole('button', { name: 'Save as draft' }));
  await expect(page.getByRole('heading', { name: 'Option types' })).toBeVisible();
  state.variable = new URL(page.url()).pathname.split('/').pop() ?? '';
  await t.select(page.getByLabel('Start from a template'), { label: 'Size' });
  await t.fill(page.getByLabel('Choices, separated by commas').first(), 'S, M, L');
  await t.tap(page.getByRole('button', { name: 'Add option type' }));
  await t.fill(page.getByLabel('Option type', { exact: true }).nth(1), 'Colour');
  await t.fill(page.getByLabel('Choices, separated by commas').nth(1), 'Black, White');
  await t.tap(page.getByRole('button', { name: 'Save option types' }));
  await t.tap(page.getByRole('button', { name: 'Create options' }));
  t.dialog('generate variants');
  await t.tap(page.getByRole('dialog').getByRole('button', { name: /^Create \d+ options?$/ }));
  await expect(page.getByText(/options? created/)).toBeVisible();
  await t.upload(page.getByLabel('Product photo'), 'tee.png');
  await t.tap(page.getByRole('button', { name: 'Show in store' }));
  await t.tap(page.getByRole('link', { name: 'Stock', exact: true }));
  for (const sku of ['Cotton T-shirt — S / Black', 'Cotton T-shirt — M / Black']) {
    await t.tap(
      page
        .getByRole('row')
        .filter({ hasText: sku })
        .getByRole('button', { name: /^Adjust/ }),
    );
    await t.fill(page.getByRole('dialog').getByLabel(/^Quantity/), sku.includes('M /') ? '3' : '15');
    await t.tap(page.getByRole('dialog').getByRole('button', { name: 'Save adjustment' }));
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  t.j.notes.push('Stock entered for 2 of 6 variants; each further variant adds 3 interactions.');

  // J07 — update price; J08 — update stock; J09 — category
  t = new Tracker(page, 'J07', 'Update a product price');
  await t.goto(`${S}/products`);
  await t.tap(page.getByRole('link', { name: 'Handwoven Krama Scarf', exact: true }));
  await t.fill(page.getByLabel(/^Price \(USD\)/), '13.00');
  await t.tap(page.getByRole('button', { name: 'Save changes' }));
  await expect(page.getByText('Product saved.')).toBeVisible();

  t = new Tracker(page, 'J08', 'Update stock (new stock arrived)');
  await t.goto(`${S}/products`);
  await t.tap(page.getByRole('link', { name: 'Stock', exact: true }));
  await t.tap(
    page
      .getByRole('row')
      .filter({ hasText: 'Handwoven Krama Scarf' })
      .getByRole('button', { name: /^Adjust/ }),
  );
  await t.select(page.getByRole('dialog').getByLabel('Type of change'), 'RESTOCK');
  await t.fill(page.getByRole('dialog').getByLabel(/^Quantity/), '5');
  await t.fill(page.getByRole('dialog').getByLabel(/^Reason/), 'Delivery from weaver');
  await t.tap(page.getByRole('dialog').getByRole('button', { name: 'Save adjustment' }));
  await expect(page.getByText('Stock updated.')).toBeVisible();

  t = new Tracker(page, 'J09', 'Create a category and assign a product to it');
  await t.tap(page.getByRole('link', { name: 'Products', exact: true }).last());
  await t.tap(page.getByRole('link', { name: 'Categories' }));
  await t.fill(page.getByLabel('Category name (English)'), 'Scarves');
  await t.tap(page.getByRole('button', { name: 'Add category' }));
  await t.tap(page.getByRole('link', { name: 'Products', exact: true }).last());
  await t.tap(page.getByRole('link', { name: 'Handwoven Krama Scarf', exact: true }));
  await t.tap(page.getByRole('button', { name: /^More details/ }));
  await t.select(page.getByLabel(/^Category/), { label: 'Scarves' });
  await t.tap(page.getByRole('button', { name: 'Save changes' }));

  // J10 — hide; J11 — archive (on a third product)
  t = new Tracker(page, 'J10', 'Hide a product from the store and show it again');
  await t.tap(page.getByRole('button', { name: 'Hide from store' }));
  await t.tap(page.getByRole('button', { name: 'Show again' }));
  const spare = await api(
    page,
    'POST',
    `/seller/stores/${state.store}/products`,
    { type: 'SIMPLE', name: { en: 'Old Basket' }, basePrice: { amount: '4.00', currency: 'USD' } },
    { 'Idempotency-Key': crypto.randomUUID() },
  );
  t = new Tracker(page, 'J11', 'Archive a product permanently');
  await t.goto(`${S}/products/${String(spare.productId)}`);
  await t.tap(page.getByRole('button', { name: 'Archive permanently', exact: true }));
  t.dialog('archive confirmation');
  await shot(page, 'seller', 'archive-dialog', 'light', 'en');
  await t.tap(page.getByRole('dialog').getByRole('button', { name: 'Yes, archive permanently' }));

  // J12 — publish (legal gate opened in the isolated database to reach the real publish path)
  legalGate(true);
  t = new Tracker(page, 'J12', 'Publish the store (all requirements met)');
  await t.goto(`${S}/publication`);
  await t.tap(page.getByRole('button', { name: 'Publish store' }));
  await expect(page.getByText('Published').first()).toBeVisible();
  legalGate(false);

  // J13 — share the store link
  t = new Tracker(page, 'J13', 'Share the store link (copy)');
  await t.goto(`${URLS.seller}/`);
  // "My stores" is in the drawer on phones.
  await t.tap(page.getByRole('button', { name: 'Menu' }));
  await t.tap(
    page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Stores' }),
  );
  await t.tap(page.getByRole('link', { name: 'Sokha Audit Crafts', exact: true }).first());
  await t.tap(page.getByRole('button', { name: /Copy link/ }).first());
  t.j.notes.push('Copies the t.me link from the store profile; no share-to-chat or QR action exists.');

  // J14 — second store and switching
  const second = await api(
    page,
    'POST',
    '/seller/stores',
    {
      name: 'Riel Audit Market',
      slug: `${username}-b`.slice(0, 32).replace(/-+$/, ''),
      primaryCurrency: 'KHR',
    },
    { 'Idempotency-Key': crypto.randomUUID() },
  );
  state.store2 = String(second.storeId);
  t = new Tracker(page, 'J14', 'Switch to another store and open its products');
  await t.goto(`${S}/products`);
  await t.select(page.getByRole('combobox', { name: 'Active store' }), state.store2);
  await expectStorePage(page, 'Products', 'Riel Audit Market');
  state.slug = String((await api(page, 'GET', `/seller/stores/${state.store}`)).slug);
  await page.context().storageState({ path: path.join(OUT, 'seller-state.json') });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(path.join(OUT, 'journeys.json'), JSON.stringify(journeys, null, 2));
  writeFileSync(path.join(OUT, 'state.json'), JSON.stringify(state, null, 2));
});

test('capture: seller routes', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'audit runs once');
  test.setTimeout(1_800_000);
  const S = `/stores/${state.store}`;
  await capture(
    browser,
    'seller',
    [
      { name: '01-overview', path: '/', ready: /Welcome/ },
      { name: '02-verification', path: '/verification', ready: /Seller verification|ការផ្ទៀងផ្ទាត់/ },
      { name: '03-security', path: '/settings/security', ready: /Account security|សុវត្ថិភាព/ },
      { name: '04-stores', path: '/stores' },
      { name: '05-store-profile', path: S },
      { name: '06-store-payments', path: `${S}/payments` },
      { name: '07-store-delivery', path: `${S}/delivery` },
      { name: '08-store-policies', path: `${S}/policies` },
      { name: '09-products', path: `${S}/products`, ready: /Krama|ក្រមា/ },
      { name: '10-product-new', path: `${S}/products/new` },
      { name: '11-product-variable', path: `${S}/products/${state.variable}`, ready: /Cotton/ },
      { name: '12-product-simple', path: `${S}/products/${state.simple}`, ready: /Krama/ },
      { name: '13-categories', path: `${S}/categories` },
      { name: '14-inventory', path: `${S}/inventory`, ready: /Krama/ },
      {
        name: '15-inventory-adjust-dialog',
        path: `${S}/inventory`,
        ready: /Krama/,
        act: async (p) => {
          await p
            .getByRole('button', { name: /^(Adjust|កែតម្រូវ)/ })
            .first()
            .click();
          await p.getByRole('dialog').waitFor();
        },
      },
      { name: '16-inventory-history', path: `${S}/inventory/history` },
      { name: '17-disclosures', path: `${S}/disclosures` },
      { name: '18-publication', path: `${S}/publication` },
      { name: '19-not-found', path: '/orders' },
      { name: '20-store-empty-products', path: `/stores/${state.store2}/products` },
    ],
    async (ctx, lang) => {
      const st = JSON.parse(
        await import('node:fs').then((fs) => fs.readFileSync(path.join(OUT, 'seller-state.json'), 'utf8')),
      );
      await ctx.addCookies(st.cookies);
      await ctx.addInitScript((l) => localStorage.setItem('telecart.language', l), lang);
    },
  );
});

test('capture: signed-out seller, administrator and customer routes', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'audit runs once');
  test.setTimeout(1_800_000);
  await capture(
    browser,
    'seller-auth',
    [
      { name: '01-sign-in', path: '/' },
      { name: '02-register', path: '/register' },
      { name: '03-forgot-password', path: '/forgot-password' },
      { name: '04-reset-password', path: '/reset-password#token=synthetic' },
    ],
    async (ctx, lang) => {
      await ctx.addInitScript((l) => localStorage.setItem('telecart.language', l), lang);
    },
  );
  // Administrator: sign in once with MFA, reuse the session for every variant.
  const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await adminCtx.addInitScript(() => localStorage.setItem('telecart.language', 'en'));
  const admin = await adminCtx.newPage();
  await enrolAdmin(admin);
  const adminState = await adminCtx.storageState();
  await adminCtx.close();
  await capture(
    browser,
    'admin',
    [
      { name: '01-overview', path: '/', ready: /Welcome|សូមស្វាគមន៍/ },
      { name: '02-verification-queue', path: '/verification' },
      { name: '03-sellers', path: '/sellers' },
      { name: '04-stores', path: '/stores' },
      { name: '05-payment-reviews', path: '/payment-reviews' },
      { name: '06-security', path: '/security' },
    ],
    async (ctx, lang) => {
      await ctx.addCookies(adminState.cookies);
      await ctx.addInitScript((l) => localStorage.setItem('telecart.language', l), lang);
    },
  );
  // Customer Mini App: signed synthetic Telegram data (validated by the backend as in production).
  await capture(
    browser,
    'customer',
    [
      { name: '01-home-signed-in', path: '/' },
      { name: '02-store-published', path: `/s/${state.slug}` },
      { name: '03-store-unknown', path: '/s/no-such-audit-store' },
    ],
    async (ctx, lang) => {
      // A fresh signed payload per context: the backend refuses replays.
      const initData = signInitData(700_000_000 + Math.floor(Math.random() * 90_000_000), 'Dara');
      await ctx.addInitScript(
        ([data, l]) => {
          localStorage.setItem('telecart.language', l);
          (window as unknown as { Telegram: unknown }).Telegram = {
            WebApp: {
              initData: data,
              platform: 'android',
              version: '10.1',
              colorScheme: 'light',
              initDataUnsafe: {},
              ready() {},
              expand() {},
            },
          };
        },
        [initData, lang] as [string, string],
      );
    },
    true,
  );
  writeFileSync(path.join(OUT, 'axe.json'), JSON.stringify(axeResults, null, 2));
});
