import AxeBuilder from '@axe-core/playwright';
import type { APIResponse, Page } from '@playwright/test';
import { expect, test as base } from '../diagnostics';
import { STRONG_PASSWORD, uniqueName, URLS } from '../support';

/**
 * Acceptance test foundation (PROMPT-009.1 Batch B). Synthetic data is created through the REAL
 * API with the browser context's own cookies (so the page is signed in as the same seller), which
 * is much faster than driving every setup step through the UI while still exercising the backend,
 * CSRF and tenant checks. Every account, store and product is new per test (independent tests).
 */
export const TERMS_VERSION = 'provisional-2026-12';

export type Json = Record<string, unknown>;

export class SellerApi {
  private csrf = '';
  readonly username: string;

  constructor(
    private readonly page: Page,
    username?: string,
  ) {
    this.username = username ?? uniqueName('qa');
  }

  private url(path: string) {
    return `${URLS.seller}/api/v1${path}`;
  }

  private async json(response: APIResponse, expected: number[]) {
    const text = await response.text();
    if (!expected.includes(response.status())) {
      throw new Error(`${response.url()} → ${response.status()}: ${text.slice(0, 300)}`);
    }
    return text ? (JSON.parse(text) as Json) : {};
  }

  async call(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
    expected = [200, 201, 204],
  ) {
    const response = await this.page.request.fetch(this.url(path), {
      method,
      data: body as never,
      headers: {
        'X-CSRF-Token': this.csrf,
        Origin: URLS.seller,
        'Content-Type': 'application/json',
        ...headers,
      },
    });
    const result = await this.json(response, expected);
    if (typeof result.csrfToken === 'string') this.csrf = result.csrfToken;
    return result;
  }

  /** Registers a new synthetic seller and leaves the browser context signed in. */
  async register() {
    const state = await this.json(await this.page.request.get(this.url('/seller/auth/session')), [200]);
    this.csrf = String(state.csrfToken ?? '');
    await this.call('POST', '/seller/registrations', {
      username: this.username,
      password: STRONG_PASSWORD,
      recoveryEmail: `${this.username}@example.test`,
      acceptedTermsVersion: TERMS_VERSION,
    });
    return this;
  }

  idem() {
    return { 'Idempotency-Key': crypto.randomUUID() };
  }

  async store(currency: 'USD' | 'KHR' = 'USD', name = 'QA Synthetic Shop') {
    const slug = `${this.username}-${Math.random().toString(36).slice(2, 6)}`.slice(0, 32).replace(/-+$/, '');
    return this.call('POST', '/seller/stores', { name, slug, primaryCurrency: currency }, this.idem());
  }

  async category(storeId: string, en: string, parentId?: string) {
    return this.call('POST', `/seller/stores/${storeId}/categories`, {
      name: { en },
      ...(parentId ? { parentId } : {}),
    });
  }

  async product(storeId: string, body: Json) {
    return this.call('POST', `/seller/stores/${storeId}/products`, body, this.idem());
  }

  async simple(storeId: string, en: string, amount: string, currency = 'USD') {
    return this.product(storeId, { type: 'SIMPLE', name: { en }, basePrice: { amount, currency } });
  }

  async variable(
    storeId: string,
    en: string,
    amount: string,
    attributes: Record<string, string[]>,
    currency = 'USD',
  ) {
    return this.product(storeId, {
      type: 'VARIABLE',
      name: { en },
      basePrice: { amount, currency },
      attributes: Object.entries(attributes).map(([name, values]) => ({
        name: { en: name },
        values: values.map((v) => ({ en: v })),
      })),
    });
  }

  async variant(storeId: string, productId: string, values: string[], skuCode?: string, price?: string) {
    return this.call(
      'POST',
      `/seller/stores/${storeId}/products/${productId}/variants`,
      {
        attributeValues: values.map((v) => ({ en: v })),
        ...(skuCode ? { skuCode } : {}),
        ...(price ? { price: { amount: price, currency: 'USD' } } : {}),
      },
      this.idem(),
    ); // Idempotency-Key required since PROMPT-014A (D-16, RD-M06)
  }

  async transition(storeId: string, productId: string, action: 'ACTIVATE' | 'HIDE' | 'UNHIDE' | 'ARCHIVE') {
    return this.call('POST', `/seller/stores/${storeId}/products/${productId}/status-transitions`, {
      action,
    });
  }

  async adjust(storeId: string, skuId: string, type: string, quantityDelta: string, reasonNote?: string) {
    return this.call(
      'POST',
      `/seller/stores/${storeId}/inventory/adjustments`,
      { skuId, type, quantityDelta, ...(reasonNote ? { reasonNote } : {}) },
      this.idem(),
    );
  }
}

/** Seller dashboard page object: navigation and the catalog and inventory screens. */
export class SellerApp {
  constructor(readonly page: Page) {}

  async open(path: string) {
    await this.page.goto(`${URLS.seller}${path}`);
  }

  /** Opens the main navigation on phones (it is behind the Menu button) and follows a link. */
  async navigate(name: string) {
    // Wait for the shell first: checking the Menu button before it renders would skip opening it.
    // The navigation is hidden on phones until the menu opens, so wait for it by id (attached).
    await this.page.locator('#dash-nav').waitFor({ state: 'attached' });
    const nav = this.page.getByRole('navigation', { name: 'Main navigation' });
    const menu = this.page.getByRole('button', { name: 'Menu' });
    if (await menu.isVisible()) await menu.click();
    await nav.getByRole('link', { name }).click();
  }

  /** The store workspace is titled by its section; the store name is shown above the title (IA V2). */
  async expectStorePage(section: string, storeName: string) {
    const title = this.page.getByRole('heading', { level: 1, name: section, exact: true });
    await expect(title).toBeVisible();
    await expect(this.page.locator('header').filter({ has: title })).toContainText(storeName);
  }

  inventoryRow(skuCode: string) {
    return this.page.getByRole('row').filter({ hasText: skuCode });
  }

  async adjust(skuCode: string, type: string, quantity: string, reason?: string) {
    await this.inventoryRow(skuCode)
      .getByRole('button', { name: /^Adjust/ })
      .click();
    const dialog = this.page.getByRole('dialog');
    await dialog.getByLabel('Type of change').selectOption(type);
    await dialog.getByLabel(/^Quantity/).fill(quantity);
    if (reason) await dialog.getByLabel(/^Reason/).fill(reason);
    return dialog;
  }

  async axeClean() {
    const results = await new AxeBuilder({ page: this.page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(blocking.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
  }
}

/** Fixtures: a signed-in synthetic seller (API + page object). */
export const test = base.extend<{ seller: SellerApi; app: SellerApp }>({
  seller: async ({ page }, provide) => {
    await page.context().addInitScript(() => localStorage.setItem('telecart.language', 'en'));
    await provide(await new SellerApi(page).register());
  },
  app: async ({ page }, provide) => {
    await provide(new SellerApp(page));
  },
});

export { expect };
