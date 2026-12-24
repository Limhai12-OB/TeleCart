import type { components } from './generated/schema';

/** RFC 9457 problem with TeleCart extensions (TD-014 §6). */
export type Problem = components['schemas']['Problem'];
export type PlatformStatus = components['schemas']['PlatformStatus'];

export type ApiErrorKind = 'problem' | 'network' | 'aborted' | 'invalid-response';

/** Error raised for every failed API call; UIs map `code` to localized messages. */
export class ApiError extends Error {
  /** Field errors of a 422 VALIDATION_FAILED problem. */
  fieldErrors: FieldError[] = [];
  /** Seconds from Retry-After on 429 responses. */
  retryAfterSeconds: number | null = null;

  constructor(
    readonly kind: ApiErrorKind,
    readonly status: number | null,
    readonly code: string,
    readonly correlationId: string | null,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type Schemas = components['schemas'];
export type SellerSessionState = Schemas['SellerSessionState'];
export type SessionList = Schemas['SessionList'];
export type SellerAccount = Schemas['SellerAccount'];
export type AdminAuthState = Schemas['AdminAuthState'];
export type MfaEnrolment = Schemas['MfaEnrolment'];
export type RecoveryCodeSet = Schemas['RecoveryCodeSet'];
export type CustomerSession = Schemas['CustomerSession'];
export type SellerAppSessionGrant = Schemas['SellerAppSessionGrant'];
export type SellerIdentity = Schemas['SellerIdentity'];
export type StoreSlugAvailability = Schemas['StoreSlugAvailability'];
export type TelegramSignInStatus = Schemas['TelegramSignInStatus'];
export type CustomerProfile = Schemas['CustomerProfile'];
export type Language = Schemas['Language'];
export type Store = Schemas['Store'];
export type StoreSummaryList = Schemas['StoreSummaryList'];
export type QuotaUsage = Schemas['QuotaUsage'];
export type MediaAsset = Schemas['MediaAsset'];
export type PublicationChecklist = Schemas['PublicationChecklist'];
export type PolicyVersion = Schemas['PolicyVersion'];
export type PolicyVersionList = Schemas['PolicyVersionList'];
export type PolicyVersionCreate = Schemas['PolicyVersionCreate'];
export type ReturnPreference = Schemas['ReturnPreference'];
export type PlatformPolicy = Schemas['PlatformPolicy'];
export type PlatformPolicyStatus = Schemas['PlatformPolicyStatus'];
export type StorePlatformPolicies = Schemas['StorePlatformPolicies'];
export type PublicPlatformPolicies = Schemas['PublicPlatformPolicies'];
export type PublicFulfillment = Schemas['PublicFulfillment'];
export type PaymentSettings = Schemas['PaymentSettings'];
export type PaymentMethodSetting = Schemas['PaymentMethodSetting'];
export type PaymentMethodUpdate = Schemas['PaymentMethodUpdate'];
export type FulfillmentSettings = Schemas['FulfillmentSettings'];
export type DeliveryZone = Schemas['DeliveryZone'];
export type LocalizedText = Schemas['LocalizedText'];
export type StoreContact = Schemas['StoreContact'];
export type StoreProfileUpdate = Schemas['StoreProfileUpdate'];
export type ClosureObligations = Schemas['ClosureObligations'];
export type BotDeepLink = Schemas['BotDeepLink'];
export type BotLinkStatus = Schemas['BotLinkStatus'];
export type PhoneChallenge = Schemas['PhoneChallenge'];
export type EvidenceFile = Schemas['EvidenceFile'];
export type PublicStore = Schemas['PublicStore'];
export type PublicStorePolicies = Schemas['PublicStorePolicies'];
// PROMPT-015 — customer storefront and cart.
export type ProductSummary = Schemas['ProductSummary'];
export type ProductSummaryPage = Schemas['ProductSummaryPage'];
export type ProductDetail = Schemas['ProductDetail'];
export type PublicVariant = Schemas['PublicVariant'];
export type Cart = Schemas['Cart'];
export type CartLine = Schemas['CartLine'];
export type CartWarning = Schemas['CartWarning'];
// PROMPT-016A — checkout and order requests.
export type CheckoutQuote = Schemas['CheckoutQuote'];
export type CheckoutSubmission = Schemas['CheckoutSubmission'];
export type FulfillmentMethod = Schemas['FulfillmentMethod'];
export type FulfillmentOption = Schemas['FulfillmentOption'];
export type PaymentMethod = Schemas['PaymentMethod'];
export type CustomerOrder = Schemas['CustomerOrder'];
export type CustomerOrderSummary = Schemas['CustomerOrderSummary'];
export type CustomerOrderPage = Schemas['CustomerOrderPage'];
export type CancelOrderRequest = Schemas['CancelOrderRequest'];
export type OrderLine = Schemas['OrderLine'];
export type OrderStatus = Schemas['OrderStatus'];
export type SellerOrderRequest = Schemas['SellerOrderRequest'];
export type SellerOrderSummary = Schemas['SellerOrderSummary'];
export type SellerOrderPage = Schemas['SellerOrderPage'];
// PROMPT-016B — confirmation, rejection and delivery quotes.
export type OrderQuote = Schemas['OrderQuote'];
export type OrderRejectionReason = Schemas['OrderRejectionReason'];
export type OrderActionRequest = Schemas['OrderActionRequest'];
export type OrderRejectionRequest = Schemas['OrderRejectionRequest'];
export type OrderQuoteRequest = Schemas['OrderQuoteRequest'];
// PROMPT-016C — payments, fulfillment and customer messaging
export type PaymentStatus = Schemas['PaymentStatus'];
export type FulfillmentStatus = Schemas['FulfillmentStatus'];
export type OrderPayment = Schemas['OrderPayment'];
export type OrderFulfillmentProgress = Schemas['OrderFulfillmentProgress'];
export type PaymentInstructions = Schemas['PaymentInstructions'];
export type PaymentReport = Schemas['PaymentReport'];
export type PaymentVerificationRequest = Schemas['PaymentVerificationRequest'];
export type PaymentChecklist = Schemas['PaymentChecklist'];
export type PaymentEvidenceRejectionRequest = Schemas['PaymentEvidenceRejectionRequest'];
export type PaymentMismatchRequest = Schemas['PaymentMismatchRequest'];
export type CashCollectionRequest = Schemas['CashCollectionRequest'];
export type CollectionRequest = Schemas['CollectionRequest'];
export type DeliveryFailureRequest = Schemas['DeliveryFailureRequest'];
export type RedeliveryAttemptRequest = Schemas['RedeliveryAttemptRequest'];
export type OrderNoteRequest = Schemas['OrderNoteRequest'];
export type LatePaymentRequest = Schemas['LatePaymentRequest'];
export type CustomerNotificationPermission = Schemas['CustomerNotificationPermission'];
export type CustomerNotificationPermissionUpdate = Schemas['CustomerNotificationPermissionUpdate'];
/** Seller order actions of PROMPT-016C, keyed by the last path segments after /orders/{orderId}/. */
export type SellerOrderCommand =
  | 'payment/verification'
  | 'payment/evidence-rejection'
  | 'payment/mismatch'
  | 'payment/mismatch-cancellation'
  | 'payment/late-payment'
  | 'payment/cash-collection'
  | 'fulfillment/preparation'
  | 'fulfillment/ready-for-pickup'
  | 'fulfillment/collection'
  | 'fulfillment/uncollected-cancellation'
  | 'fulfillment/dispatch'
  | 'fulfillment/out-for-delivery'
  | 'fulfillment/delivery'
  | 'fulfillment/delivery-failure'
  | 'fulfillment/redelivery-attempts'
  | 'fulfillment/return-to-seller';
export interface StorefrontQuery {
  q?: string;
  categoryId?: string;
  inStock?: boolean;
  sort?: 'NEWEST' | 'PRICE_ASC' | 'PRICE_DESC';
  cursor?: string;
  limit?: number;
}
export type VerificationSubmission = Schemas['VerificationSubmission'];
export type VerificationSubmissionPage = Schemas['VerificationSubmissionPage'];
export type AdminSeller = Schemas['AdminSeller'];
export type AdminSellerPage = Schemas['AdminSellerPage'];
export type AdminStore = Schemas['AdminStore'];
export type AdminStorePage = Schemas['AdminStorePage'];
export type PaymentConfigReview = Schemas['PaymentConfigReview'];
export type PaymentConfigReviewPage = Schemas['PaymentConfigReviewPage'];
export type LimitOverride = Schemas['LimitOverride'];
// IM3 — business profile, disclosures, catalog and inventory
export type BusinessProfile = Schemas['BusinessProfile'];
export type BusinessProfileWrite = Schemas['BusinessProfileWrite'];
export type StoreDisclosures = Schemas['StoreDisclosures'];
export type StoreDisclosuresWrite = Schemas['StoreDisclosuresWrite'];
export type LocalizedLongText = Schemas['LocalizedLongText'];
export type Money = Schemas['Money'];
export type Category = Schemas['Category'];
export type CategoryList = Schemas['CategoryList'];
export type CategoryWrite = Schemas['CategoryWrite'];
export type AttributeTemplate = Schemas['AttributeTemplate'];
export type ProductAttribute = Schemas['ProductAttribute'];
export type ProductWrite = Schemas['ProductWrite'];
export type SellerProduct = Schemas['SellerProduct'];
export type SellerProductPage = Schemas['SellerProductPage'];
export type ProductStatus = Schemas['ProductStatus'];
export type AvailabilityState = Schemas['AvailabilityState'];
export type Variant = Schemas['Variant'];
export type VariantWrite = Schemas['VariantWrite'];
export type ProductImageUpdate = Schemas['ProductImageUpdate'];
export type InventoryBalance = Schemas['InventoryBalance'];
export type InventoryPage = Schemas['InventoryPage'];
export type InventoryMovement = Schemas['InventoryMovement'];
export type InventoryMovementPage = Schemas['InventoryMovementPage'];
export type StockAdjustmentCreate = Schemas['StockAdjustmentCreate'];
// PROMPT-014C — one-step product creation (JSON, never a photo) and one-step option saving (D-14, D-15)
export type QuickProductWrite = Schemas['QuickProductWrite'];
export type QuickProductResult = Schemas['QuickProductResult'];
export type VariantConfiguration = Schemas['VariantConfiguration'];
export type BulkAdjustmentResult = Schemas['BulkAdjustmentResult'];
export type LowStockSettings = Schemas['LowStockSettings'];

export interface ProductQuery {
  q?: string;
  categoryId?: string;
  status?: string;
  availability?: string;
  sort?: string;
  cursor?: string;
  limit?: number;
}

export interface InventoryQuery {
  q?: string;
  availability?: string;
  productId?: string;
  cursor?: string;
  limit?: number;
}

export interface ApiClientOptions {
  /** Base URL of the API, e.g. '/api/v1' (same-origin via proxy) or 'http://localhost:8080/api/v1'. */
  baseUrl: string;
  /** Current UI language for Accept-Language ('km' | 'en'). */
  language?: () => string;
  fetchImpl?: typeof fetch;
  newCorrelationId?: () => string;
  /**
   * In-memory CSRF token for cookie-authenticated apps (seller, admin). It is obtained from the
   * session-state endpoint and never written to storage.
   */
  csrfToken?: () => string | null;
  /** In-memory bearer token (customer and seller Mini Apps). Never persisted. */
  accessToken?: () => string | null;
  /**
   * Cookie policy of every request. Default 'same-origin'. The seller Mini App uses 'omit': its
   * bearer requests must never carry a cookie (the server keeps CSRF protection for any request
   * with a cookie, PROMPT-014A B3).
   */
  credentials?: RequestCredentials;
}

export interface RequestOptions {
  signal?: AbortSignal;
  /** Extra headers such as Idempotency-Key or If-Match. */
  headers?: Record<string, string>;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * API client. Only operations implemented by the backend are exposed (IM0, IM1); planned
 * operations remain types in ./generated/schema.d.ts until implemented. Cookies are sent
 * same-origin only; credentials are never placed in localStorage or sessionStorage.
 */
const MAX_UNANSWERED = 20;

export function createApiClient(options: ApiClientOptions) {
  // Resolved per call so the current global fetch is used (testability, polyfills).
  const fetchImpl: typeof fetch = options.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
  const newCorrelationId = options.newCorrelationId ?? (() => crypto.randomUUID());
  const base = options.baseUrl.replace(/\/$/, '');

  async function call<T>(
    method: Method,
    path: string,
    body?: unknown,
    request: RequestOptions = {},
  ): Promise<{ data: T; correlationId: string }> {
    const correlationId = newCorrelationId();
    const headers: Record<string, string> = {
      Accept: 'application/json, application/problem+json',
      'X-Correlation-Id': correlationId,
    };
    if (options.language) headers['Accept-Language'] = options.language();
    const form = body instanceof FormData ? body : null;
    if (body !== undefined && !form) headers['Content-Type'] = 'application/json';
    Object.assign(headers, request.headers ?? {});
    const csrf = method === 'GET' ? null : (options.csrfToken?.() ?? null);
    if (csrf) headers['X-CSRF-Token'] = csrf;
    const token = options.accessToken?.() ?? null;
    if (token) headers.Authorization = `Bearer ${token}`;
    let response: Response;
    try {
      response = await fetchImpl(`${base}${path}`, {
        method,
        headers,
        body: form ?? (body === undefined ? null : JSON.stringify(body)),
        credentials: options.credentials ?? 'same-origin',
        cache: 'no-store',
        signal: request.signal ?? null,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ApiError('aborted', null, 'ABORTED', correlationId, 'Request cancelled');
      }
      throw new ApiError(
        'network',
        null,
        'NETWORK_UNAVAILABLE',
        correlationId,
        'The service could not be reached',
      );
    }
    const responseCorrelationId = response.headers.get('X-Correlation-Id') ?? correlationId;
    const contentType = response.headers.get('Content-Type') ?? '';
    if (!response.ok) {
      if (contentType.includes('application/problem+json')) {
        const problem = (await response.json()) as Problem;
        const error = new ApiError(
          'problem',
          response.status,
          problem.code,
          problem.correlationId ?? responseCorrelationId,
          problem.detail ?? problem.title,
        );
        error.fieldErrors = (problem as { errors?: FieldError[] }).errors ?? [];
        error.retryAfterSeconds = Number(response.headers.get('Retry-After')) || null;
        throw error;
      }
      throw new ApiError(
        'problem',
        response.status,
        `HTTP_${response.status}`,
        responseCorrelationId,
        `Unexpected response (${response.status})`,
      );
    }
    if (response.status === 204) {
      return { data: undefined as T, correlationId: responseCorrelationId };
    }
    if (!contentType.includes('application/json')) {
      throw new ApiError(
        'invalid-response',
        response.status,
        'INVALID_RESPONSE',
        responseCorrelationId,
        'The service returned an unexpected response',
      );
    }
    return { data: (await response.json()) as T, correlationId: responseCorrelationId };
  }

  const data = async <T>(promise: Promise<{ data: T }>) => (await promise).data;
  /** GET a private image with the same credentials as `call`; errors map like `call`. */
  async function blob(path: string): Promise<Blob> {
    const correlationId = newCorrelationId();
    const headers: Record<string, string> = { Accept: 'image/*', 'X-Correlation-Id': correlationId };
    const token = options.accessToken?.() ?? null;
    if (token) headers.Authorization = `Bearer ${token}`;
    let response: Response;
    try {
      response = await fetchImpl(`${base}${path}`, {
        method: 'GET',
        headers,
        credentials: options.credentials ?? 'same-origin',
        cache: 'no-store',
      });
    } catch {
      throw new ApiError(
        'network',
        null,
        'NETWORK_UNAVAILABLE',
        correlationId,
        'The service could not be reached',
      );
    }
    if (!response.ok) {
      throw new ApiError(
        'problem',
        response.status,
        `HTTP_${response.status}`,
        correlationId,
        'Image unavailable',
      );
    }
    return response.blob();
  }
  const id = (value: string) => encodeURIComponent(value);
  const idem = (): RequestOptions => ({ headers: { 'Idempotency-Key': newCorrelationId() } });
  /**
   * Creating without an answer (network, 5xx) may still have created the item. The same request
   * sent again then reuses its key, so the server returns the first result instead of a duplicate.
   * Only the latest unanswered requests are remembered, in memory.
   */
  const unanswered = new Map<string, string>();
  const createOnce = async <T>(
    path: string,
    body: unknown,
    extra: Record<string, string> = {},
  ): Promise<T> => {
    const request = JSON.stringify([path, body, extra]);
    const key = unanswered.get(request) ?? newCorrelationId();
    try {
      const created = await data(
        call<T>('POST', path, body, { headers: { ...extra, 'Idempotency-Key': key } }),
      );
      unanswered.delete(request);
      return created;
    } catch (e) {
      const answered =
        e instanceof ApiError &&
        e.kind === 'problem' &&
        (e.status ?? 0) < 500 &&
        e.code !== 'IDEMPOTENCY_KEY_IN_USE'; // the first request is still being processed
      unanswered.delete(request);
      if (!answered) {
        unanswered.set(request, key);
        const [oldest] = unanswered.keys();
        if (unanswered.size > MAX_UNANSWERED && oldest !== undefined) unanswered.delete(oldest);
      }
      throw e;
    }
  };
  const ifMatch = (version: number): RequestOptions => ({ headers: { 'If-Match': `"${version}"` } });
  const file = (blob: Blob, fields: Record<string, string> = {}) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    form.append('file', blob);
    return form;
  };
  const query = (params: Record<string, string | number | boolean | undefined>) => {
    const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== '');
    return entries.length
      ? `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString()}`
      : '';
  };
  const store = (storeId: string) => `/seller/stores/${id(storeId)}`;

  return {
    /** Operation getPlatformStatus — GET /public/platform-status (implemented in IM0). */
    getPlatformStatus: (request?: RequestOptions) =>
      call<PlatformStatus>('GET', '/public/platform-status', undefined, request),

    seller: {
      register: (body: Schemas['SellerRegistration']) =>
        data(call<SellerSessionState>('POST', '/seller/registrations', body)),
      login: (body: Schemas['SellerLogin']) =>
        data(call<SellerSessionState>('POST', '/seller/auth/login', body)),
      session: (request?: RequestOptions) =>
        data(call<SellerSessionState>('GET', '/seller/auth/session', undefined, request)),
      unlock: (password: string) =>
        data(call<SellerSessionState>('POST', '/seller/auth/session/unlock', { password })),
      reauthenticate: (password: string) =>
        data(call<SellerSessionState>('POST', '/seller/auth/reauthentication', { password })),
      logout: () => data(call<undefined>('POST', '/seller/auth/logout')),
      sessions: () => data(call<SessionList>('GET', '/seller/auth/sessions')),
      revokeSession: (sessionId: string) =>
        data(call<undefined>('DELETE', `/seller/auth/sessions/${encodeURIComponent(sessionId)}`)),
      logoutEverywhere: () => data(call<undefined>('POST', '/seller/auth/sessions/revocation')),
      requestPasswordReset: (usernameOrEmail: string) =>
        data(call<undefined>('POST', '/seller/auth/password-reset-requests', { usernameOrEmail })),
      completePasswordReset: (token: string, newPassword: string) =>
        data(call<undefined>('POST', '/seller/auth/password-resets', { token, newPassword })),
      account: () => data(call<SellerAccount>('GET', '/seller/account')),
      changePassword: (currentPassword: string, newPassword: string) =>
        data(call<undefined>('POST', '/seller/account/password', { currentPassword, newPassword })),
      changeRecoveryEmail: (recoveryEmail: string) =>
        data(call<SellerAccount>('PUT', '/seller/account/recovery-email', { recoveryEmail })),
      resendVerification: () =>
        data(call<undefined>('POST', '/seller/account/recovery-email/verification-requests')),
      confirmRecoveryEmail: (token: string) =>
        data(call<SellerAccount>('POST', '/seller/account/recovery-email/confirmations', { token })),
      // IM2 — verification and Telegram linking
      telegramVerificationLink: () => data(call<BotDeepLink>('POST', '/seller/verification/telegram-links')),
      startPhoneVerification: (phoneE164: string) =>
        data(call<PhoneChallenge>('POST', '/seller/verification/phone-challenges', { phoneE164 })),
      confirmPhoneVerification: (challengeId: string, code: string) =>
        data(
          call<SellerAccount>(
            'POST',
            `/seller/verification/phone-challenges/${id(challengeId)}/confirmation`,
            {
              code,
            },
          ),
        ),
      submitVerification: () =>
        data(call<SellerAccount>('POST', '/seller/verification/submissions', {}, idem())),
      botLinkToken: () => data(call<BotDeepLink>('POST', '/seller/telegram-link/tokens')),
      botLink: () => data(call<BotLinkStatus>('GET', '/seller/telegram-link')),
      unlinkBot: () => data(call<undefined>('DELETE', '/seller/telegram-link')),
      // IM2 — stores
      quotas: () => data(call<QuotaUsage>('GET', '/seller/quotas')),
      stores: () => data(call<StoreSummaryList>('GET', '/seller/stores')),
      // PROMPT-014B batch C: the same key after an unanswered request, so a retry never creates twice.
      createStore: (body: Schemas['StoreCreate']) => createOnce<Store>('/seller/stores', body),
      slugAvailability: (slug: string) =>
        data(
          call<StoreSlugAvailability>(
            'GET',
            `/seller/store-slug-availability?slug=${encodeURIComponent(slug.slice(0, 64))}`,
          ),
        ),
      store: (storeId: string) => data(call<Store>('GET', store(storeId))),
      updateStore: (storeId: string, version: number, body: StoreProfileUpdate) =>
        data(call<Store>('PATCH', store(storeId), body, ifMatch(version))),
      uploadBranding: (storeId: string, kind: 'LOGO' | 'BANNER', blob: Blob) =>
        data(call<MediaAsset>('POST', `${store(storeId)}/branding-images`, file(blob, { kind }))),
      changeSlug: (storeId: string, slug: string) =>
        data(call<Store>('PUT', `${store(storeId)}/slug`, { slug })),
      checklist: (storeId: string) =>
        data(call<PublicationChecklist>('GET', `${store(storeId)}/publication-checklist`)),
      publish: (storeId: string) => data(call<Store>('POST', `${store(storeId)}/publication`)),
      pause: (storeId: string, reasonCode: string, note?: string) =>
        data(call<Store>('POST', `${store(storeId)}/pause`, { reasonCode, note })),
      resume: (storeId: string) => data(call<Store>('POST', `${store(storeId)}/resumption`)),
      closureObligations: (storeId: string) =>
        data(call<ClosureObligations>('GET', `${store(storeId)}/closure-obligations`)),
      requestClosure: (storeId: string, confirmStoreSlug: string) =>
        data(
          call<Store>('POST', `${store(storeId)}/closure`, { confirmStoreSlug, acknowledged: true }, idem()),
        ),
      finalizeClosure: (storeId: string, confirmStoreSlug: string) =>
        data(
          call<Store>(
            'POST',
            `${store(storeId)}/closure/finalization`,
            { confirmStoreSlug, acknowledged: true },
            idem(),
          ),
        ),
      cancelClosure: (storeId: string) => data(call<Store>('POST', `${store(storeId)}/closure/cancellation`)),
      policies: (storeId: string) => data(call<PolicyVersionList>('GET', `${store(storeId)}/policies`)),
      // PROMPT-014B.1 (RD-O01): TeleCart's policies, read and acknowledged per store; never written by sellers.
      platformPolicies: (storeId: string) =>
        data(call<StorePlatformPolicies>('GET', `${store(storeId)}/platform-policies`)),
      acknowledgePlatformPolicies: (storeId: string, policyVersionIds: string[]) =>
        data(
          call<StorePlatformPolicies>('POST', `${store(storeId)}/platform-policies/acknowledgment`, {
            policyVersionIds,
          }),
        ),
      publishPolicy: (storeId: string, body: PolicyVersionCreate) =>
        // PROMPT-014A B8: the same key after an unanswered request, so a retry never publishes twice.
        createOnce<PolicyVersion>(`${store(storeId)}/policies`, body),
      payments: (storeId: string) => data(call<PaymentSettings>('GET', `${store(storeId)}/payment-settings`)),
      updatePayment: (storeId: string, method: string, version: number, body: PaymentMethodUpdate) =>
        data(
          call<PaymentSettings>(
            'PUT',
            `${store(storeId)}/payment-settings/methods/${id(method)}`,
            body,
            ifMatch(version),
          ),
        ),
      uploadKhqr: (storeId: string, blob: Blob) =>
        data(call<MediaAsset>('POST', `${store(storeId)}/payment-settings/khqr-images`, file(blob))),
      uploadOwnershipEvidence: (storeId: string, method: string, blob: Blob) =>
        data(
          call<EvidenceFile>(
            'POST',
            `${store(storeId)}/payment-settings/methods/${id(method)}/ownership-evidence`,
            file(blob),
          ),
        ),
      // IM3 — business profile and disclosures
      businessProfile: () => data(call<BusinessProfile>('GET', '/seller/business-profile')),
      updateBusinessProfile: (version: number, body: BusinessProfileWrite) =>
        data(call<BusinessProfile>('PUT', '/seller/business-profile', body, ifMatch(version))),
      disclosures: (storeId: string) => data(call<StoreDisclosures>('GET', `${store(storeId)}/disclosures`)),
      updateDisclosures: (storeId: string, version: number, body: StoreDisclosuresWrite) =>
        data(call<StoreDisclosures>('PUT', `${store(storeId)}/disclosures`, body, ifMatch(version))),
      // IM3 — catalog
      attributeTemplates: () =>
        data(call<{ items: AttributeTemplate[] }>('GET', '/seller/attribute-templates')),
      categories: (storeId: string) => data(call<CategoryList>('GET', `${store(storeId)}/categories`)),
      createCategory: (storeId: string, body: CategoryWrite) =>
        data(call<Category>('POST', `${store(storeId)}/categories`, body)),
      updateCategory: (storeId: string, categoryId: string, version: number, body: CategoryWrite) =>
        data(
          call<Category>('PATCH', `${store(storeId)}/categories/${id(categoryId)}`, body, ifMatch(version)),
        ),
      deleteCategory: (storeId: string, categoryId: string) =>
        data(call<undefined>('DELETE', `${store(storeId)}/categories/${id(categoryId)}`)),
      products: (storeId: string, q: ProductQuery = {}) =>
        data(call<SellerProductPage>('GET', `${store(storeId)}/products${query({ ...q })}`)),
      createProduct: (storeId: string, body: ProductWrite) =>
        createOnce<SellerProduct>(`${store(storeId)}/products`, body),
      product: (storeId: string, productId: string) =>
        data(call<SellerProduct>('GET', `${store(storeId)}/products/${id(productId)}`)),
      updateProduct: (storeId: string, productId: string, version: number, body: ProductWrite) =>
        data(
          call<SellerProduct>('PATCH', `${store(storeId)}/products/${id(productId)}`, body, ifMatch(version)),
        ),
      deleteProduct: (storeId: string, productId: string) =>
        data(call<undefined>('DELETE', `${store(storeId)}/products/${id(productId)}`)),
      transitionProduct: (
        storeId: string,
        productId: string,
        action: 'ACTIVATE' | 'HIDE' | 'UNHIDE' | 'ARCHIVE',
      ) =>
        data(
          call<SellerProduct>('POST', `${store(storeId)}/products/${id(productId)}/status-transitions`, {
            action,
          }),
        ),
      /**
       * D-14 as JSON (PROMPT-014C): a simple product with price and first stock, added to the store or kept as a draft.
       * Never carries a photo. A retry after a lost answer returns the first product.
       */
      quickProduct: (storeId: string, body: QuickProductWrite) =>
        createOnce<QuickProductResult>(`${store(storeId)}/quick-products`, body),
      /** D-15: option types, new options, prices and first stock in one all-or-nothing change, at a known product version. */
      configureVariants: (storeId: string, productId: string, version: number, body: VariantConfiguration) =>
        createOnce<SellerProduct>(`${store(storeId)}/products/${id(productId)}/variant-configuration`, body, {
          'If-Match': `"${version}"`,
        }),
      /** The server requires an Idempotency-Key (D-16): a retry after a lost answer returns the first option. */
      createVariant: (storeId: string, productId: string, body: VariantWrite) =>
        createOnce<Variant>(`${store(storeId)}/products/${id(productId)}/variants`, body),
      updateVariant: (
        storeId: string,
        productId: string,
        variantId: string,
        version: number,
        body: VariantWrite,
      ) =>
        data(
          call<Variant>(
            'PATCH',
            `${store(storeId)}/products/${id(productId)}/variants/${id(variantId)}`,
            body,
            ifMatch(version),
          ),
        ),
      uploadProductImage: (storeId: string, productId: string, blob: Blob, altTextEn?: string) =>
        data(
          call<MediaAsset>(
            'POST',
            `${store(storeId)}/products/${id(productId)}/images`,
            file(blob, altTextEn ? { altTextEn } : {}),
          ),
        ),
      updateProductImage: (storeId: string, productId: string, mediaId: string, body: ProductImageUpdate) =>
        data(
          call<MediaAsset>(
            'PATCH',
            `${store(storeId)}/products/${id(productId)}/images/${id(mediaId)}`,
            body,
          ),
        ),
      deleteProductImage: (storeId: string, productId: string, mediaId: string) =>
        data(call<undefined>('DELETE', `${store(storeId)}/products/${id(productId)}/images/${id(mediaId)}`)),
      // IM3 — inventory
      inventory: (storeId: string, q: InventoryQuery = {}) =>
        data(call<InventoryPage>('GET', `${store(storeId)}/inventory${query({ ...q })}`)),
      /**
       * A retry of the same change after a lost answer reuses its key (PROMPT-014C), so the server applies it once.
       * A new change, or the same change after an answer, gets a new key.
       */
      adjustStock: (storeId: string, body: StockAdjustmentCreate) =>
        createOnce<InventoryBalance>(`${store(storeId)}/inventory/adjustments`, body),
      bulkAdjustStock: (storeId: string, adjustments: StockAdjustmentCreate[]) =>
        data(
          call<BulkAdjustmentResult>(
            'POST',
            `${store(storeId)}/inventory/bulk-adjustments`,
            { adjustments },
            idem(),
          ),
        ),
      /** Order requests (PROMPT-016A) with confirmation, rejection and delivery quotes (PROMPT-016B). */
      orders: (storeId: string, status?: OrderStatus, cursor?: string) =>
        data(call<SellerOrderPage>('GET', `${store(storeId)}/orders${query({ status, cursor })}`)),
      order: (storeId: string, orderId: string) =>
        data(call<SellerOrderRequest>('GET', `${store(storeId)}/orders/${id(orderId)}`)),
      /**
       * Order actions (PROMPT-016B). `expectedVersion` is the order version the seller saw (a stale view is
       * refused with ORDER_CHANGED). Pass the same `idempotencyKey` when retrying one action after a lost
       * answer, so it is applied once.
       */
      confirmOrder: (
        storeId: string,
        orderId: string,
        body: OrderActionRequest,
        idempotencyKey: string = newCorrelationId(),
      ) =>
        data(
          call<SellerOrderRequest>('POST', `${store(storeId)}/orders/${id(orderId)}/acceptance`, body, {
            headers: { 'Idempotency-Key': idempotencyKey },
          }),
        ),
      rejectOrder: (
        storeId: string,
        orderId: string,
        body: OrderRejectionRequest,
        idempotencyKey: string = newCorrelationId(),
      ) =>
        data(
          call<SellerOrderRequest>('POST', `${store(storeId)}/orders/${id(orderId)}/rejection`, body, {
            headers: { 'Idempotency-Key': idempotencyKey },
          }),
        ),
      quoteOrder: (
        storeId: string,
        orderId: string,
        body: OrderQuoteRequest,
        idempotencyKey: string = newCorrelationId(),
      ) =>
        data(
          call<SellerOrderRequest>('POST', `${store(storeId)}/orders/${id(orderId)}/quotes`, body, {
            headers: { 'Idempotency-Key': idempotencyKey },
          }),
        ),
      /**
       * Payment and fulfillment actions (PROMPT-016C). Every body carries `expectedVersion`; the server
       * re-checks state, payment gate and ownership. Reuse `idempotencyKey` when retrying after a lost answer.
       */
      orderCommand: (
        storeId: string,
        orderId: string,
        command: SellerOrderCommand,
        body:
          | OrderActionRequest
          | PaymentVerificationRequest
          | PaymentEvidenceRejectionRequest
          | PaymentMismatchRequest
          | CashCollectionRequest
          | CollectionRequest
          | DeliveryFailureRequest
          | RedeliveryAttemptRequest
          | OrderNoteRequest
          | LatePaymentRequest,
        idempotencyKey: string = newCorrelationId(),
      ) =>
        data(
          call<SellerOrderRequest>('POST', `${store(storeId)}/orders/${id(orderId)}/${command}`, body, {
            headers: { 'Idempotency-Key': idempotencyKey },
          }),
        ),
      movements: (storeId: string, skuId?: string, cursor?: string) =>
        data(
          call<InventoryMovementPage>(
            'GET',
            `${store(storeId)}/inventory/movements${query({ skuId, cursor })}`,
          ),
        ),
      lowStockSettings: (storeId: string) =>
        data(call<LowStockSettings>('GET', `${store(storeId)}/inventory/low-stock-settings`)),
      updateLowStockSettings: (storeId: string, version: number, body: LowStockSettings) =>
        data(
          call<LowStockSettings>(
            'PUT',
            `${store(storeId)}/inventory/low-stock-settings`,
            body,
            ifMatch(version),
          ),
        ),
      fulfillment: (storeId: string) =>
        data(call<FulfillmentSettings>('GET', `${store(storeId)}/fulfillment-settings`)),
      updateFulfillment: (storeId: string, version: number, body: FulfillmentSettings) =>
        data(
          call<FulfillmentSettings>('PUT', `${store(storeId)}/fulfillment-settings`, body, ifMatch(version)),
        ),
    },

    admin: {
      session: (request?: RequestOptions) =>
        data(call<AdminAuthState>('GET', '/admin/auth/session', undefined, request)),
      login: (username: string, password: string) =>
        data(call<AdminAuthState>('POST', '/admin/auth/login', { username, password })),
      verifyMfa: (code: string) =>
        data(call<AdminAuthState>('POST', '/admin/auth/mfa-verification', { code })),
      startEnrolment: () => data(call<MfaEnrolment>('POST', '/admin/auth/mfa-enrolment')),
      confirmEnrolment: (code: string) =>
        data(call<AdminAuthState>('POST', '/admin/auth/mfa-enrolment/confirmation', { code })),
      regenerateRecoveryCodes: () => data(call<RecoveryCodeSet>('POST', '/admin/auth/recovery-codes')),
      logout: () => data(call<undefined>('POST', '/admin/auth/logout')),
      // IM2 — verification review, sellers, stores, payment configuration reviews
      verificationQueue: (status = 'PENDING_REVIEW', cursor?: string) =>
        data(
          call<VerificationSubmissionPage>(
            'GET',
            `/admin/verification-submissions${query({ status, cursor })}`,
          ),
        ),
      verificationSubmission: (submissionId: string) =>
        data(call<VerificationSubmission>('GET', `/admin/verification-submissions/${id(submissionId)}`)),
      decideVerification: (submissionId: string, decision: 'APPROVE' | 'REJECT', note?: string) =>
        data(
          call<VerificationSubmission>(
            'POST',
            `/admin/verification-submissions/${id(submissionId)}/decision`,
            { decision, note },
            idem(),
          ),
        ),
      sellers: (q?: string, cursor?: string) =>
        data(call<AdminSellerPage>('GET', `/admin/sellers${query({ q, cursor })}`)),
      seller: (sellerId: string) => data(call<AdminSeller>('GET', `/admin/sellers/${id(sellerId)}`)),
      changeSellerRestriction: (sellerId: string, action: string, reason: string) =>
        data(
          call<AdminSeller>(
            'POST',
            `/admin/sellers/${id(sellerId)}/restriction-transitions`,
            { action, reason },
            idem(),
          ),
        ),
      grantStoreLimit: (sellerId: string, value: number, reason: string) =>
        data(
          call<LimitOverride>(
            'POST',
            `/admin/sellers/${id(sellerId)}/limit-overrides`,
            { limit: 'STORES_PER_SELLER', value, reason },
            idem(),
          ),
        ),
      stores: (q?: string, status?: string, cursor?: string) =>
        data(call<AdminStorePage>('GET', `/admin/stores${query({ q, status, cursor })}`)),
      store: (storeId: string) => data(call<AdminStore>('GET', `/admin/stores/${id(storeId)}`)),
      changeStoreLifecycle: (storeId: string, action: string, reason: string) =>
        data(
          call<AdminStore>(
            'POST',
            `/admin/stores/${id(storeId)}/lifecycle-transitions`,
            { action, reason },
            idem(),
          ),
        ),
      paymentReviews: (status = 'FLAGGED', cursor?: string) =>
        data(
          call<PaymentConfigReviewPage>(
            'GET',
            `/admin/payment-configuration-reviews${query({ status, cursor })}`,
          ),
        ),
      paymentReview: (reviewId: string) =>
        data(call<PaymentConfigReview>('GET', `/admin/payment-configuration-reviews/${id(reviewId)}`)),
      decidePaymentReview: (
        reviewId: string,
        decision: 'VERIFY' | 'KEEP_DISABLED' | 'REVERT',
        reason: string,
      ) =>
        data(
          call<PaymentConfigReview>(
            'POST',
            `/admin/payment-configuration-reviews/${id(reviewId)}/decision`,
            { decision, reason },
            idem(),
          ),
        ),
    },

    public: {
      store: (slug: string) => data(call<PublicStore>('GET', `/public/stores/${id(slug)}`)),
      policies: (slug: string) =>
        data(call<PublicStorePolicies>('GET', `/public/stores/${id(slug)}/policies`)),
      platformPolicies: () => data(call<PublicPlatformPolicies>('GET', '/public/platform-policies')),
      /** Operation listStoreCategories (PROMPT-015): categories with visible products. */
      categories: (slug: string) => data(call<CategoryList>('GET', `/public/stores/${id(slug)}/categories`)),
      /** Operation listStoreProducts (PROMPT-015). */
      products: (slug: string, q: StorefrontQuery = {}) =>
        data(call<ProductSummaryPage>('GET', `/public/stores/${id(slug)}/products${query({ ...q })}`)),
      /** Operation getStoreProduct (PROMPT-015). */
      product: (slug: string, productId: string) =>
        data(call<ProductDetail>('GET', `/public/stores/${id(slug)}/products/${id(productId)}`)),
    },
    /**
     * Customer cart of one store (PROMPT-015). Quantities are absolute, so a repeated request has the
     * same effect once; adding to a cart never reserves stock.
     */
    cart: {
      get: (slug: string) => data(call<Cart>('GET', `/customer/stores/${id(slug)}/cart`)),
      setQuantity: (slug: string, skuId: string, quantity: number) =>
        data(call<Cart>('PUT', `/customer/stores/${id(slug)}/cart/items/${id(skuId)}`, { quantity })),
      remove: (slug: string, skuId: string) =>
        data(call<Cart>('DELETE', `/customer/stores/${id(slug)}/cart/items/${id(skuId)}`)),
      clear: (slug: string) => data(call<Cart>('DELETE', `/customer/stores/${id(slug)}/cart`)),
    },
    /**
     * Checkout and the customer's own order requests (PROMPT-016A). The submission key is the caller's:
     * it keeps one key per reviewed request (also across a reopen), so a retry after a lost answer
     * returns the order already created instead of a second one.
     */
    orders: {
      quote: (slug: string) =>
        data(call<CheckoutQuote>('POST', `/customer/stores/${id(slug)}/checkout/quotes`, {})),
      submit: (slug: string, body: CheckoutSubmission, idempotencyKey: string) =>
        data(
          call<CustomerOrder>('POST', `/customer/stores/${id(slug)}/orders`, body, {
            headers: { 'Idempotency-Key': idempotencyKey },
          }),
        ),
      list: (slug: string, cursor?: string) =>
        data(call<CustomerOrderPage>('GET', `/customer/stores/${id(slug)}/orders${query({ cursor })}`)),
      get: (slug: string, reference: string) =>
        data(call<CustomerOrder>('GET', `/customer/stores/${id(slug)}/orders/${id(reference)}`)),
      cancel: (slug: string, reference: string, body: CancelOrderRequest = {}) =>
        data(
          call<CustomerOrder>(
            'POST',
            `/customer/stores/${id(slug)}/orders/${id(reference)}/cancellation`,
            body,
          ),
        ),
      /** Accept or decline the latest open delivery quote (PROMPT-016B); the version names the quote shown. */
      acceptQuote: (slug: string, reference: string, quoteVersion: number) =>
        data(
          call<CustomerOrder>(
            'POST',
            `/customer/stores/${id(slug)}/orders/${id(reference)}/quote-acceptance`,
            {
              quoteVersion,
            },
          ),
        ),
      declineQuote: (slug: string, reference: string, quoteVersion: number) =>
        data(
          call<CustomerOrder>('POST', `/customer/stores/${id(slug)}/orders/${id(reference)}/quote-decline`, {
            quoteVersion,
          }),
        ),
      /** Payment instruction snapshot (PROMPT-016C); 404 when the order is not awaiting online payment. */
      paymentInstructions: (slug: string, reference: string) =>
        data(
          call<PaymentInstructions>(
            'GET',
            `/customer/stores/${id(slug)}/orders/${id(reference)}/payment-instructions`,
          ),
        ),
      /** The snapshot's KHQR image as a Blob (bearer-authenticated; show it with URL.createObjectURL). */
      paymentKhqrImage: (slug: string, reference: string) =>
        blob(`/customer/stores/${id(slug)}/orders/${id(reference)}/payment-instructions/khqr-image`),
      /** "I have paid" with an optional reference (RD-T02); not proof of payment. */
      reportPayment: (slug: string, reference: string, body: PaymentReport, idempotencyKey: string) =>
        data(
          call<CustomerOrder>(
            'POST',
            `/customer/stores/${id(slug)}/orders/${id(reference)}/payment-submissions`,
            body,
            { headers: { 'Idempotency-Key': idempotencyKey } },
          ),
        ),
    },
    customer: {
      createSession: (initData: string, storeSlug?: string) =>
        data(
          call<CustomerSession>(
            'POST',
            '/customer/auth/telegram-sessions',
            storeSlug ? { initData, storeSlug } : { initData },
          ),
        ),
      deleteSession: () => data(call<undefined>('DELETE', '/customer/auth/session')),
      profile: () => data(call<CustomerProfile>('GET', '/customer/me')),
      updatePreferences: (language: Language) =>
        data(call<CustomerProfile>('PATCH', '/customer/me/preferences', { language })),
      /** Optional transactional Telegram messages (RD-T01). */
      notificationPermission: () =>
        data(call<CustomerNotificationPermission>('GET', '/customer/notification-permission')),
      updateNotificationPermission: (decision: CustomerNotificationPermissionUpdate['decision']) =>
        data(call<CustomerNotificationPermission>('PUT', '/customer/notification-permission', { decision })),
    },
    /** Seller Mini App identity (PROMPT-014A). Launch data and passwords are never logged. */
    sellerApp: {
      start: (initData: string) =>
        data(call<SellerAppSessionGrant>('POST', '/seller/telegram-auth/sessions', { initData })),
      register: (enrolmentTicket: string, acceptedTermsVersion: string) =>
        data(
          call<SellerAppSessionGrant>('POST', '/seller/telegram-auth/registrations', {
            enrolmentTicket,
            acceptedTermsVersion,
          }),
        ),
      linkAccount: (enrolmentTicket: string, username: string, password: string) =>
        data(
          call<SellerAppSessionGrant>('POST', '/seller/telegram-auth/account-links', {
            enrolmentTicket,
            username,
            password,
          }),
        ),
      signOut: () => data(call<undefined>('DELETE', '/seller/telegram-auth/session')),
      identity: () => data(call<SellerIdentity>('GET', '/seller/account/identity')),
      // PROMPT-014B batch B: first password and recovery email codes from the seller app.
      enrolPassword: (username: string, password: string) =>
        data(call<SellerIdentity>('POST', '/seller/account/password-enrolment', { username, password })),
      setRecoveryEmail: (recoveryEmail: string) =>
        data(call<SellerIdentity>('PUT', '/seller/account/recovery-email/code-delivery', { recoveryEmail })),
      sendEmailCode: () => data(call<undefined>('POST', '/seller/account/recovery-email/codes')),
      confirmEmailCode: (code: string) =>
        data(call<SellerIdentity>('POST', '/seller/account/recovery-email/code-confirmation', { code })),
      telegramSignIn: () => data(call<TelegramSignInStatus>('GET', '/seller/account/telegram-sign-in')),
    },
  };
}

export interface FieldError {
  field: string;
  code: string;
  message: string;
}

export type ApiClient = ReturnType<typeof createApiClient>;
