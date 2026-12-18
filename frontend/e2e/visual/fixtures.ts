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
};
const checklist = {
  ready: false,
  items: [
    { code: 'SELLER_VERIFIED', satisfied: false },
    { code: 'STORE_NAME', satisfied: true },
    { code: 'SLUG', satisfied: true },
    { code: 'CONTACT_TELEGRAM', satisfied: true },
    { code: 'ACTIVE_PRODUCT', satisfied: false, blockedBy: 'IM3' },
    { code: 'FULFILLMENT', satisfied: true },
    { code: 'PAYMENT_METHOD', satisfied: true },
    { code: 'POLICY', satisfied: true },
    { code: 'DISCLOSURES', satisfied: false, blockedBy: 'OI-019' },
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
  returnConditions: policy.returnConditions,
  contact: { telegramUsername: 'sokha_crafts' },
  deliveryZones: zones,
  pickup: { enabled: true, location: 'Old Market, Siem Reap' },
};

export type Variant = {
  seller?: 'active' | 'anonymous' | 'locked';
  admin?: 'active' | 'anonymous' | 'mfa' | 'enrolment';
};

const S = `/seller/stores/${IDS.store}`;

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
      pickupEnabled: true,
      zones,
      pickup: { enabled: true, location: 'Old Market, Siem Reap', collectionPeriodHours: 48 },
      version: 2,
    },
    [`GET ${S}/policies`]: { items: [policy] },
    [`GET ${S}/publication-checklist`]: checklist,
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
  };
}

const IMAGES: Record<string, Buffer> = {
  [IDS.logo]: LOGO,
  [IDS.banner]: BANNER,
  [IDS.khqr]: KHQR,
};

/** Answers every API request of {@code page} from the fixtures. */
export async function stubApi(page: Page, variant: Variant) {
  const routes = routesFor(variant);
  await page.route('**/api/v1/**', async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace('/api/v1', '');
    const media = path.match(/\/media\/([0-9a-f-]{36})$/);
    if (media && IMAGES[media[1] ?? '']) {
      return route.fulfill({ status: 200, contentType: 'image/png', body: IMAGES[media[1] ?? ''] });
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
