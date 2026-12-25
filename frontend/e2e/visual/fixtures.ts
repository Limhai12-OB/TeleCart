import { deflateSync } from 'node:zlib';
import type { Page, Route } from '@playwright/test';

/**
 * Deterministic, synthetic API fixtures for visual and layout checks (no backend, no personal data).
 * Every request to /api/v1 is answered in the browser from these fixtures.
 */

export const IDS = {
  seller: '0190a0b0-0000-7000-8000-000000000001',
  store: '0190a0b0-0000-7000-8000-0000000000a1',
  store2: '0190a0b0-0000-7000-8000-0000000000a2',
  logo: '0190a0b0-0000-7000-8000-0000000000b1',
  banner: '0190a0b0-0000-7000-8000-0000000000b2',
  khqr: '0190a0b0-0000-7000-8000-0000000000b3',
  review: '0190a0b0-0000-7000-8000-0000000000c1',
  submission: '0190a0b0-0000-7000-8000-0000000000d1',
  product: '0190a0b0-0000-7000-8000-0000000000e1',
  product2: '0190a0b0-0000-7000-8000-0000000000e2',
  product3: '0190a0b0-0000-7000-8000-0000000000e3',
  image1: '0190a0b0-0000-7000-8000-0000000000f1',
  image2: '0190a0b0-0000-7000-8000-0000000000f2',
  category: '0190a0b0-0000-7000-8000-0000000000c7',
  category2: '0190a0b0-0000-7000-8000-0000000000c8',
};

const FIXED = '2026-12-18T03:00:00Z';
const FUTURE = '2099-01-01T00:00:00Z';

