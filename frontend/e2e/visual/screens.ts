import type { Page } from '@playwright/test';
import { URLS } from '../support';
import { balances, IDS, type Variant } from './fixtures';

/** Every implemented screen (from the three routers), with the fixture state it needs. */
export type Screen = {
  id: string;
  app: 'customer' | 'seller' | 'admin' | 'sellerApp';
  path: string;
  variant: Variant;
  /** Visible text that proves the screen finished loading. */
  ready: string | RegExp;
  /** Optional interaction after loading (opens a detail panel). */
  act?: (page: Page) => Promise<void>;
};

const refuse = (status: number, code: string) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'urn:x', title: code, status, code, correlationId: 'fixture' }),
});

/**
 * Two typed stock numbers; saving the first one is refused because its stock changed elsewhere, and
 * the second row is no longer in the list. Leaves the dialog with the new number open.
 */
const stockMoved = async (page: Page) => {
  const more = page.getByRole('button', { name: /^(One more|បន្ថែម)/ });
  await more.nth(0).click();
  await more.nth(1).click();
  const items = balances
    .filter((_, i) => i !== 1)
    .map((b, i) => (i ? b : { ...b, onHand: 30, available: 30, version: 3 }));
  await page.route('**/inventory/adjustments', (route) => route.fulfill(refuse(412, 'VERSION_CONFLICT')));
  await page.route(/\/inventory\?/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items }) }),
  );
  await page.getByRole('button', { name: /^(Save|រក្សាទុក)\s*TEE-S-BLA/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/^(Reason|មូលហេតុ)/).fill('Supplier delivery');
  await dialog.getByRole('button', { name: /^(Save adjustment|រក្សាទុកការកែតម្រូវ)$/ }).click();
  await dialog.getByRole('alert').waitFor();
};

const open = async (page: Page) => {
  await page
    .getByRole('button', { name: /^(Open|បើក)$/ })
    .first()
    .click();
};

/** Opens the main navigation where it is behind the Menu button (below 1024 px). */
const openDrawer = async (page: Page) => {
  const menu = page.getByRole('button', { name: /^(Menu|ម៉ឺនុយ)$/ });
  if (!(await menu.isVisible())) return;
  await menu.click();
  await page.locator('#dash-nav').getByRole('link').first().waitFor();
  // The drawer slides in (one frame with reduced motion): measure it where it comes to rest.
  await page.waitForFunction(
    () => (document.getElementById('dash-nav')?.getBoundingClientRect().left ?? -1) >= 0,
  );
};

/**
 * Switches the first-entry screen to "I already have an account". Fails if the switch submits a form
 * (regression: React reused the switch button as the other form's submit button; jsdom does not show it).
 */
const useExistingAccount = async (page: Page) => {
  await page.evaluate(() => {
    const w = window as unknown as { formEvents: number };
    w.formEvents = 0;
    for (const type of ['submit', 'invalid'])
      document.addEventListener(type, () => (w.formEvents += 1), true);
  });
  await page.getByRole('button', { name: /^(I already have an account|ខ្ញុំមានគណនីរួចហើយ)$/ }).click();
  await page.getByLabel(/^(Username|ឈ្មោះអ្នកប្រើ)/).waitFor();
  const events = await page.evaluate(() => (window as unknown as { formEvents: number }).formEvents);
  if (events !== 0)
    throw new Error(`switching choices submitted a form (${events} submit or invalid events)`);
};

