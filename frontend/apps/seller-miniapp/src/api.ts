import { ApiError, createApiClient, type FieldError } from '@telecart/api-client';

let accessToken: string | null = null;

/**
 * The seller app credential lives in this module's memory only (owner decision Q3, RD-M03). It is
 * never written to localStorage, sessionStorage, cookies or the URL, and never logged. A reload
 * forgets it; the app then asks Telegram again.
 */
export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function hasAccessToken() {
  return accessToken !== null;
}

/** Same-origin API base (dev proxy or the seller gateway). Requests never carry cookies. */
export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  language: () => document.documentElement.lang || 'km',
  accessToken: () => accessToken,
  credentials: 'omit',
});

/** Seller-only, store-scoped media paths (the only images this app loads with its credential). */
const MEDIA_PATH = /^\/api\/v1\/seller\/stores\/[0-9a-f-]{36}\/media\/[0-9a-f-]{36}$/;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Loads an existing product photo through the approved seller media route (PROMPT-014C). The credential
 * cannot go on a plain image link, so the picture is fetched with it and shown from memory. Any other
 * address, an answer that is not an image, or a failure gives null: the row shows its placeholder.
 */
export async function fetchMedia(path: string, signal?: AbortSignal): Promise<Blob | null> {
  if (!MEDIA_PATH.test(path) || accessToken === null) return null;
  try {
    const response = await fetch(path, {
      headers: { Authorization: `Bearer ${accessToken}` },
      credentials: 'omit',
      signal,
    });
    const type = (response.headers.get('Content-Type') ?? '').split(';')[0]?.trim() ?? '';
    if (!response.ok || !IMAGE_TYPES.has(type)) return null;
    return await response.blob();
  } catch {
    return null;
  }
}

/**
 * PROMPT-017: after-sales operations that @telecart/api-client does not expose yet (cancellation
 * requests, returns, refunds, cash adjustments). Same rules as the shared client: same-origin base,
 * the in-memory credential, no cookies, a correlation id per call, problem answers as ApiError.
 * TODO(Lead): move these calls into @telecart/api-client and drop this helper.
 */
export async function sellerRequest<T>(
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
  idempotencyKey?: string,
): Promise<T> {
  const correlationId = crypto.randomUUID();
  const headers: Record<string, string> = {
    Accept: 'application/json, application/problem+json',
    'X-Correlation-Id': correlationId,
    'Accept-Language': document.documentElement.lang || 'km',
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return answer<T>(
    () =>
      fetch(`${import.meta.env.VITE_API_BASE_URL ?? '/api/v1'}${path}`, {
        method,
        headers,
        body: body === undefined ? null : JSON.stringify(body),
        credentials: 'omit',
        cache: 'no-store',
      }),
    correlationId,
  );
}

async function answer<T>(send: () => Promise<Response>, correlationId: string): Promise<T> {
  let response: Response;
  try {
    response = await send();
  } catch {
    throw new ApiError(
      'network',
      null,
      'NETWORK_UNAVAILABLE',
      correlationId,
      'The service could not be reached',
    );
  }
  const responseId = response.headers.get('X-Correlation-Id') ?? correlationId;
  const type = response.headers.get('Content-Type') ?? '';
  if (!response.ok) {
    if (type.includes('application/problem+json')) {
      const problem = (await response.json()) as {
        code: string;
        title?: string;
        detail?: string;
        correlationId?: string;
        errors?: FieldError[];
      };
      const error = new ApiError(
        'problem',
        response.status,
        problem.code,
        problem.correlationId ?? responseId,
        problem.detail ?? problem.title ?? problem.code,
      );
      error.fieldErrors = problem.errors ?? [];
      error.retryAfterSeconds = Number(response.headers.get('Retry-After')) || null;
      throw error;
    }
    throw new ApiError(
      'problem',
      response.status,
      `HTTP_${response.status}`,
      responseId,
      'Unexpected response',
    );
  }
  if (!type.includes('application/json')) {
    throw new ApiError(
      'invalid-response',
      response.status,
      'INVALID_RESPONSE',
      responseId,
      'Unexpected response',
    );
  }
  return (await response.json()) as T;
}
