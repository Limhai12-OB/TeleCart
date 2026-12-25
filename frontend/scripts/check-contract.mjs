// Contract consistency checks beyond OpenAPI linting (TD-015): operation catalog parity and
// TeleCart-specific conventions. Run via `pnpm contract:validate`.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const docs = path.resolve(here, '../../docs/04-technical-design');
const { parse } = require('yaml');

const spec = parse(readFileSync(path.join(docs, 'contracts/telecart-api-v1.openapi.yaml'), 'utf8'));
const catalog = readFileSync(path.join(docs, 'API_ENDPOINT_CATALOG.md'), 'utf8');

const errors = [];
const ops = [];
for (const [p, methods] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(methods)) {
    ops.push({ id: op.operationId, method: method.toUpperCase(), path: p, op });
    const declared = new Set((op.parameters ?? []).filter((x) => x.in === 'path').map((x) => x.name));
    for (const name of p.matchAll(/{(\w+)}/g)) {
      if (!declared.has(name[1])) errors.push(`${op.operationId}: path parameter {${name[1]}} not declared`);
    }
    const x = op['x-telecart'];
    if (!x || !['P0', 'P1'].includes(x.priority))
      errors.push(`${op.operationId}: missing x-telecart priority`);
    if (!Array.isArray(x?.errorCodes)) errors.push(`${op.operationId}: missing x-telecart.errorCodes`);
    if (!Object.keys(op.responses ?? {}).some((c) => /^[23]/.test(c)))
      errors.push(`${op.operationId}: no success response`);
  }
}
const ids = ops.map((o) => o.id);
const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
if (dupes.length) errors.push(`duplicate operationIds: ${dupes.join(', ')}`);

