import { expect, test, type Json } from './fixtures';
import { URLS } from '../support';

/**
 * Customer-side restrictions for IM3 data (PROMPT-009.1 Batch C/D): an unpublished store, its
 * products and its product images are not reachable by customers; the answers match an unknown
 * store, so nothing reveals that the store exists.
 */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYPgPAAEDAQAIicLsAAAAAElFTkSuQmCC',
  'base64',
);

test.describe('@customer unpublished stores stay private', () => {
  test('store page, public API and product images of a draft store are not available', async ({
    page,
    browser,
    seller,
  }) => {
    const store = await seller.store('USD', 'QA Private Shop');
    const storeId = String(store.storeId);
    const product = await seller.simple(storeId, 'Private item', '5.00');
    await seller.transition(storeId, String(product.productId), 'ACTIVATE');
    const upload = await page.request.post(
      `${URLS.seller}/api/v1/seller/stores/${storeId}/products/${String(product.productId)}/images`,
      {
        multipart: { file: { name: 'item.png', mimeType: 'image/png', buffer: PNG } },
        headers: { 'X-CSRF-Token': await csrf(page), Origin: URLS.seller },
      },
    );
    expect(upload.status()).toBe(201);
    const mediaUrl = String(((await upload.json()) as Json).url);
    const mediaId = mediaUrl.split('/').pop();

    const customer = await browser.newContext();
    const anon = await customer.newPage();
    const known = await anon.request.get(`${URLS.customer}/api/v1/public/stores/${String(store.slug)}`);
    const unknown = await anon.request.get(`${URLS.customer}/api/v1/public/stores/qa-no-such-store`);
    expect(known.status()).toBe(404);
    expect(unknown.status()).toBe(404);
    expect(((await known.json()) as Json).detail).toBe(((await unknown.json()) as Json).detail);
    expect((await anon.request.get(`${URLS.customer}/api/v1/public/media/${mediaId}`)).status()).toBe(404);
    await anon.goto(`${URLS.customer}/s/${String(store.slug)}`);
    await expect(anon.getByText('This store link is not open, or the store has closed.')).toBeVisible();
    await expect(anon.getByText('Private item')).toHaveCount(0);
    await customer.close();
  });
});

async function csrf(page: import('@playwright/test').Page) {
  const state = (await (await page.request.get(`${URLS.seller}/api/v1/seller/auth/session`)).json()) as Json;
  return String(state.csrfToken);
}
