import { ApiError, createApiClient, type FieldError } from '@telecart/api-client';

let accessToken: string | null = null;

/** The customer session token lives in memory only (TD-016 §1); a reload asks Telegram again. */
export function setAccessToken(token: string | null) {
  accessToken = token;
}

/** Same-origin API base by default (dev proxy / Caddy); override with VITE_API_BASE_URL. */
export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  language: () => document.documentElement.lang || 'km',
  accessToken: () => accessToken,
});

/**
 * PROMPT-017: customer after-sales operations that @telecart/api-client does not expose yet
 * (cancellation and return requests, refund acknowledgement and dispute). Same rules as the shared
 * client: same-origin base, the in-memory session token, a correlation id per call, problem answers
 * as ApiError. TODO(Lead): move these calls into @telecart/api-client and drop this helper.
 */
export async function customerRequest<T>(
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
  let response: Response;
  try {
    response = await fetch(`${import.meta.env.VITE_API_BASE_URL ?? '/api/v1'}${path}`, {
      method,
      headers,
      body: body === undefined ? null : JSON.stringify(body),
      credentials: 'same-origin',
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