export const SCREENS: Screen[] = [
  // Seller Mini App (PROMPT-014A batch C) in a stubbed Telegram client (not a device).
  {
    id: 'seller-app-outside',
    app: 'sellerApp',
    path: '/',
    variant: {},
    ready: /Open this app from Telegram|សូមបើកកម្មវិធីនេះពី Telegram/,
  },
  {
    id: 'seller-app-welcome',
    app: 'sellerApp',
    path: '/',
    variant: { sellerApp: 'not-linked' },
    ready: /Sell with TeleCart|លក់ជាមួយ TeleCart/,
  },
  {
    id: 'seller-app-link',
    app: 'sellerApp',
    path: '/',
    variant: { sellerApp: 'not-linked' },
    ready: /Sell with TeleCart|លក់ជាមួយ TeleCart/,
    act: useExistingAccount,
  },
  {
    id: 'seller-app-home',
    app: 'sellerApp',
    path: '/',
    variant: { sellerApp: 'signed-in' },
    ready: /Ready to go live|ត្រៀមដាក់ឱ្យដំណើរការ/,
  },
  {
    id: 'seller-app-empty',
    app: 'sellerApp',
    path: '/',
    variant: { sellerApp: 'signed-in-empty' },
    ready: /Create your first store|បង្កើតហាងដំបូងរបស់អ្នក/,
  },
  {
    id: 'seller-app-create',
    app: 'sellerApp',
    path: '/stores/new',
    variant: { sellerApp: 'signed-in' },
    ready: /The currency cannot be changed|រូបិយប័ណ្ណមិនអាចប្តូរបានទេ/,
    act: async (page) => {
      await page.getByLabel(/^(Store name|ឈ្មោះហាង)$/).fill('Sokha Crafts 2');
      await page.getByText(/This link is available|តំណនេះអាចប្រើបាន/).waitFor();
    },
  },
  {
    id: 'seller-app-settings',
    app: 'sellerApp',
    path: '/store',
    variant: { sellerApp: 'signed-in' },
    ready: /Share store|ចែករំលែកហាង/,
  },
  {
    id: 'seller-app-profile',
    app: 'sellerApp',
    path: '/store/profile',
    variant: { sellerApp: 'signed-in' },
    ready: /Logo and banner|ឡូហ្គោ និងបដា/,
  },
  {
    id: 'seller-app-payments',
    app: 'sellerApp',
    path: '/store/payments',
    variant: { sellerApp: 'signed-in' },
    ready: /Every change needs your password|ការប្តូរនីមួយៗត្រូវការពាក្យសម្ងាត់/,
  },
  {
    id: 'seller-app-delivery',
    app: 'sellerApp',
    path: '/store/delivery',
    variant: { sellerApp: 'signed-in' },
    ready: /Pickup location|ទីតាំងមកយក/,
  },
  {
    id: 'seller-app-policies',
    app: 'sellerApp',
    path: '/store/policies',
    variant: { sellerApp: 'signed-in' },
    ready: /This is test text|នេះជាអត្ថបទសាកល្បង/,
  },
  // PROMPT-014C: products, categories and stock (same synthetic catalog fixtures as the website).
  {
    id: 'seller-app-products',
    app: 'sellerApp',
    path: '/products',
    variant: { sellerApp: 'signed-in' },
    ready: /Palm sugar, 500 g|ស្ករត្នោត ៥០០ ក្រាម/,
  },
  {
    id: 'seller-app-product-new',
    app: 'sellerApp',
    path: '/products/new',
    variant: { sellerApp: 'signed-in' },
    ready: /Start with the name, price and quantity|ចាប់ផ្តើមដោយឈ្មោះ តម្លៃ និងចំនួន/,
  },
  {
    id: 'seller-app-product',
    app: 'sellerApp',
    path: `/products/${IDS.product}`,
    variant: { sellerApp: 'signed-in' },
    ready: /Hide from store|លាក់ពីហាង/,
  },
  {
    id: 'seller-app-options',
    app: 'sellerApp',
    path: `/products/${IDS.product}/options`,
    variant: { sellerApp: 'signed-in' },
    ready: /new combination|បន្សំថ្មី/,
  },
  {
    id: 'seller-app-stock',
    app: 'sellerApp',
    path: '/stock',
    variant: { sellerApp: 'signed-in' },
    ready: /On hand 12|នៅក្នុងដៃ 12/,
  },
  {
    id: 'seller-app-stock-change',
    app: 'sellerApp',
    path: '/stock',
    variant: { sellerApp: 'signed-in' },
    ready: /On hand 12|នៅក្នុងដៃ 12/,
    act: async (page) => {
      await page
        .getByRole('button', { name: /^(Change|ប្តូរ)$/ })
        .first()
        .click();
      await page.getByRole('dialog').waitFor();
    },
  },
  {
    id: 'seller-app-stock-history',
    app: 'sellerApp',
    path: '/stock/history',
    variant: { sellerApp: 'signed-in' },
    ready: /Supplier delivery/,
  },
  // PROMPT-016A: read-only order requests.
  {
    id: 'seller-app-orders',
    app: 'sellerApp',
    path: '/orders',
    variant: { sellerApp: 'signed-in' },
    ready: /TC-3HB8N5RW/,
  },
  {
    id: 'seller-app-order',
    app: 'sellerApp',
    path: '/orders/0190a0b0-0000-7000-8000-0000000002a1',
    variant: { sellerApp: 'signed-in' },
    ready: /House 12, Street 60/,
  },
  // PROMPT-016B: a delivery order waiting for the customer's answer to a revised delivery fee.
  {
    id: 'seller-app-order-quoted',
    app: 'sellerApp',
    path: '/orders/0190a0b0-0000-7000-8000-0000000002a2',
    variant: { sellerApp: 'signed-in' },
    ready: /Today before 17:00/,
  },
  {
    id: 'seller-app-categories',
    app: 'sellerApp',
    path: '/store/categories',
    variant: { sellerApp: 'signed-in' },
    ready: /Food and drinks|អាហារ និងភេសជ្ជៈ/,
  },
  {
    id: 'seller-app-share',
    app: 'sellerApp',
    path: '/store/share',
    variant: { sellerApp: 'signed-in' },
    ready: /Sharing is off|ការចែករំលែកត្រូវបានបិទ/,
  },
  {
    id: 'seller-app-account',
    app: 'sellerApp',
    path: '/account',
    variant: { sellerApp: 'signed-in' },
    ready: /Recovery email|អ៊ីមែលសង្គ្រោះ/,
  },
  {
    id: 'seller-app-verification',
    app: 'sellerApp',
    path: '/account/verification',
    variant: { sellerApp: 'signed-in' },
    ready: /Business details|ព័ត៌មានអាជីវកម្ម/,
  },
  {
    id: 'seller-app-expired',
    app: 'sellerApp',
    path: '/',
    variant: { sellerApp: 'expired' },
    ready: /Your session has ended|វគ្គរបស់អ្នកបានបញ្ចប់/,
  },
  { id: 'customer-home', app: 'customer', path: '/', variant: {}, ready: /Telegram/ },
  { id: 'customer-store', app: 'customer', path: '/s/sokha-crafts', variant: {}, ready: 'Sokha Crafts' },
  {
    id: 'customer-store-missing',
    app: 'customer',
    path: '/s/unknown-shop',
    variant: {},
    ready: /not open|មិនទាន់បើក/,
  },
  {
    id: 'customer-telegram-home',
    app: 'customer',
    path: '/',
    variant: { telegram: 'signed-in' },
    ready: 'Sokha',
  },
  {
    id: 'customer-telegram-signin-failed',
    app: 'customer',
    path: '/',
    variant: { telegram: 'refused' },
    ready: /Sign-in timed out|ការចូលអស់ពេល/,
  },
  {
    id: 'customer-telegram-store',
    app: 'customer',
    path: '/s/sokha-crafts',
    variant: { telegram: 'signed-in' },
    ready: 'Sokha Crafts',
  },
  // PROMPT-015: product (CM-04), cart (CM-05) and store information (CM-13), signed in through Telegram.
  {
    id: 'customer-product',
    app: 'customer',
    path: `/s/sokha-crafts/p/${'0190a0b0-0000-7000-8000-0000000000e1'}`,
    variant: { telegram: 'signed-in' },
    ready: /Classic Cotton T-Shirt|អាវយឺតកប្បាស/,
  },
  {
    id: 'customer-cart',
    app: 'customer',
    path: '/s/sokha-crafts/cart',
    variant: { telegram: 'signed-in' },
    ready: /Woven Palm Basket|កន្ត្រកស្លឹកត្នោត/,
  },
  // PROMPT-016A: checkout, the order request and the customer's orders.
  {
    id: 'customer-checkout',
    app: 'customer',
    path: '/s/sokha-crafts/checkout',
    variant: { telegram: 'signed-in' },
    ready: /Confirm order request|បញ្ជាក់សំណើបញ្ជាទិញ/,
  },
  {
    id: 'customer-order',
    app: 'customer',
    path: '/s/sokha-crafts/orders/TC-7KQ4M2XP',
    variant: { telegram: 'signed-in' },
    ready: /TC-7KQ4M2XP/,
  },
  {
    id: 'customer-orders',
    app: 'customer',
    path: '/s/sokha-crafts/orders',
    variant: { telegram: 'signed-in' },
    ready: /TC-3HB8N5RW/,
  },
  // PROMPT-016B: the customer's answer to a revised delivery fee.
  {
    id: 'customer-order-quote',
    app: 'customer',
    path: '/s/sokha-crafts/orders/TC-9QT2R5VW',
    variant: { telegram: 'signed-in' },
    ready: /Today before 17:00/,
  },
  {
    id: 'customer-store-info',
    app: 'customer',
    path: '/s/sokha-crafts/info',
    variant: {},
    ready: /Old Market/,
  },
  {
    id: 'customer-store-error',
    app: 'customer',
    path: '/s/sokha-crafts',
    variant: { storeUnreachable: true },
    ready: /could not be loaded|មិនអាចផ្ទុកហាងបានទេ/,
  },
  // PROMPT-017 (focused visual check, audit capture only; no regression baselines yet).
  {
    id: 'customer-order-aftersales',
    app: 'customer',
    path: '/s/sokha-crafts/orders/TC-4RF7NB2Q',
    variant: { telegram: 'signed-in' },
    ready: /TC-4RF7NB2Q/,
  },
  {
    id: 'customer-order-cancellation',
    app: 'customer',
    path: '/s/sokha-crafts/orders/TC-6PW3KD8M',
    variant: { telegram: 'signed-in' },
    ready: /TC-6PW3KD8M/,
  },
  {
    id: 'seller-app-order-aftersales',
    app: 'sellerApp',
    path: '/orders/0190a0b0-0000-7000-8000-0000000002a3',
    variant: { sellerApp: 'signed-in' },
    ready: /TC-4RF7NB2Q/,
  },
  {
    id: 'seller-app-order-cancellation',
    app: 'sellerApp',
    path: '/orders/0190a0b0-0000-7000-8000-0000000002a4',
    variant: { sellerApp: 'signed-in' },
    ready: /TC-6PW3KD8M/,
  },
  {
    id: 'admin-escalations',
    app: 'admin',
    path: '/escalations',
    variant: { admin: 'active' },
    ready: /TC-9QT2R5VW/,
  },
  // PROMPT-017.1 (focused visual check, audit capture only; no regression baselines yet).
  {
    id: 'customer-order-exchange-proposal',
    app: 'customer',
    path: '/s/sokha-crafts/orders/TC-8XK2M4PA',
    variant: { telegram: 'signed-in' },
    ready: /TC-8XK2M4PA/,
  },
  {
    id: 'customer-order-replacement',
    app: 'customer',
    path: '/s/sokha-crafts/orders/TC-3HB7QW5N',
    variant: { telegram: 'signed-in' },
    ready: /TC-3HB7QW5N/,
  },
  {
    id: 'seller-app-order-exchange',
    app: 'sellerApp',
    path: '/orders/0190a0b0-0000-7000-8000-0000000002a5',
    variant: { sellerApp: 'signed-in' },
    ready: /TC-8XK2M4PA/,
  },
  {
    id: 'admin-holidays',
    app: 'admin',
    path: '/holidays',
    variant: { admin: 'active' },
    ready: /Synthetic New Year holiday/,
  },
  {
    id: 'admin-correction-review',
    app: 'admin',
    path: '/escalations',
    variant: { admin: 'active', adminQueue: 'corrections' },
    ready: /TC-8XK2M4PA/,
    act: async (page) => {
      await page.getByRole('cell').getByRole('button').first().click();
      await page.getByTestId('correction-review').waitFor();
    },
  },
  { id: 'seller-login', app: 'seller', path: '/', variant: { seller: 'anonymous' }, ready: /Sign in|ចូល/ },
  {
    id: 'seller-register',
    app: 'seller',
    path: '/register',
    variant: { seller: 'anonymous' },
    ready: /Create|បង្កើត/,
  },
  {
    id: 'seller-forgot',
    app: 'seller',
    path: '/forgot-password',
    variant: { seller: 'anonymous' },
    ready: /password|ពាក្យសម្ងាត់/i,
  },
  {
    id: 'seller-reset',
    app: 'seller',
    path: '/reset-password#token=fixture',
    variant: { seller: 'anonymous' },
    ready: /password|ពាក្យសម្ងាត់/i,
  },
  {
    id: 'seller-locked',
    app: 'seller',
    path: '/',
    variant: { seller: 'locked' },
    ready: /locked|ចាក់សោ|Unlock|password/i,
  },
  // Several stores and none remembered: Home asks which one to work on (S-13).
  {
    id: 'seller-overview',
    app: 'seller',
    path: '/',
    variant: { seller: 'active' },
    ready: /Choose a store to work on|ជ្រើសរើសហាងដែលត្រូវធ្វើការ/,
  },
  {
    id: 'seller-home-store',
    app: 'seller',
    path: '/',
    variant: { seller: 'active', rememberedStore: IDS.store },
    ready: /Store setup|ការរៀបចំហាង/,
  },
  {
    id: 'seller-drawer',
    app: 'seller',
    path: '/',
    variant: { seller: 'active', rememberedStore: IDS.store },
    ready: /Store setup|ការរៀបចំហាង/,
    act: openDrawer,
  },
  {
    id: 'seller-verification',
    app: 'seller',
    path: '/verification',
    variant: { seller: 'active' },
    ready: /Phone number|លេខទូរស័ព្ទ/,
  },
  {
    id: 'seller-stores',
    app: 'seller',
    path: '/stores',
    variant: { seller: 'active' },
    ready: 'Sokha Crafts',
  },
  {
    id: 'seller-store-profile',
    app: 'seller',
    path: `/stores/${IDS.store}`,
    variant: { seller: 'active' },
    ready: /Logo|ឡូហ្គោ/,
  },
  {
    // The password prompt names the command that it confirms.
    id: 'seller-store-confirm',
    app: 'seller',
    path: `/stores/${IDS.store}`,
    variant: { seller: 'active' },
    ready: /Logo|ឡូហ្គោ/,
    act: async (page) => {
      await page.route('**/slug', (route) => route.fulfill(refuse(403, 'REAUTHENTICATION_REQUIRED')));
      await page.getByLabel(/^(Link name|ឈ្មោះតំណ)/).fill('dara-tea');
      await page.getByRole('button', { name: /^(Change link name|ប្តូរឈ្មោះតំណ)/ }).click();
      await page.getByRole('dialog').waitFor();
    },
  },
  {
    id: 'seller-store-payments',
    app: 'seller',
    path: `/stores/${IDS.store}/payments`,
    variant: { seller: 'active' },
    ready: /KHQR/,
  },
  {
    id: 'seller-store-delivery',
    app: 'seller',
    path: `/stores/${IDS.store}/delivery`,
    variant: { seller: 'active' },
    ready: /Delivery by app|ដឹកជញ្ជូនតាមកម្មវិធី/,
  },
  {
    id: 'seller-store-policies',
    app: 'seller',
    path: `/stores/${IDS.store}/policies`,
    variant: { seller: 'active' },
    ready: /This is test text|នេះជាអត្ថបទសាកល្បង/,
  },
  {
    id: 'seller-store-publication',
    app: 'seller',
    path: `/stores/${IDS.store}/publication`,
    variant: { seller: 'active' },
    ready: /Waiting for TeleCart|កំពុងរង់ចាំ TeleCart/,
  },
  {
    id: 'seller-store-pause-or-close',
    app: 'seller',
    path: `/stores/${IDS.store}/pause-or-close`,
    variant: { seller: 'active' },
    ready: /sokha-crafts/,
  },
  {
    id: 'seller-products',
    app: 'seller',
    path: `/stores/${IDS.store}/products`,
    variant: { seller: 'active' },
    ready: /Cotton T-shirt|អាវយឺតកប្បាស/,
  },
  {
    id: 'seller-product-new',
    app: 'seller',
    path: `/stores/${IDS.store}/products/new`,
    variant: { seller: 'active' },
    ready: /New product|ផលិតផលថ្មី/,
  },
  {
    id: 'seller-product-edit',
    app: 'seller',
    path: `/stores/${IDS.store}/products/${IDS.product}`,
    variant: { seller: 'active' },
    ready: /TEE-M-BLA/,
  },
  {
    id: 'seller-product-unsaved',
    app: 'seller',
    path: `/stores/${IDS.store}/products/${IDS.product}`,
    variant: { seller: 'active' },
    ready: /TEE-M-BLA/,
    act: async (page) => {
      await page
        .getByLabel(/^(Product name|ឈ្មោះផលិតផល) \(/)
        .first()
        .fill('Synthetic new name');
      await page.getByRole('link', { name: /Back to products|ត្រឡប់ទៅផលិតផល/ }).click();
      await page.getByRole('dialog').waitFor();
    },
  },
  {
    id: 'seller-categories',
    app: 'seller',
    path: `/stores/${IDS.store}/categories`,
    variant: { seller: 'active' },
    ready: /Food and drinks|អាហារ និងភេសជ្ជៈ/,
  },
  {
    id: 'seller-inventory',
    app: 'seller',
    path: `/stores/${IDS.store}/inventory`,
    variant: { seller: 'active' },
    ready: /SCARF-SILK-RED/,
  },
  {
    id: 'seller-inventory-adjust',
    app: 'seller',
    path: `/stores/${IDS.store}/inventory`,
    variant: { seller: 'active' },
    ready: /SCARF-SILK-RED/,
    act: async (page) => {
      await page
        .getByRole('button', { name: /^(Adjust|កែតម្រូវ)/ })
        .first()
        .click();
      await page.getByRole('dialog').waitFor();
      await page.evaluate(() => window.scrollTo(0, 0));
    },
  },
  {
    // One more in the first row: the row offers Save (stock is saved one row at a time).
    id: 'seller-inventory-changed',
    app: 'seller',
    path: `/stores/${IDS.store}/inventory`,
    variant: { seller: 'active' },
    ready: /SCARF-SILK-RED/,
    act: async (page) => {
      await page
        .getByRole('button', { name: /^(One more|បន្ថែម)/ })
        .first()
        .click();
      await page.getByRole('button', { name: /^(Save|រក្សាទុក)\s*TEE-S-BLA/ }).waitFor();
    },
  },
  {
    id: 'seller-inventory-moved',
    app: 'seller',
    path: `/stores/${IDS.store}/inventory`,
    variant: { seller: 'active' },
    ready: /SCARF-SILK-RED/,
    act: stockMoved,
  },
  {
    // After cancelling: the row says that its stock changed, and the hidden row is announced.
    id: 'seller-inventory-unsaved',
    app: 'seller',
    path: `/stores/${IDS.store}/inventory`,
    variant: { seller: 'active' },
    ready: /SCARF-SILK-RED/,
    act: async (page) => {
      await stockMoved(page);
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /^(Cancel|បោះបង់)$/ })
        .click();
      await page.getByText(/hidden by the search|លាក់ដោយការស្វែងរក/).waitFor();
    },
  },
  {
    id: 'seller-inventory-history',
    app: 'seller',
    path: `/stores/${IDS.store}/inventory/history`,
    variant: { seller: 'active' },
    ready: /Supplier delivery/,
  },
  {
    id: 'seller-disclosures',
    app: 'seller',
    path: `/stores/${IDS.store}/disclosures`,
    variant: { seller: 'active' },
    ready: /TeleCart terms and privacy notice accepted|បានទទួលយកលក្ខខណ្ឌ/,
  },
  {
    id: 'seller-security',
    app: 'seller',
    path: '/settings/security',
    variant: { seller: 'active' },
    ready: /Chrome on macOS/,
  },
  {
    id: 'seller-not-found',
    app: 'seller',
    path: '/orders',
    variant: { seller: 'active' },
    ready: /Page not found|រកមិនឃើញទំព័រ/,
  },
  { id: 'admin-login', app: 'admin', path: '/', variant: { admin: 'anonymous' }, ready: /sign-in|ចូល/i },
  { id: 'admin-mfa', app: 'admin', path: '/', variant: { admin: 'mfa' }, ready: /verification|ផ្ទៀងផ្ទាត់/i },
  { id: 'admin-enrolment', app: 'admin', path: '/', variant: { admin: 'enrolment' }, ready: /Set up|រៀបចំ/ },
  { id: 'admin-overview', app: 'admin', path: '/', variant: { admin: 'active' }, ready: /ops\.fixture/ },
  {
    id: 'admin-verification',
    app: 'admin',
    path: '/verification',
    variant: { admin: 'active' },
    ready: 'sokha.crafts',
    act: open,
  },
  {
    id: 'admin-sellers',
    app: 'admin',
    path: '/sellers',
    variant: { admin: 'active' },
    ready: 'riel.market',
    act: open,
  },
  {
    id: 'admin-stores',
    app: 'admin',
    path: '/stores',
    variant: { admin: 'active' },
    ready: 'Riel Market',
    act: open,
  },
  {
    id: 'admin-payment-reviews',
    app: 'admin',
    path: '/payment-reviews',
    variant: { admin: 'active' },
    ready: /Bank transfer|ធនាគារ/,
    act: open,
  },
  {
    id: 'admin-security',
    app: 'admin',
    path: '/security',
    variant: { admin: 'active' },
    ready: /recovery|សង្គ្រោះ/i,
  },
];