// ---------------------------------------------------------------- tiny PNG encoder (synthetic images)

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Buffer) {
  let c = 0xffffffff;
  for (const b of buf) c = (CRC_TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
/** A two-tone PNG (diagonal split) so that distortion and cropping are visible in screenshots. */
export function png(width: number, height: number, a: [number, number, number], b: [number, number, number]) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, bl] = x / width + y / height < 1 ? a : b;
      const o = y * (width * 3 + 1) + 1 + x * 3;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = bl;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
const LOGO = png(240, 240, [30, 90, 168], [34, 158, 217]);
const BANNER = png(960, 320, [34, 158, 217], [236, 244, 255]);
const KHQR = png(300, 300, [20, 20, 20], [255, 255, 255]);
const SHIRT = png(400, 400, [21, 128, 61], [240, 253, 244]);
const SHIRT_BACK = png(400, 400, [180, 83, 9], [255, 251, 235]);

// ---------------------------------------------------------------- fixtures

const sellerActive = {
  state: 'ACTIVE',
  sellerId: IDS.seller,
  username: 'sokha.crafts',
  emailVerified: true,
  idleExpiresAt: FUTURE,
  absoluteExpiresAt: FUTURE,
  csrfToken: 'fixture-csrf',
  remembered: false,
};
const account = {
  sellerId: IDS.seller,
  username: 'sokha.crafts',
  recoveryEmailMasked: 's•••@example.test',
  recoveryEmailVerified: true,
  verification: 'NOT_SUBMITTED',
  restriction: 'ACTIVE',
  telegramVerified: true,
  phoneVerified: false,
};
const store = {
  storeId: IDS.store,
  name: 'Sokha Crafts',
  slug: 'sokha-crafts',
  status: 'DRAFT',
  primaryCurrency: 'KHR',
  defaultLanguage: 'km',
  description: { km: 'សិប្បកម្មដៃពីសៀមរាប', en: 'Handmade crafts from Siem Reap' },
  contact: { telegramUsername: 'sokha_crafts', phone: '012345678', address: 'Siem Reap' },
  themeColor: '#1E5AA8',
  logoUrl: `/api/v1/seller/stores/${IDS.store}/media/${IDS.logo}`,
  bannerUrl: `/api/v1/seller/stores/${IDS.store}/media/${IDS.banner}`,
  telegramLink: 'https://t.me/telecart_fixture_bot?startapp=sokha-crafts',
  version: 3,
};
const zones = [
  {
    zoneId: 'z1',
    name: { km: 'ភ្នំពេញ', en: 'Phnom Penh' },
    fee: { amount: '4000', currency: 'KHR' },
    estimatedPeriod: { en: '1–2 days' },
    active: true,
  },
  {
    zoneId: 'z2',
    name: { km: 'ខេត្ត', en: 'Provinces' },
    fee: { amount: '8000', currency: 'KHR' },
    estimatedPeriod: { en: '2–4 days' },
    active: true,
  },
];
const policy = {
  policyVersionId: 'p1',
  versionNumber: 1,
  effectiveFrom: FIXED,
  returnWindowDays: 7,
  deliveryFeeRefundable: 'NO',
  returnConditions: { en: 'Unused items in original packaging', km: 'ទំនិញមិនទាន់ប្រើ' },
  deliveryFeeRefundTreatment: { en: 'Delivery fees are not refunded' },
  policyModel: 'CUSTOM',
};
/** The current choice (PROMPT-014B.1): one tap, no written text; the written version above stays in history. */
const returnChoice = {
  policyVersionId: 'p2',
  versionNumber: 2,
  effectiveFrom: FIXED,
  returnWindowDays: 7,
  deliveryFeeRefundable: 'CONDITIONAL',
  policyModel: 'STANDARD',
  returnPreference: 'RETURNS_7_DAYS',
};
/** Synthetic TeleCart policies, clearly marked as test text (never legal wording). */
const platformPolicy = (code: string, n: number, en: string, km: string) => ({
  policyVersionId: `00000000-0000-4000-8000-0000000001${n}0`,
  code,
  versionNumber: 1,
  title: { en, km },
  body: {
    en: 'Synthetic test text for screenshots. Not legal wording.',
    km: 'អត្ថបទសាកល្បងសម្រាប់រូបថតអេក្រង់។ មិនមែនជាពាក្យពេចន៍ផ្លូវច្បាប់ទេ។',
  },
  effectiveFrom: FIXED,
  acknowledgmentRequired: true,
  synthetic: true,
  acknowledged: false,
});
const platformPolicies = {
  items: [
    platformPolicy('PLATFORM_TERMS', 1, 'TeleCart terms (test)', 'លក្ខខណ្ឌ TeleCart (សាកល្បង)'),
    platformPolicy('PRIVACY_NOTICE', 2, 'Privacy notice (test)', 'សេចក្តីជូនដំណឹងអំពីឯកជនភាព (សាកល្បង)'),
    platformPolicy('COMMERCE_STANDARDS', 3, 'Standard shopping rules (test)', 'ច្បាប់ទិញទំនិញស្តង់ដារ (សាកល្បង)'),
  ],
  allAcknowledged: false,
  status: 'TEST_CONTENT',
};
const checklist = {
  ready: false,
  items: [
    { code: 'SELLER_VERIFIED', satisfied: false },
    { code: 'STORE_NAME', satisfied: true },
    { code: 'SLUG', satisfied: true },
    { code: 'CONTACT_TELEGRAM', satisfied: true },
    { code: 'ACTIVE_PRODUCT', satisfied: true },
    { code: 'FULFILLMENT', satisfied: true },
    { code: 'PAYMENT_METHOD', satisfied: true },
    { code: 'POLICY', satisfied: true },
    { code: 'PLATFORM_POLICIES', satisfied: false },
    { code: 'DISCLOSURES', satisfied: false },
    { code: 'LEGAL_APPROVAL', satisfied: false, blockedBy: 'OI-019' },
  ],
};
const payments = {
  methods: [
    {
      method: 'KHQR',
      enabled: true,
      status: 'ACTIVE',
      accountName: 'SOKHA CRAFTS',
      khqrImageId: IDS.khqr,
      version: 2,
    },
    {
      method: 'BANK_TRANSFER',
      enabled: true,
      status: 'PENDING_REVIEW',
      accountName: 'SOKHA CRAFTS',
      bankName: 'Synthetic Bank',
      accountNumberMasked: '•••• 2333',
      version: 1,
    },
    { method: 'CASH_ON_DELIVERY', enabled: true, status: 'ACTIVE', version: 1 },
    { method: 'CASH_ON_PICKUP', enabled: false, status: 'DISABLED', version: 0 },
  ],
};
const adminActive = {
  state: 'ACTIVE',
  administratorId: 'a1',
  username: 'ops.fixture',
  csrfToken: 'fixture-csrf',
  recoveryCodesRemaining: 8,
  mfaFreshUntil: FUTURE,
};
const submission = {
  submissionId: IDS.submission,
  sellerId: IDS.seller,
  username: 'sokha.crafts',
  status: 'PENDING_REVIEW',
  telegramVerifiedAt: FIXED,
  phoneVerifiedAt: FIXED,
  phoneMasked: '+855•••678',
  phoneMethod: 'TELEGRAM_CONTACT',
  submittedAt: FIXED,
};
const adminSeller = {
  sellerId: IDS.seller,
  username: 'sokha.crafts',
  verification: 'PENDING_REVIEW',
  restriction: 'ACTIVE',
  storeCount: 2,
  createdAt: FIXED,
};
const adminStore = {
  storeId: IDS.store,
  ownerSellerId: IDS.seller,
  name: 'Sokha Crafts',
  slug: 'sokha-crafts',
  status: 'PUBLISHED',
  ownerUsername: 'sokha.crafts',
  ownerVerification: 'APPROVED',
  ownerRestriction: 'ACTIVE',
};
const review = {
  reviewId: IDS.review,
  storeId: IDS.store,
  method: 'BANK_TRANSFER',
  status: 'FLAGGED',
  flaggedAt: FIXED,
  flagReasons: ['OWNERSHIP_VERIFICATION_REQUIRED', 'ACCOUNT_HOLDER_CHANGED'],
};
const reviewDetail = {
  ...review,
  detail: {
    storeName: 'Sokha Crafts',
    storeSlug: 'sokha-crafts',
    accountName: 'SOKHA CRAFTS',
    bankName: 'Synthetic Bank',
    accountNumberMasked: '•••• 2333',
    previousVerifiedAccountName: 'SOKHA HANDMADE',
    evidence: [
      {
        evidenceId: 'e1',
        contentType: 'application/pdf',
        bytes: 120000,
        scanStatus: 'NOT_SCANNED',
        url: '/api/v1/admin/evidence-files/fixture',
        expiresAt: FUTURE,
      },
    ],
  },
};
const publicStore = {
  storeId: IDS.store,
  slug: 'sokha-crafts',
  canonicalSlug: 'sokha-crafts',
  name: 'Sokha Crafts',
  description: 'Handmade crafts from Siem Reap',
  logoUrl: `/api/v1/public/media/${IDS.logo}`,
  bannerUrl: `/api/v1/public/media/${IDS.banner}`,
  themeColor: '#1E5AA8',
  status: 'PUBLISHED',
  acceptingOrders: false,
  primaryCurrency: 'KHR',
  attribution: 'Powered by TeleCart',
  noticeCode: 'ORDERING_NOT_AVAILABLE',
};
const publicPolicies = {
  policyVersionId: 'p1',
  returnWindowDays: 7,
  policyModel: 'STANDARD',
  returnPreference: 'RETURNS_7_DAYS',
  contact: { telegramUsername: 'sokha_crafts' },
  fulfillment: { pickup: true, deliveryByApp: true, deliveryByStore: false },
  pickup: { enabled: true, location: 'Old Market, Siem Reap' },
};

// ---------------------------------------------------------------- PROMPT-015 storefront and cart (synthetic)
const pm = (id: string) => `/api/v1/public/media/${id}`;
const khr = (amount: string) => ({ amount, currency: 'KHR' });
const SKU1 = '0190a0b0-0000-7000-8000-0000000001a1';
const SKU2 = '0190a0b0-0000-7000-8000-0000000001a2';
const SKU3 = '0190a0b0-0000-7000-8000-0000000001a3';
const publicCatalog = {
  categories: {
    items: [
      { categoryId: IDS.category, name: { en: 'Clothing', km: 'សម្លៀកបំពាក់' }, productCount: 2 },
      {
        categoryId: '0190a0b0-0000-7000-8000-0000000000c8',
        name: { en: 'Home', km: 'ផ្ទះ' },
        productCount: 1,
      },
    ],
  },
  products: {
    items: [
      {
        productId: IDS.product,
        type: 'VARIABLE',
        name: { en: 'Classic Cotton T-Shirt', km: 'អាវយឺតកប្បាស' },
        price: khr('48000'),
        maxPrice: khr('52000'),
        thumbnailUrl: pm(IDS.image1),
        available: true,
        categoryId: IDS.category,
      },
      {
        productId: IDS.product2,
        type: 'SIMPLE',
        name: { en: 'Woven Palm Basket', km: 'កន្ត្រកស្លឹកត្នោត' },
        price: khr('20000'),
        available: true,
      },
      {
        productId: IDS.product3,
        type: 'SIMPLE',
        name: { en: 'Silk Scarf with a very long descriptive name for wrapping', km: 'ក្រមាសូត្រ' },
        price: khr('35000'),
        thumbnailUrl: pm(IDS.image2),
        available: false,
        categoryId: IDS.category,
      },
    ],
    nextCursor: null,
  },
  product: {
    productId: IDS.product,
    type: 'VARIABLE',
    name: { en: 'Classic Cotton T-Shirt', km: 'អាវយឺតកប្បាស' },
    description: {
      en: 'Soft cotton, printed in Siem Reap. Synthetic test product.',
      km: 'កប្បាសទន់ បោះពុម្ពនៅសៀមរាប។ ផលិតផលសាកល្បង។',
    },
    categoryId: IDS.category,
    images: [
      { mediaId: IDS.image1, url: pm(IDS.image1), thumbnailUrl: pm(IDS.image1) },
      { mediaId: IDS.image2, url: pm(IDS.image2), thumbnailUrl: pm(IDS.image2) },
    ],
    attributes: [
      { name: { en: 'Size', km: 'ទំហំ' }, values: [{ en: 'S' }, { en: 'M' }, { en: 'L' }] },
      {
        name: { en: 'Color', km: 'ពណ៌' },
        values: [
          { en: 'Black', km: 'ខ្មៅ' },
          { en: 'White', km: 'ស' },
        ],
      },
    ],
    variants: [
      {
        skuId: SKU1,
        label: { en: 'S / Black' },
        attributeValues: [{ en: 'S' }, { en: 'Black', km: 'ខ្មៅ' }],
        price: khr('48000'),
        available: true,
      },
      {
        skuId: SKU2,
        label: { en: 'M / Black' },
        attributeValues: [{ en: 'M' }, { en: 'Black', km: 'ខ្មៅ' }],
        price: khr('48000'),
        available: true,
      },
      {
        skuId: SKU3,
        label: { en: 'L / White' },
        attributeValues: [{ en: 'L' }, { en: 'White', km: 'ស' }],
        price: khr('52000'),
        available: false,
      },
    ],
  },
  cart: {
    cartId: '0190a0b0-0000-7000-8000-0000000001c1',
    storeId: IDS.store,
    items: [
      {
        skuId: SKU2,
        productId: IDS.product,
        productName: { en: 'Classic Cotton T-Shirt', km: 'អាវយឺតកប្បាស' },
        variantLabel: { en: 'M / Black', km: 'M / ខ្មៅ' },
        thumbnailUrl: pm(IDS.image1),
        quantity: 2,
        unitPrice: khr('48000'),
        previousUnitPrice: khr('45000'),
        lineTotal: khr('96000'),
        purchasable: true,
      },
      {
        skuId: '0190a0b0-0000-7000-8000-0000000001a4',
        productId: IDS.product2,
        productName: { en: 'Woven Palm Basket', km: 'កន្ត្រកស្លឹកត្នោត' },
        quantity: 3,
        unitPrice: khr('20000'),
        lineTotal: khr('60000'),
        purchasable: true,
        availableQuantity: 1,
      },
      {
        skuId: '0190a0b0-0000-7000-8000-0000000001a5',
        productId: IDS.product3,
        productName: { en: 'Silk Scarf', km: 'ក្រមាសូត្រ' },
        quantity: 1,
        unitPrice: khr('35000'),
        lineTotal: khr('35000'),
        purchasable: false,
      },
    ],
    subtotal: khr('156000'),
    itemCount: 6,
    acceptingOrders: true,
    warnings: [
      { skuId: SKU2, code: 'PRICE_CHANGED' },
      { skuId: '0190a0b0-0000-7000-8000-0000000001a4', code: 'INSUFFICIENT_STOCK' },
      { skuId: '0190a0b0-0000-7000-8000-0000000001a5', code: 'NOT_PURCHASABLE' },
    ],
  },
  platformPolicies: {
    status: 'TEST_CONTENT',
    items: [
      {
        policyVersionId: 'pp1',
        code: 'COMMERCE_STANDARDS',
        versionNumber: 1,
        title: { en: 'TeleCart shopping standards (synthetic)', km: 'ស្តង់ដារទិញទំនិញ TeleCart (សាកល្បង)' },
        body: { en: 'Synthetic test text. Not legal content.', km: 'អត្ថបទសាកល្បង។ មិនមែនជាខ្លឹមសារច្បាប់ទេ។' },
        effectiveFrom: '2026-12-01T00:00:00Z',
        acknowledgmentRequired: true,
        synthetic: true,
      },
    ],
  },
};

export type Variant = {
  seller?: 'active' | 'anonymous' | 'locked';
  /** The store this browser remembers as the active one (seller dashboard). */
  rememberedStore?: string;
  admin?: 'active' | 'anonymous' | 'mfa' | 'enrolment';
  /** PROMPT-017.1: the escalation queue shows a pending financial correction case. */
  adminQueue?: 'corrections';
  /** Customer Mini App inside a stubbed Telegram client (not a device): the sign-in answer. */
  telegram?: 'signed-in' | 'refused';
  /** The public store request fails (connection problem). */
  storeUnreachable?: boolean;
  /** Seller Mini App inside a stubbed Telegram client (not a device): the sign-in answer. */
  sellerApp?: 'not-linked' | 'signed-in' | 'signed-in-empty' | 'expired';
};

const S = `/seller/stores/${IDS.store}`;

// ---------------------------------------------------------------- PROMPT-016A checkout and order requests (synthetic)
const ORDER_ID = '0190a0b0-0000-7000-8000-0000000002a1';
const orderLines = [
  {
    lineId: '0190a0b0-0000-7000-8000-0000000002b1',
    productId: IDS.product,
    skuId: SKU2,
    productName: { en: 'Classic Cotton T-Shirt', km: 'អាវយឺតកប្បាស' },
    variantLabel: { en: 'M / Black', km: 'M / ខ្មៅ' },
    quantity: 2,
    unitPrice: khr('48000'),
    lineTotal: khr('96000'),
  },
  {
    lineId: '0190a0b0-0000-7000-8000-0000000002b2',
    productId: IDS.product2,
    skuId: '0190a0b0-0000-7000-8000-0000000001a4',
    productName: { en: 'Woven Palm Basket', km: 'កន្ត្រកស្លឹកត្នោត' },
    quantity: 1,
    unitPrice: khr('20000'),
    lineTotal: khr('20000'),
  },
];
export const orderFixtures = {
  quote: {
    storeName: 'Sokha Crafts',
    currency: 'KHR',
    items: orderLines.map((l) => ({ ...l, purchasable: true })),
    merchandiseTotal: khr('116000'),
    itemCount: 3,
    fulfillmentOptions: [
      { method: 'PICKUP', paymentMethods: ['CASH_ON_PICKUP'] },
      { method: 'DELIVERY_BY_APP', paymentMethods: ['CASH_ON_DELIVERY'] },
      { method: 'DELIVERY_BY_STORE', paymentMethods: ['CASH_ON_DELIVERY'] },
    ],
    pickup: { location: 'Stall 14, Old Market, Siem Reap', instructions: 'Ask for Sokha at the blue stall.' },
    policyVersionId: '0190a0b0-0000-7000-8000-0000000002c1',
    savedContact: { contactName: 'Dara Synthetic', contactPhone: '012 345 678' },
    confirmationHours: 24,
    blockers: [],
    warnings: [],
  },
  order: {
    orderId: ORDER_ID,
    reference: 'TC-7KQ4M2XP',
    status: 'PENDING_CONFIRMATION',
    storeName: 'Sokha Crafts',
    lines: orderLines,
    merchandiseTotal: khr('116000'),
    deliveryFeeStatus: 'PENDING',
    itemCount: 3,
    fulfillment: {
      method: 'DELIVERY_BY_STORE',
      deliveryAddress: 'House 12, Street 60, Svay Dangkum, Siem Reap',
      deliveryInstructions: 'Call when you arrive.',
    },
    paymentMethod: 'CASH_ON_DELIVERY',
    contactName: 'Dara Synthetic',
    contactPhone: '012 345 678',
    confirmationDeadline: '2026-12-25T03:00:00Z',
    createdAt: '2026-12-24T03:00:00Z',
    cancellable: true,
    history: [{ status: 'PENDING_CONFIRMATION', at: '2026-12-24T03:00:00Z', actor: 'CUSTOMER' }],
  },
};
// PROMPT-016B: the seller's view carries the actions the server allows and the order version; a second
// delivery order waits for the customer's answer to a revised delivery fee (version 1 replaced by 2).
const QUOTED_ID = '0190a0b0-0000-7000-8000-0000000002a2';
const quotedOrder = {
  ...orderFixtures.order,
  orderId: QUOTED_ID,
  reference: 'TC-9QT2R5VW',
  status: 'AWAITING_ACCEPTANCE',
  deliveryFeeStatus: 'QUOTED',
  deliveryFee: khr('6000'),
  total: khr('122000'),
  quoteExpiresAt: '2026-12-24T06:00:00Z',
  cancellable: false,
  quotes: [
    {
      version: 1,
      status: 'SUPERSEDED',
      merchandiseTotal: khr('116000'),
      deliveryFee: khr('8000'),
      total: khr('124000'),
      issuedAt: '2026-12-24T03:30:00Z',
      expiresAt: '2026-12-24T05:30:00Z',
    },
    {
      version: 2,
      status: 'OPEN',
      merchandiseTotal: khr('116000'),
      deliveryFee: khr('6000'),
      total: khr('122000'),
      estimate: 'Today before 17:00',
      issuedAt: '2026-12-24T04:00:00Z',
      expiresAt: '2026-12-24T06:00:00Z',
    },
  ],
  history: [
    { status: 'PENDING_CONFIRMATION', at: '2026-12-24T03:00:00Z', actor: 'CUSTOMER' },
    { status: 'AWAITING_ACCEPTANCE', at: '2026-12-24T03:30:00Z', actor: 'SELLER' },
  ],
};
export const sellerOrderFixtures = {
  pending: { ...orderFixtures.order, allowedActions: ['QUOTE', 'REJECT'], version: 1, quotes: [] },
  quoted: { ...quotedOrder, allowedActions: ['REVISE_QUOTE', 'REJECT'], version: 3 },
};
// PROMPT-017 (focused visual check): a completed pickup order with a return and a refund, a confirmed
// order with a cancellation request and a cash shortfall, and the administrator escalation queue.
const AFTER_ID = '0190a0b0-0000-7000-8000-0000000002a3';
const CANCEL_ID = '0190a0b0-0000-7000-8000-0000000002a4';
const shirtLine = orderLines[0] as (typeof orderLines)[number];
const pickupLines = [shirtLine];
const completedOrder = {
  ...orderFixtures.order,
  orderId: AFTER_ID,
  reference: 'TC-4RF7NB2Q',
  status: 'COMPLETED',
  lines: pickupLines,
  merchandiseTotal: khr('96000'),
  total: khr('96000'),
  itemCount: 2,
  deliveryFeeStatus: 'NOT_APPLICABLE',
  fulfillment: { method: 'PICKUP', pickupLocation: 'Stall 14, Old Market, Siem Reap' },
  paymentMethod: 'CASH_ON_PICKUP',
  payment: {
    // The seller recorded the only refund (one returned shirt) as paid: nothing is owed any more.
    status: 'PARTIALLY_REFUNDED',
    method: 'CASH_ON_PICKUP',
    amountDue: khr('96000'),
    cashReceived: khr('96000'),
  },
  completedAt: '2026-12-22T09:00:00Z',
  cancellable: false,
  returnEligibility: {
    eligible: false,
    notEligibleReason: 'OPEN_REQUEST',
    eligibleUntil: '2026-12-29T17:00:00Z',
  },
  returnRequests: [
    {
      returnId: '0190a0b0-0000-7000-8000-0000000002d1',
      orderId: AFTER_ID,
      orderReference: 'TC-4RF7NB2Q',
      kind: 'RETURN',
      status: 'RESOLVED',
      reasonCode: 'DEFECTIVE',
      resolution: 'REFUND',
      resolvedAt: '2026-12-23T09:00:00Z',
      basis: 'STANDARD_RULES',
      note: 'The seam is torn on one shirt.',
      eligibleUntil: '2026-12-29T17:00:00Z',
      items: [
        {
          lineId: shirtLine.lineId,
          productName: shirtLine.productName,
          variantLabel: shirtLine.variantLabel,
          quantity: 1,
          receivedQuantity: 1,
          sellableQuantity: 0,
          notSellableQuantity: 1,
        },
      ],
      createdAt: '2026-12-23T02:00:00Z',
      decidedAt: '2026-12-23T03:00:00Z',
      receivedAt: '2026-12-23T08:00:00Z',
      inspectedAt: '2026-12-23T08:30:00Z',
      allowedActions: [] as string[],
    },
  ],
  refunds: [
    {
      refundId: '0190a0b0-0000-7000-8000-0000000002e1',
      orderId: AFTER_ID,
      orderReference: 'TC-4RF7NB2Q',
      reason: 'RETURN',
      status: 'COMPLETED',
      amount: khr('48000'),
      merchandiseAmount: khr('48000'),
      deliveryFeeAmount: khr('0'),
      refundedAmount: khr('48000'),
      method: 'BANK_TRANSFER',
      reference: 'SYN-RF-0042',
      refundedOn: '2026-12-24',
      createdAt: '2026-12-23T09:00:00Z',
      acknowledgeDueAt: '2026-12-24T09:00:00Z',
      overdue: false,
      completedAt: '2026-12-24T04:00:00Z',
      disputeOpen: false,
      sellerReported: true,
      allowedActions: ['ACKNOWLEDGE_RECEIPT', 'DISPUTE'],
    },
  ],
};
const cancellationOrder = {
  ...orderFixtures.order,
  orderId: CANCEL_ID,
  reference: 'TC-6PW3KD8M',
  status: 'CONFIRMED',
  deliveryFeeStatus: 'ACCEPTED',
  deliveryFee: khr('6000'),
  total: khr('122000'),
  cancellable: false,
  payment: {
    status: 'CASH_COLLECTED',
    method: 'CASH_ON_DELIVERY',
    amountDue: khr('122000'),
    cashReceived: khr('120000'),
    cashDifference: khr('-2000'),
    cashOutstanding: khr('2000'),
  },
  mayRequestCancellation: false,
  cancellationRequest: {
    requestId: '0190a0b0-0000-7000-8000-0000000002f1',
    orderId: CANCEL_ID,
    orderReference: 'TC-6PW3KD8M',
    status: 'SUBMITTED',
    reasonCode: 'FOUND_ELSEWHERE',
    createdAt: '2026-12-24T05:00:00Z',
  },
  returnRequests: [],
  refunds: [],
};
// PROMPT-017.1 focused visual fixtures (synthetic): an open exchange proposal, its replacement order, a seller view
// with a pending correction and excess cash still owed, the holiday calendar and a correction review case.
const EXCH_ID = '0190a0b0-0000-7000-8000-0000000002a5';
const REPL_ID = '0190a0b0-0000-7000-8000-0000000002a6';
const exchangeRequest = {
  ...completedOrder.returnRequests[0],
  returnId: '0190a0b0-0000-7000-8000-0000000002d2',
  orderId: EXCH_ID,
  orderReference: 'TC-8XK2M4PA',
  kind: 'EXCHANGE',
  status: 'INSPECTED',
  reasonCode: 'CHANGED_MIND',
  basis: 'VOLUNTARY',
  note: 'A bigger size, please.',
  resolution: undefined,
  resolvedAt: undefined,
  items: [
    {
      lineId: shirtLine.lineId,
      productName: shirtLine.productName,
      variantLabel: shirtLine.variantLabel,
      quantity: 1,
      receivedQuantity: 1,
      sellableQuantity: 1,
      notSellableQuantity: 0,
    },
  ],
};
const openProposal = {
  proposalId: '0190a0b0-0000-7000-8000-0000000002b1',
  number: 1,
  status: 'OPEN',
  items: [
    {
      skuId: '0190a0b0-0000-7000-8000-0000000002b9',
      productName: shirtLine.productName,
      variantLabel: { en: 'L / Indigo', km: 'L / ខៀវចាស់' },
      quantity: 1,
      unitPrice: khr('52000'),
      lineTotal: khr('52000'),
    },
  ],
  creditValue: khr('48000'),
  replacementValue: khr('52000'),
  deliveryFee: khr('0'),
  additionalPayment: khr('4000'),
  refundDifference: khr('0'),
  fulfillmentMethod: 'PICKUP',
  paymentMethods: ['KHQR', 'CASH_ON_PICKUP'],
  issuedAt: '2026-12-25T03:00:00Z',
  expiresAt: '2026-12-25T05:00:00Z',
  allowedActions: ['ACCEPT', 'DECLINE'],
};
const exchangeOrder = {
  ...completedOrder,
  orderId: EXCH_ID,
  reference: 'TC-8XK2M4PA',
  payment: {
    status: 'CASH_COLLECTED',
    method: 'CASH_ON_PICKUP',
    amountDue: khr('96000'),
    cashReceived: khr('96000'),
  },
  returnRequests: [{ ...exchangeRequest, proposals: [openProposal] }],
  refunds: [],
};
const replacementOrder = {
  ...completedOrder,
  orderId: REPL_ID,
  reference: 'TC-3HB7QW5N',
  status: 'CONFIRMED',
  orderKind: 'REPLACEMENT',
  originOrderReference: 'TC-8XK2M4PA',
  originOrderId: EXCH_ID,
  exchangeCredit: khr('52000'),
  lines: [
    {
      ...shirtLine,
      lineId: '0190a0b0-0000-7000-8000-0000000002b8',
      variantLabel: { en: 'L / Indigo', km: 'L / ខៀវចាស់' },
      quantity: 1,
      unitPrice: khr('52000'),
      lineTotal: khr('52000'),
    },
  ],
  itemCount: 1,
  merchandiseTotal: khr('52000'),
  total: khr('0'),
  completedAt: undefined,
  returnEligibility: { eligible: false, notEligibleReason: 'REPLACEMENT_ORDER' },
  payment: { status: 'NOT_REQUIRED', method: 'CASH_ON_PICKUP', amountDue: khr('0') },
  returnRequests: [],
  refunds: [],
};
const sellerExchangeOrder = {
  ...exchangeOrder,
  version: 12,
  allowedActions: [] as string[],
  payment: {
    status: 'CASH_COLLECTED',
    method: 'CASH_ON_PICKUP',
    amountDue: khr('96000'),
    cashReceived: khr('98000'),
    cashExcessOwed: khr('2000'),
  },
  returnRequests: [
    { ...exchangeRequest, proposals: [{ ...openProposal, allowedActions: undefined }], allowedActions: [] },
  ],
  refunds: [
    {
      ...completedOrder.refunds[0],
      refundId: '0190a0b0-0000-7000-8000-0000000002e2',
      orderId: EXCH_ID,
      orderReference: 'TC-8XK2M4PA',
      reason: 'CASH_EXCESS',
      status: 'REQUIRED',
      amount: khr('2000'),
      merchandiseAmount: undefined,
      deliveryFeeAmount: undefined,
      refundedAmount: undefined,
      method: undefined,
      reference: undefined,
      refundedOn: undefined,
      completedAt: undefined,
      initiateDueAt: '2027-01-04T09:00:00Z',
      calendarYearConfigured: false,
      initiateCalendarVersion: 0,
      pendingCorrection: {
        correctionId: '0190a0b0-0000-7000-8000-0000000002c1',
        kind: 'REFUND_OBLIGATION',
        status: 'PENDING',
        refundId: '0190a0b0-0000-7000-8000-0000000002e2',
        originalAmount: khr('2000'),
        proposedAmount: khr('0'),
        reason: 'The excess was handed back at the stall the same day.',
        requestedAt: '2026-12-25T04:00:00Z',
      },
      allowedActions: [] as string[],
    },
  ],
  pendingCorrection: {
    correctionId: '0190a0b0-0000-7000-8000-0000000002c1',
    kind: 'REFUND_OBLIGATION',
    status: 'PENDING',
    refundId: '0190a0b0-0000-7000-8000-0000000002e2',
    originalAmount: khr('2000'),
    proposedAmount: khr('0'),
    reason: 'The excess was handed back at the stall the same day.',
    requestedAt: '2026-12-25T04:00:00Z',
  },
};
const CORR_CASE = '0190a0b0-0000-7000-8000-000000000303';
const correctionCaseSummary = {
  escalationId: CORR_CASE,
  kind: 'FINANCIAL_CORRECTION',
  status: 'OPEN',
  reasonCode: 'SELLER_PROPOSAL',
  storeId: IDS.store,
  storeName: 'Sokha Crafts',
  orderId: EXCH_ID,
  orderReference: 'TC-8XK2M4PA',
  orderStatus: 'COMPLETED',
  paymentStatus: 'CASH_COLLECTED',
  sellerRestriction: 'ACTIVE',
  openedAt: '2026-12-25T04:00:00Z',
};
export const exchangeFixtures = {
  customerExchange: exchangeOrder,
  customerReplacement: replacementOrder,
  sellerExchange: sellerExchangeOrder,
  holidays: {
    year: 2026,
    configured: false,
    version: 0,
    calendarVersion: 3,
    warning: 'YEAR_NOT_CONFIGURED',
    holidays: [
      {
        holidayId: '0190a0b0-0000-7000-8000-000000000401',
        date: '2026-04-14',
        nameEn: 'Synthetic New Year holiday',
        nameKm: 'ថ្ងៃឈប់សម្រាកសាកល្បង',
        sourceReference: 'Synthetic test source (not an official calendar)',
        calendarVersion: 1,
        createdAt: '2026-12-20T02:00:00Z',
      },
      {
        holidayId: '0190a0b0-0000-7000-8000-000000000402',
        date: '2026-04-15',
        nameEn: 'Synthetic New Year holiday (2)',
        sourceReference: 'Synthetic test source (not an official calendar)',
        calendarVersion: 2,
        createdAt: '2026-12-20T02:01:00Z',
      },
    ],
  },
  correctionQueue: { items: [correctionCaseSummary] },
  correctionCase: {
    ...correctionCaseSummary,
    version: 1,
    paymentMethod: 'CASH_ON_PICKUP',
    orderTotal: khr('96000'),
    cashReceived: khr('98000'),
    refunds: sellerExchangeOrder.refunds,
    history: [],
    notes: [],
    correction: {
      correctionId: '0190a0b0-0000-7000-8000-0000000002c1',
      kind: 'REFUND_OBLIGATION',
      status: 'PENDING',
      originalAmount: khr('2000'),
      proposedAmount: khr('0'),
      differenceBefore: khr('2000'),
      differenceAfter: khr('0'),
      refund: sellerExchangeOrder.refunds[0],
      reason: 'The excess was handed back at the stall the same day.',
      requestedAt: '2026-12-25T04:00:00Z',
    },
    allowedActions: ['ACKNOWLEDGE', 'NOTE', 'APPROVE_CORRECTION', 'REJECT_CORRECTION'],
  },
};
export const aftersalesFixtures = {
  customerCompleted: completedOrder,
  sellerCompleted: {
    ...completedOrder,
    version: 9,
    allowedActions: [] as string[],
    // The seller's side before resolving the return; an excess of cash is still owed to the customer.
    payment: {
      status: 'CASH_COLLECTED',
      method: 'CASH_ON_PICKUP',
      amountDue: khr('96000'),
      cashReceived: khr('96000'),
      refundObligation: { amount: khr('2000'), reason: 'CASH_EXCESS', createdAt: '2026-12-22T09:00:00Z' },
    },
    returnRequests: [
      {
        ...completedOrder.returnRequests[0],
        status: 'INSPECTED',
        resolution: undefined,
        resolvedAt: undefined,
        allowedActions: ['RESOLVE'],
      },
    ],
    refunds: [
      {
        ...completedOrder.refunds[0],
        reason: 'CASH_EXCESS',
        amount: khr('2000'),
        merchandiseAmount: undefined,
        deliveryFeeAmount: undefined,
        status: 'REQUIRED',
        refundedAmount: undefined,
        method: undefined,
        reference: undefined,
        refundedOn: undefined,
        completedAt: undefined,
        overdue: true,
        allowedActions: ['ACKNOWLEDGE', 'INITIATE'],
      },
    ],
  },
  sellerCancellation: {
    ...cancellationOrder,
    version: 6,
    escalated: true,
    allowedActions: ['APPROVE_CANCELLATION', 'DECLINE_CANCELLATION', 'RECORD_CASH_ADJUSTMENT'],
  },
  escalations: {
    items: [
      {
        escalationId: '0190a0b0-0000-7000-8000-000000000301',
        kind: 'PAYMENT_RECONCILIATION',
        status: 'OPEN',
        reasonCode: 'CUSTOMER_REPORT_UNDECIDED',
        storeId: IDS.store,
        storeName: 'Sokha Crafts',
        orderId: QUOTED_ID,
        orderReference: 'TC-9QT2R5VW',
        orderStatus: 'CONFIRMED',
        paymentStatus: 'RECONCILIATION_ESCALATED',
        sellerRestriction: 'ACTIVE',
        openedAt: '2026-12-24T07:00:00Z',
        stockHoldDeadline: '2026-12-26T03:30:00Z',
      },
      {
        escalationId: '0190a0b0-0000-7000-8000-000000000302',
        kind: 'CASH_DIFFERENCE',
        status: 'ACKNOWLEDGED',
        reasonCode: 'CUSTOMER_REFUSED',
        storeId: IDS.store2,
        storeName: 'Riel Market',
        orderId: CANCEL_ID,
        orderReference: 'TC-6PW3KD8M',
        orderStatus: 'CONFIRMED',
        paymentStatus: 'CASH_COLLECTED',
        sellerRestriction: 'RESTRICTED',
        openedAt: '2026-12-24T08:00:00Z',
      },
    ],
  },
};
const orderSummary = {
  orderId: ORDER_ID,
  reference: 'TC-7KQ4M2XP',
  status: 'PENDING_CONFIRMATION',
  merchandiseTotal: khr('116000'),
  fulfillmentMethod: 'DELIVERY_BY_STORE',
  itemCount: 3,
  contactName: 'Dara Synthetic',
  createdAt: '2026-12-24T03:00:00Z',
  confirmationDeadline: '2026-12-25T03:00:00Z',
};
const orderPages = {
  customer: {
    items: [
      orderSummary,
      {
        ...orderSummary,
        orderId: 'o2',
        reference: 'TC-3HB8N5RW',
        status: 'CANCELLED',
        fulfillmentMethod: 'PICKUP',
        itemCount: 1,
        merchandiseTotal: khr('20000'),
      },
    ],
    nextCursor: null,
  },
  seller: {
    items: [
      orderSummary,
      {
        ...orderSummary,
        orderId: 'o2',
        reference: 'TC-3HB8N5RW',
        status: 'EXPIRED',
        fulfillmentMethod: 'PICKUP',
        itemCount: 1,
        merchandiseTotal: khr('20000'),
        contactName: 'Vanna Synthetic',
      },
    ],
    nextCursor: null,
    pendingCount: 1,
  },
};

// ---------------------------------------------------------------- IM3 catalog and inventory (synthetic)
const media = (id: string) => `/api/v1${S}/media/${id}`;
const variant = (
  n: number,
  size: string,
  color: { en: string; km: string },
  available: number,
  extra = {},
) => ({
  variantId: `0190a0b0-0000-7000-8000-00000000010${n}`,
  skuId: `0190a0b0-0000-7000-8000-00000000010${n}`,
  skuCode: `TEE-${size}-${color.en.slice(0, 3).toUpperCase()}`,
  attributeValues: [{ en: size }, color],
  active: true,
  onHand: available,
  reserved: 0,
  available,
  version: 1,
  ...extra,
});
const BLACK = { en: 'Black', km: 'ខ្មៅ' };
const WHITE = { en: 'White', km: 'ស' };
const tee = {
  productId: IDS.product,
  type: 'VARIABLE',
  status: 'ACTIVE',
  moderationHidden: false,
  name: { en: 'Cotton T-shirt', km: 'អាវយឺតកប្បាស' },
  description: { en: 'Soft cotton T-shirt woven in Siem Reap.', km: 'អាវយឺតកប្បាសទន់ ត្បាញនៅសៀមរាប។' },
  categoryId: IDS.category2,
  basePrice: khr('50000'),
  costPrice: khr('24000'),
  attributes: [
    { name: { en: 'Size', km: 'ទំហំ' }, values: [{ en: 'S' }, { en: 'M' }, { en: 'L' }] },
    { name: { en: 'Color', km: 'ពណ៌' }, values: [BLACK, WHITE] },
  ],
  variants: [
    variant(1, 'S', BLACK, 12),
    variant(2, 'M', BLACK, 3, { price: khr('52000') }),
    variant(3, 'L', WHITE, 0, { active: false }),
  ],
  images: [
    {
      mediaId: IDS.image1,
      url: media(IDS.image1),
      thumbnailUrl: media(IDS.image1),
      width: 400,
      height: 400,
      position: 0,
      variantSkuIds: [],
    },
    {
      mediaId: IDS.image2,
      url: media(IDS.image2),
      thumbnailUrl: media(IDS.image2),
      width: 400,
      height: 400,
      position: 1,
      variantSkuIds: [],
    },
  ],
  availableQuantity: 15,
  availability: 'LOW_STOCK',
  createdAt: FIXED,
  version: 4,
};
const products = [
  tee,
  {
    ...tee,
    productId: IDS.product2,
    type: 'SIMPLE',
    status: 'DRAFT',
    name: { en: 'Palm sugar, 500 g', km: 'ស្ករត្នោត ៥០០ ក្រាម' },
    basePrice: khr('15000'),
    attributes: [],
    variants: [{ ...variant(4, 'X', BLACK, 0), skuCode: 'SKU-7KQ2M9PA', attributeValues: [] }],
    images: [],
    availableQuantity: 0,
    availability: 'OUT_OF_STOCK',
  },
  {
    ...tee,
    productId: IDS.product3,
    type: 'SIMPLE',
    status: 'HIDDEN',
    name: { en: 'Handwoven silk scarf with a very long descriptive product name', km: 'កន្សែងសូត្រត្បាញដោយដៃ' },
    basePrice: khr('5000000'),
    attributes: [],
    variants: [{ ...variant(5, 'X', BLACK, 40), skuCode: 'SCARF-SILK-RED', attributeValues: [] }],
    images: [{ ...tee.images[1], position: 0 }],
    availableQuantity: 40,
    availability: 'IN_STOCK',
  },
];
export const balances = [
  ...tee.variants.map((v) => ({
    skuId: v.skuId,
    skuCode: v.skuCode,
    productId: IDS.product,
    productName: tee.name,
    attributeValues: v.attributeValues,
    productStatus: 'ACTIVE',
    onHand: v.onHand,
    reserved: v.reserved,
    available: v.available,
    effectiveThreshold: 5,
    availability: v.available === 0 ? 'OUT_OF_STOCK' : v.available <= 5 ? 'LOW_STOCK' : 'IN_STOCK',
    version: 2,
  })),
  {
    skuId: '0190a0b0-0000-7000-8000-000000000105',
    skuCode: 'SCARF-SILK-RED',
    productId: IDS.product3,
    productName: products[2]?.name,
    attributeValues: [],
    productStatus: 'HIDDEN',
    onHand: 42,
    reserved: 2,
    available: 40,
    lowStockThreshold: 10,
    effectiveThreshold: 10,
    availability: 'IN_STOCK',
    version: 7,
  },
];
const movement = (n: number, type: string, delta: string, after: number, reason?: string) => ({
  movementId: `0190a0b0-0000-7000-8000-00000000020${n}`,
  skuId: tee.variants[0]?.skuId,
  skuCode: 'TEE-S-BLA',
  type,
  onHandDelta: delta,
  reservedDelta: '0',
  onHandAfter: after,
  reservedAfter: 0,
  actorType: 'SELLER',
  ...(reason ? { reason } : {}),
  occurredAt: FIXED,
});

function routesFor(v: Variant): Record<string, unknown> {
  const sellerState =
    v.seller === 'anonymous'
      ? { state: 'ANONYMOUS', csrfToken: 'fixture-csrf' }
      : v.seller === 'locked'
        ? { state: 'LOCKED', username: 'sokha.crafts', csrfToken: 'fixture-csrf' }
        : sellerActive;
  const adminState =
    v.admin === 'anonymous'
      ? { state: 'ANONYMOUS', csrfToken: 'fixture-csrf' }
      : v.admin === 'mfa'
        ? {
            state: 'MFA_REQUIRED',
            username: 'ops.fixture',
            csrfToken: 'fixture-csrf',
            challengeExpiresAt: FUTURE,
          }
        : v.admin === 'enrolment'
          ? { state: 'MFA_ENROLMENT_REQUIRED', username: 'ops.fixture', csrfToken: 'fixture-csrf' }
          : adminActive;
  return {
    'GET /public/platform-status': { maintenanceScheduled: false },
    'GET /seller/auth/session': sellerState,
    'GET /seller/account': account,
    'GET /seller/auth/sessions': {
      items: [
        {
          sessionId: 's1',
          createdAt: FIXED,
          lastActivityAt: FIXED,
          remembered: true,
          current: true,
          deviceLabel: 'Chrome on macOS',
        },
        {
          sessionId: 's2',
          createdAt: FIXED,
          lastActivityAt: FIXED,
          remembered: false,
          current: false,
          deviceLabel: 'Telegram Desktop',
        },
      ],
    },
    'GET /seller/telegram-link': { linked: false },
    'GET /seller/quotas': { stores: { counted: 2, limit: 3, overrideApplied: false } },
    'GET /seller/stores': {
      items: [
        { storeId: IDS.store, name: 'Sokha Crafts', slug: 'sokha-crafts', status: 'DRAFT', counted: true },
        {
          storeId: IDS.store2,
          name: 'Riel Market — Fresh Produce and Household Goods',
          slug: 'riel-market',
          status: 'PAUSED',
          counted: true,
        },
      ],
    },
    [`GET ${S}`]: store,
    [`GET /seller/stores/${IDS.store2}`]: {
      ...store,
      storeId: IDS.store2,
      name: 'Riel Market',
      slug: 'riel-market',
      status: 'PAUSED',
    },
    [`GET ${S}/payment-settings`]: payments,
    [`GET ${S}/fulfillment-settings`]: {
      deliveryEnabled: true,
      deliveryByAppEnabled: true,
      deliveryByStoreEnabled: false,
      pickupEnabled: true,
      zones,
      pickup: { enabled: true, location: 'Old Market, Siem Reap', collectionPeriodHours: 48 },
      version: 2,
    },
    [`GET ${S}/policies`]: { items: [returnChoice, policy] },
    [`GET ${S}/platform-policies`]: platformPolicies,
    [`GET ${S}/publication-checklist`]: checklist,
    'GET /seller/attribute-templates': {
      items: [
        {
          templateId: 't1',
          code: 'FASHION_SIZE',
          name: { en: 'Size', km: 'ទំហំ' },
          values: [{ en: 'S' }, { en: 'M' }, { en: 'L' }],
        },
        { templateId: 't2', code: 'COLOR', name: { en: 'Color', km: 'ពណ៌' }, values: [BLACK, WHITE] },
      ],
    },
    [`GET ${S}/categories`]: {
      items: [
        {
          categoryId: IDS.category,
          name: { en: 'Clothing', km: 'សម្លៀកបំពាក់' },
          position: 0,
          productCount: 2,
          version: 1,
        },
        {
          categoryId: IDS.category2,
          parentId: IDS.category,
          name: { en: 'T-shirts', km: 'អាវយឺត' },
          position: 0,
          productCount: 1,
          version: 1,
        },
        {
          categoryId: 'c9',
          name: { en: 'Food and drinks', km: 'អាហារ និងភេសជ្ជៈ' },
          position: 1,
          productCount: 0,
          version: 1,
        },
      ],
    },
    [`GET ${S}/products`]: { items: products, total: 3, nextCursor: null },
    [`GET ${S}/products/${IDS.product}`]: tee,
    [`GET ${S}/inventory`]: { items: balances, nextCursor: null },
    [`GET ${S}/inventory/movements`]: {
      items: [
        movement(3, 'EXTERNAL_SALE', '-2', 12),
        movement(2, 'RESTOCK', '+4', 14, 'Supplier delivery'),
        movement(1, 'INITIAL_STOCK', '+10', 10),
      ],
      nextCursor: null,
    },
    [`GET ${S}/inventory/low-stock-settings`]: {
      defaultThreshold: 5,
      perSku: [],
      quantityDisplay: 'STATE',
      soldOutDisplay: 'SHOW',
      version: 1,
    },
    [`GET ${S}/disclosures`]: {
      publicSellerName: 'Sokha Crafts',
      showRegistration: false,
      sections: [
        { code: 'SELLER_IDENTITY', state: 'COMPLETE' },
        { code: 'SUPPORT_CONTACT', state: 'COMPLETE' },
        { code: 'DELIVERY_PICKUP', state: 'COMPLETE' },
        { code: 'PAYMENT_METHODS', state: 'COMPLETE' },
        { code: 'RETURN_POLICY', state: 'COMPLETE' },
        { code: 'PLATFORM_POLICIES', state: 'INCOMPLETE' },
        { code: 'BUSINESS_REGISTRATION', state: 'NOT_APPLICABLE', blockedBy: 'OI-019' },
      ],
      complete: false,
      legalStatus: 'INCOMPLETE',
      version: 1,
    },
    'GET /seller/business-profile': {
      sellerType: 'INDIVIDUAL',
      legalName: 'Synthetic Seller',
      complete: true,
      registrationRequired: false,
      addressRequired: false,
      telegramVerified: true,
      phoneVerified: true,
      phoneMasked: '+855•••123',
      updatedAt: FIXED,
      version: 1,
    },
    'GET /admin/auth/session': adminState,
    'POST /admin/auth/mfa-enrolment': {
      otpauthUri: 'otpauth://totp/TeleCart:ops.fixture?secret=JBSWY3DPEHPK3PXP&issuer=TeleCart',
      expiresAt: FUTURE,
    },
    'GET /admin/verification-submissions': { items: [submission] },
    [`GET /admin/verification-submissions/${IDS.submission}`]: submission,
    'GET /admin/sellers': {
      items: [
        adminSeller,
        { ...adminSeller, sellerId: 'x2', username: 'riel.market', verification: 'APPROVED', storeCount: 1 },
      ],
    },
    'GET /admin/stores': {
      items: [
        adminStore,
        { ...adminStore, storeId: IDS.store2, name: 'Riel Market', slug: 'riel-market', status: 'SUSPENDED' },
      ],
    },
    [`GET /admin/stores/${IDS.store}`]: adminStore,
    'GET /admin/payment-configuration-reviews': { items: [review] },
    [`GET /admin/payment-configuration-reviews/${IDS.review}`]: reviewDetail,
    'GET /public/stores/sokha-crafts': publicStore,
    'GET /public/stores/sokha-crafts/policies': publicPolicies,
    'GET /public/stores/sokha-crafts/categories': publicCatalog.categories,
    'GET /public/stores/sokha-crafts/products': publicCatalog.products,
    [`GET /public/stores/sokha-crafts/products/${IDS.product}`]: publicCatalog.product,
    'GET /public/platform-policies': publicCatalog.platformPolicies,
    'GET /customer/stores/sokha-crafts/cart': publicCatalog.cart,
    'POST /customer/stores/sokha-crafts/checkout/quotes': orderFixtures.quote,
    'GET /customer/stores/sokha-crafts/orders': orderPages.customer,
    'GET /customer/stores/sokha-crafts/orders/TC-7KQ4M2XP': orderFixtures.order,
    'GET /customer/stores/sokha-crafts/orders/TC-9QT2R5VW': quotedOrder,
    [`GET ${S}/orders`]: orderPages.seller,
    [`GET ${S}/orders/${ORDER_ID}`]: sellerOrderFixtures.pending,
    [`GET ${S}/orders/${QUOTED_ID}`]: sellerOrderFixtures.quoted,
    'GET /customer/stores/sokha-crafts/orders/TC-4RF7NB2Q': aftersalesFixtures.customerCompleted,
    'GET /customer/stores/sokha-crafts/orders/TC-6PW3KD8M': cancellationOrder,
    [`GET ${S}/orders/${AFTER_ID}`]: aftersalesFixtures.sellerCompleted,
    [`GET ${S}/orders/${CANCEL_ID}`]: aftersalesFixtures.sellerCancellation,
    'GET /admin/payment-reconciliation-escalations':
      v.adminQueue === 'corrections' ? exchangeFixtures.correctionQueue : aftersalesFixtures.escalations,
    [`GET /admin/payment-reconciliation-escalations/${CORR_CASE}`]: exchangeFixtures.correctionCase,
    'GET /admin/public-holidays': exchangeFixtures.holidays,
    'GET /customer/stores/sokha-crafts/orders/TC-8XK2M4PA': exchangeFixtures.customerExchange,
    'GET /customer/stores/sokha-crafts/orders/TC-3HB7QW5N': exchangeFixtures.customerReplacement,
    [`GET ${S}/orders/${EXCH_ID}`]: exchangeFixtures.sellerExchange,
  };
}

const IMAGES: Record<string, Buffer> = {
  [IDS.logo]: LOGO,
  [IDS.banner]: BANNER,
  [IDS.khqr]: KHQR,
  [IDS.image1]: SHIRT,
  [IDS.image2]: SHIRT_BACK,
};

const customerSession = {
  accessToken: 'synthetic-token',
  expiresAt: FUTURE,
  customer: { customerId: 'c1', displayName: 'Sokha', language: 'en' },
};

/**
 * A stubbed Telegram client with Telegram's default theme colours, including the hint and link colours
 * that fail AA (D-03), so the contrast checks prove that TeleCart does not use them.
 */
async function stubTelegram(page: Page) {
  await page.addInitScript(() => {
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    const themeParams = dark
      ? { bg_color: '#212121', secondary_bg_color: '#181818', text_color: '#ffffff', hint_color: '#707579' }
      : { bg_color: '#ffffff', secondary_bg_color: '#f4f4f5', text_color: '#000000', hint_color: '#999999' };
    // Telegram's script sets these variables on <html>, which does not exist yet at this point.
    document.addEventListener('readystatechange', () => {
      const style = document.documentElement.style;
      style.setProperty('--tg-theme-hint-color', themeParams.hint_color);
      style.setProperty('--tg-theme-link-color', '#2481cc');
      style.setProperty('--tg-content-safe-area-inset-top', '12px');
    });
    Object.assign(window, {
      Telegram: {
        WebApp: {
          initData: 'auth_date=1&hash=synthetic',
          initDataUnsafe: {},
          platform: 'android',
          version: '8.0',
          isVersionAtLeast: () => true,
          colorScheme: dark ? 'dark' : 'light',
          themeParams: { ...themeParams, link_color: '#2481cc' },
          close: () => undefined,
        },
      },
    });
  });
}

/** Seller Mini App answers (synthetic): sign-in, account identity and an existing store. */
function sellerAppAnswer(state: NonNullable<Variant['sellerApp']>, method: string, path: string) {
  const ok = (status: number, body: unknown) => ({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
  if (method === 'POST' && path === '/seller/telegram-auth/sessions') {
    if (state === 'expired') {
      return {
        status: 401,
        contentType: 'application/problem+json',
        body: JSON.stringify({
          type: 'urn:x',
          title: 'Unauthorized',
          status: 401,
          code: 'TELEGRAM_INIT_DATA_REPLAYED',
        }),
      };
    }
    return state === 'not-linked'
      ? ok(200, {
          state: 'NOT_LINKED',
          enrolmentTicket: 'synthetic-ticket',
          enrolmentTicketExpiresAt: FUTURE,
        })
      : ok(201, {
          state: 'SIGNED_IN',
          accessToken: 'synthetic-seller-app-token',
          expiresAt: FUTURE,
          idleTimeoutSeconds: 1800,
          sellerId: 'seller-fixture',
        });
  }
  if (method === 'GET' && path === '/seller/account/identity') {
    return ok(200, {
      sellerId: 'seller-fixture',
      username: 'sokha.crafts',
      passwordSet: true,
      recoveryEmailMasked: 's***@example.test',
      recoveryEmailVerified: false,
      restriction: 'NONE',
      verificationStatus: 'PENDING_REVIEW',
      telegramVerified: true,
      phoneVerified: true,
    });
  }
  if (method === 'GET' && path === '/seller/account/telegram-sign-in') {
    return ok(200, {
      linked: true,
      linkedAt: FIXED,
      linkedVia: 'REGISTRATION',
      passwordSet: true,
      recoveryEmailVerified: false,
      canUnlink: false,
      verifiedTelegram: 'SAME_AS_SIGN_IN',
    });
  }
  if (method === 'GET' && path.startsWith('/seller/store-slug-availability')) {
    return ok(200, { slug: 'sokha-crafts-2', available: true });
  }
  if (state === 'signed-in-empty' && method === 'GET' && path === '/seller/stores') {
    return ok(200, { items: [] });
  }
  if (state === 'signed-in-empty' && method === 'GET' && path === '/seller/quotas') {
    return ok(200, { stores: { counted: 0, limit: 3, overrideApplied: false } });
  }
  if (method === 'GET' && path === '/seller/stores') {
    return ok(200, {
      items: [
        { storeId: IDS.store, name: 'Sokha Crafts', slug: 'sokha-crafts', status: 'DRAFT', counted: true },
      ],
    });
  }
  return null;
}

/** Answers every API request of {@code page} from the fixtures. */
export async function stubApi(page: Page, variant: Variant) {
  const routes = routesFor(variant);
  if (variant.telegram || variant.sellerApp) await stubTelegram(page);
  if (variant.rememberedStore) {
    await page.addInitScript(
      (id) => localStorage.setItem('telecart.seller.activeStore', id),
      variant.rememberedStore,
    );
  }
  await page.route('**/api/v1/**', async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace('/api/v1', '');
    const media = path.match(/\/media\/([0-9a-f-]{36})$/);
    if (media && IMAGES[media[1] ?? '']) {
      return route.fulfill({ status: 200, contentType: 'image/png', body: IMAGES[media[1] ?? ''] });
    }
    if (variant.storeUnreachable && path.startsWith('/public/stores/'))
      return route.abort('connectionrefused');
    if (variant.sellerApp) {
      const answer = sellerAppAnswer(variant.sellerApp, request.method(), path);
      if (answer) return route.fulfill(answer);
    }
    if (path === '/customer/auth/telegram-sessions') {
      return variant.telegram === 'signed-in'
        ? route.fulfill({
            status: 201,
            contentType: 'application/json',
            body: JSON.stringify(customerSession),
          })
        : route.fulfill({
            status: 401,
            contentType: 'application/problem+json',
            body: JSON.stringify({
              type: 'urn:x',
              title: 'Unauthorized',
              status: 401,
              code: 'TELEGRAM_INIT_DATA_EXPIRED',
            }),
          });
    }
    const body = routes[`${request.method()} ${path}`];
    if (body !== undefined) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    }
    return route.fulfill({
      status: 404,
      contentType: 'application/problem+json',
      body: JSON.stringify({
        type: 'urn:x',
        title: 'Not found',
        status: 404,
        code: 'NOT_FOUND',
        correlationId: 'fixture',
      }),
    });
  });
}
