import type { components } from './generated/schema';

/** RFC 9457 problem with TeleCart extensions (TD-014 §6). */
export type Problem = components['schemas']['Problem'];
export type PlatformStatus = components['schemas']['PlatformStatus'];

export type ApiErrorKind = 'problem' | 'network' | 'aborted' | 'invalid-response';

/** Error raised for every failed API call; UIs map `code` to localized messages. */
export class ApiError extends Error {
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

export interface ApiClientOptions {
  /** Base URL of the API, e.g. '/api/v1' (same-origin via proxy) or 'http://localhost:8080/api/v1'. */
  baseUrl: string;
  /** Current UI language for Accept-Language ('km' | 'en'). */
  language?: () => string;
  fetchImpl?: typeof fetch;
  newCorrelationId?: () => string;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

/**
 * Minimal API client foundation. Only operations implemented by the backend are exposed;
 * planned operations remain types in ./generated/schema.d.ts until implemented.
 */
export function createApiClient(options: ApiClientOptions) {
  // Resolved per call so the current global fetch is used (testability, polyfills).
  const fetchImpl: typeof fetch = options.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
  const newCorrelationId = options.newCorrelationId ?? (() => crypto.randomUUID());
  const base = options.baseUrl.replace(/\/$/, '');

  async function getJson<T>(
    path: string,
    request: RequestOptions = {},
  ): Promise<{ data: T; correlationId: string }> {
    const correlationId = newCorrelationId();
    let response: Response;
    try {
      response = await fetchImpl(`${base}${path}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json, application/problem+json',
          'X-Correlation-Id': correlationId,
          ...(options.language ? { 'Accept-Language': options.language() } : {}),
        },
        credentials: 'same-origin',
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
        throw new ApiError(
          'problem',
          response.status,
          problem.code,
          problem.correlationId ?? responseCorrelationId,
          problem.detail ?? problem.title,
        );
      }
      throw new ApiError(
        'problem',
        response.status,
        `HTTP_${response.status}`,
        responseCorrelationId,
        `Unexpected response (${response.status})`,
      );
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

  return {
    /** Operation getPlatformStatus — GET /public/platform-status (implemented in IM0). */
    getPlatformStatus: (request?: RequestOptions) =>
      getJson<PlatformStatus>('/public/platform-status', request),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