export const baseUrl = (app: Screen['app']) => URLS[app];

/**
 * Layout findings in the rendered page: overflow, overlapping input icons, duplicate select arrows,
 * inconsistent control heights, unlabeled controls, broken or distorted images, unstyled file inputs.
 */
export function layoutFindings(page: Page) {
  return page.evaluate(() => {
    const findings: { type: string; detail: string }[] = [];
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
    };
    const name = (el: Element) =>
      `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : ''}`;
    const vw = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > vw + 1) {
      findings.push({
        type: 'horizontal-overflow',
        detail: `${document.documentElement.scrollWidth} > ${vw}`,
      });
    }
    // Links in a single-row navigation that really scrolls sideways may lie outside the viewport, but
    // the scroller itself must be on screen and must show the current item.
    const scroller = (el: Element) => {
      const nav = el.closest('nav');
      if (!nav || nav.scrollWidth <= nav.clientWidth + 1) return null;
      if (!['auto', 'scroll'].includes(getComputedStyle(nav).overflowX)) return null;
      const r = nav.getBoundingClientRect();
      return r.left >= -1 && r.right <= vw + 1 ? nav : null;
    };
    document.querySelectorAll('nav [aria-current="page"]').forEach((el) => {
      const nav = visible(el) ? scroller(el) : null;
      if (!nav) return;
      const r = el.getBoundingClientRect();
      const n = nav.getBoundingClientRect();
      if (r.left < n.left - 1 || r.right > n.right + 1)
        findings.push({ type: 'current-nav-item-hidden', detail: name(el) });
    });
    document.querySelectorAll('input, select, textarea, button, a').forEach((el) => {
      if (!visible(el) || el.closest('[data-offcanvas], .dash-nav:not(.dash-nav--open)')) return;
      if (scroller(el)) return;
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 || r.left < -1)
        findings.push({ type: 'control-outside-viewport', detail: name(el) });
    });
    document.querySelectorAll('.tc-input-wrap').forEach((wrap) => {
      const input = wrap.querySelector('input, select');
      const action = wrap.querySelector('.tc-input-action, .tc-input-icon');
      if (!input || !action || !visible(action)) return;
      const ir = input.getBoundingClientRect();
      const ar = action.getBoundingClientRect();
      const cs = getComputedStyle(input);
      const leading = action.classList.contains('tc-input-icon--leading');
      const overlap = leading
        ? ir.left + parseFloat(cs.paddingLeft) < ar.right - 1
        : ir.right - parseFloat(cs.paddingRight) > ar.left + 1;
      if (overlap) findings.push({ type: 'icon-overlaps-text', detail: name(input) });
    });
    document.querySelectorAll('select').forEach((s) => {
      if (!visible(s)) return;
      const cs = getComputedStyle(s);
      if (cs.appearance !== 'none' && cs.backgroundImage !== 'none')
        findings.push({ type: 'duplicate-select-arrow', detail: name(s) });
      if (cs.appearance !== 'none') findings.push({ type: 'native-select-unstyled', detail: name(s) });
    });
    const heights = new Map<number, string[]>();
    document
      .querySelectorAll(
        'input:not([type=checkbox]):not([type=radio]):not([type=file]):not(.tc-visually-hidden), select, .tc-button:not(.tc-button--sm)',
      )
      .forEach((el) => {
        if (!visible(el) || el.closest('.dash-store-switcher')) return;
        const h = Math.round(el.getBoundingClientRect().height);
        heights.set(h, [...(heights.get(h) ?? []), name(el)]);
      });
    if (heights.size > 1) {
      findings.push({
        type: 'inconsistent-control-heights',
        detail: [...heights.entries()].map(([h, n]) => `${h}px×${n.length}`).join(', '),
      });
    }
    document.querySelectorAll('input, select, textarea').forEach((el) => {
      const input = el as HTMLInputElement;
      if (input.type === 'hidden' || !(visible(el) || input.type === 'file')) return;
      const labelled =
        (input.labels && input.labels.length > 0) ||
        el.getAttribute('aria-label') ||
        el.getAttribute('aria-labelledby');
      if (!labelled) findings.push({ type: 'unlabeled-control', detail: name(el) });
    });
    document.querySelectorAll('input[type=file]').forEach((el) => {
      if (visible(el) && !el.classList.contains('tc-visually-hidden'))
        findings.push({ type: 'native-file-input', detail: name(el) });
    });
    document.querySelectorAll('img').forEach((img) => {
      if (!visible(img)) return;
      if (img.complete && img.naturalWidth === 0)
        findings.push({ type: 'broken-image', detail: img.src.slice(-40) });
      const cs = getComputedStyle(img);
      const r = img.getBoundingClientRect();
      if (img.naturalWidth && cs.objectFit === 'fill') {
        const natural = img.naturalWidth / img.naturalHeight;
        const shown = r.width / r.height;
        if (Math.abs(natural - shown) / natural > 0.02)
          findings.push({ type: 'distorted-image', detail: name(img) });
      }
    });
    return findings;
  });
}
