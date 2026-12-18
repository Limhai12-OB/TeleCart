import { expect, test } from './fixtures';
import { URLS } from '../support';

/**
 * Administrator boundary acceptance (PROMPT-009.1 Batch C). Enrolment, MFA and review flows are in
 * identity.spec.ts; these checks prove that seller sessions and anonymous callers never reach
 * administrator operations, including the IM3 moderation endpoint.
 */
test.describe('@admin administrator boundaries', () => {
  test('a seller session cannot use administrator operations or moderate products', async ({
    page,
    seller,
  }) => {
    const store = await seller.store('USD');
    const product = await seller.simple(String(store.storeId), 'Boundary item', '1.00');
    const adminApi = (path: string) => `${URLS.admin}/api/v1/admin${path}`;
    for (const path of [
      '/verification-submissions',
      '/sellers',
      '/stores',
      '/payment-configuration-reviews',
    ]) {
      const r = await page.request.get(adminApi(path));
      expect([401, 403], path).toContain(r.status());
    }
    const moderation = await page.request.post(
      adminApi(`/stores/${String(store.storeId)}/products/${String(product.productId)}/moderation`),
      {
        data: { action: 'HIDE', reason: 'not an administrator' },
        headers: { Origin: URLS.admin, 'Idempotency-Key': crypto.randomUUID() },
      },
    );
    expect([401, 403]).toContain(moderation.status());
    const after = await seller.call(
      'GET',
      `/seller/stores/${String(store.storeId)}/products/${String(product.productId)}`,
    );
    expect(after.moderationHidden).toBe(false);
  });

  test('the administrator app asks anonymous visitors to sign in', async ({ page }) => {
    await page.goto(`${URLS.admin}/sellers`);
    await expect(page.getByLabel('Username')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
    await expect(page.getByText('Sellers', { exact: true })).toHaveCount(0);
  });
});
