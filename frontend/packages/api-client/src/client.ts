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
export type CustomerProfile = Schemas['CustomerProfile'];
export type Language = Schemas['Language'];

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
  /** In-memory bearer token (customer Mini App only). Never persisted. */
  accessToken?: () => string | null;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * API client. Only operations implemented by the backend are exposed (IM0, IM1); planned
 * operations remain types in ./generated/schema.d.ts until implemented. Cookies are sent
 * same-origin only; credentials are never placed in localStorage or sessionStorage.
 */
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
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const csrf = method === 'GET' ? null : (options.csrfToken?.() ?? null);
    if (csrf) headers['X-CSRF-Token'] = csrf;
    const token = options.accessToken?.() ?? null;
    if (token) headers.Authorization = `Bearer ${token}`;
    let response: Response;
    try {
      response = await fetchImpl(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? null : JSON.stringify(body),
        credentials: 'same-origin',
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
    },
  };
}

export interface FieldError {
  field: string;
  code: string;
  message: string;
}

export type ApiClient = ReturnType<typeof createApiClient>;