const catalogRows = [...catalog.matchAll(/^\| `(\w+)` \| (GET|POST|PUT|PATCH|DELETE) \| `([^`]+)` \|/gm)].map(
  (m) => ({
    id: m[1],
    method: m[2],
    path: m[3],
  }),
);
const byId = new Map(catalogRows.map((r) => [r.id, r]));
for (const o of ops) {
  const row = byId.get(o.id);
  if (!row) errors.push(`${o.id}: not in API_ENDPOINT_CATALOG.md`);
  else if (row.method !== o.method || row.path !== o.path)
    errors.push(`${o.id}: catalog says ${row.method} ${row.path}, contract says ${o.method} ${o.path}`);
}
for (const r of catalogRows) if (!ids.includes(r.id)) errors.push(`${r.id}: in catalog but not in contract`);

// Implemented operations (IM0, IM1). Keep in sync with the backend controllers.
const IMPLEMENTED = [
  // PROMPT-017.1
  'proposeExchange',
  'acceptExchangeProposal',
  'declineExchangeProposal',
  'proposeRefundCorrection',
  'listPublicHolidays',
  'createPublicHoliday',
  'removePublicHoliday',
  'confirmPublicHolidayYear',
  'getPlatformStatus',
  // IM1 — seller authentication and account security
  'registerSeller',
  'loginSeller',
  'getSellerSession',
  'unlockSellerSession',
  'reauthenticateSeller',
  'logoutSeller',
  'listSellerSessions',
  'revokeSellerSession',
  'logoutAllSellerSessions',
  'requestPasswordReset',
  'completePasswordReset',
  'getSellerAccount',
  'changePassword',
  'changeRecoveryEmail',
  'resendRecoveryEmailVerification',
  'confirmRecoveryEmail',
  // IM1 — administrator authentication
  'loginAdministrator',
  'getAdministratorSession',
  'verifyAdministratorMfa',
  'startMfaEnrolment',
  'confirmMfaEnrolment',
  'regenerateRecoveryCodes',
  'logoutAdministrator',
  // IM1 — customer (Telegram Mini App) identity
  'createCustomerSession',
  'deleteCustomerSession',
  'getCustomerProfile',
  'updateCustomerPreferences',
  // IM2 — seller onboarding, Telegram linking, stores, store configuration, administration
  'createTelegramVerificationLink',
  'startPhoneVerification',
  'confirmPhoneVerification',
  'submitVerification',
  'createBotLinkToken',
  'getBotLink',
  'unlinkBot',
  'receiveTelegramUpdate',
  'getSellerQuotas',
  'checkStoreSlugAvailability',
  // PROMPT-014B.1 — platform-managed policies (RD-O01)
  'getStorePlatformPolicies',
  'acknowledgeStorePlatformPolicies',
  'listPlatformPolicies',
  'listOwnedStores',
  'createStore',
  'getStore',
  'updateStoreProfile',
  'uploadStoreBrandingImage',
  'getStoreMedia',
  'changeStoreSlug',
  'getPublicationChecklist',
  'publishStore',
  'pauseStore',
  'resumeStore',
  'listClosureObligations',
  'requestStoreClosure',
  'finalizeStoreClosure',
  'cancelStoreClosure',
  'getStorePolicyVersions',
  'publishStorePolicyVersion',
  'getPaymentSettings',
  'updatePaymentMethod',
  'uploadKhqrImage',
  'uploadPaymentOwnershipEvidence',
  'getFulfillmentSettings',
  'updateFulfillmentSettings',
  'getPublicStore',
  'getStorePolicies',
  'getPublicMedia',
  'listVerificationQueue',
  'getVerificationSubmission',
  'decideVerificationSubmission',
  'listSellers',
  'getSeller',
  'changeSellerRestriction',
  'grantLimitOverride',
  'listStoresAdmin',
  'getStoreAdmin',
  'changeStoreLifecycleAdmin',
  'listPaymentConfigurationReviews',
  'getPaymentConfigurationReview',
  'decidePaymentConfigurationReview',
  'downloadEvidenceFile',
  // PROMPT-014A batch A (PDV2-021 D-14, D-15).
  'configureVariants',
  'createQuickProduct',
  // PROMPT-014A batch B (PDV2-021 D-01..D-08).
  'startSellerAppSession',
  'registerSellerWithTelegram',
  'linkSellerAccountWithTelegram',
  'endSellerAppSession',
  'getTelegramSignIn',
  'unlinkTelegramSignIn',
  'enrolSellerPassword',
  'getSellerIdentity',
  'setRecoveryEmailWithCode',
  'sendRecoveryEmailCode',
  'confirmRecoveryEmailCode',
  // PROMPT-015 — customer storefront and cart.
  'listStoreCategories',
  'listStoreProducts',
  'getStoreProduct',
  'getCart',
  'putCartItem',
  'deleteCartItem',
  'clearCart',
  // PROMPT-016A — checkout, order requests and the read-only seller view.
  'quoteCheckout',
  'submitCheckout',
  'listCustomerOrders',
  'getCustomerOrder',
  'cancelPendingOrder',
  'listOrders',
  'getOrder',
  // PROMPT-016B — seller confirmation, quotes and customer acceptance
  'acceptOrder',
  'rejectOrder',
  'createOrderQuote',
  'acceptOrderQuote',
  'declineOrderQuote',
  // PROMPT-016C — payments, fulfillment and customer messaging
  'getPaymentInstructions',
  'getPaymentKhqrImage',
  'submitPaymentEvidence',
  'getCustomerNotificationPermission',
  'updateCustomerNotificationPermission',
  'verifyPayment',
  'rejectPaymentEvidence',
  'recordPaymentMismatch',
  'cancelOrderForPaymentMismatch',
  'recordLatePayment',
  'recordCashCollection',
  'startPreparing',
  'markReadyForPickup',
  'recordCollection',
  'cancelUncollectedPickup',
  'dispatchOrder',
  'markOutForDelivery',
  'markDelivered',
  'recordDeliveryFailure',
  'recordRedeliveryAttempt',
  'recordReturnToSeller',
  // PROMPT-017 — cancellation, returns, refunds, cash differences and escalations
  'submitCancellationRequest',
  'submitReturnRequest',
  'listOrderRefunds',
  'acknowledgeRefund',
  'disputeRefund',
  'approveCancellationRequest',
  'declineCancellationRequest',
  'cancelForMissingStock',
  'decideReturnRequest',
  'recordReturnReceipt',
  'recordReturnInspection',
  'resolveReturnRequest',
  'recordUndeliveredInspection',
  'recordCashAdjustment',
  'advanceRefund',
  'recordRefundCompletion',
  'resolveRefundDispute',
  'listCancellationRequests',
  'listReturnRequests',
  'listRefunds',
  'listReconciliationEscalations',
  'getOrderEscalation',
  'actOnOrderEscalation',
];
for (const id of IMPLEMENTED)
  if (!ids.includes(id)) errors.push(`implemented operation ${id} missing from contract`);

if (errors.length) {
  console.error(`Contract consistency check FAILED (${errors.length}):\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(
  `Contract consistency OK: ${ops.length} operations, ${catalogRows.length} catalog rows, ${IMPLEMENTED.length} implemented.`,
);
