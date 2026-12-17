import { ApiError, createApiClient } from './client';

function jsonResponse(
  status: number,
  body: unknown,
  contentType = 'application/json',
  headers: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': contentType, ...headers } });
}

describe('api client', () => {
  it('sends correlation and language headers and parses JSON', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, { maintenanceScheduled: false }, 'application/json', {
        'X-Correlation-Id': 'corr-12345',
      }),
    );
    const client = createApiClient({
      baseUrl: '/api/v1/',
      fetchImpl,
      language: () => 'km',
      newCorrelationId: () => 'corr-12345',
    });
    const result = await client.getPlatformStatus();
    expect(result.data.maintenanceScheduled).toBe(false);
    expect(result.correlationId).toBe('corr-12345');
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/public/platform-status');
    expect(init.headers).toMatchObject({ 'X-Correlation-Id': 'corr-12345', 'Accept-Language': 'km' });
  });

  it('maps problem responses to ApiError with the stable code', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(
        401,
        {
          type: 'urn:x',
          title: 'Authentication required',
          status: 401,
          code: 'AUTHENTICATION_REQUIRED',
          correlationId: 'c-1',
        },
        'application/problem+json',
      ),
    );
    const client = createApiClient({ baseUrl: '/api/v1', fetchImpl });
    await expect(client.getPlatformStatus()).rejects.toMatchObject({
      kind: 'problem',
      status: 401,
      code: 'AUTHENTICATION_REQUIRED',
      correlationId: 'c-1',
    });
  });

  it('reports network failures and cancellations distinctly', async () => {
    const offline = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    });
    await expect(offline.getPlatformStatus()).rejects.toMatchObject({
      kind: 'network',
      code: 'NETWORK_UNAVAILABLE',
    });

    const controller = new AbortController();
    const aborting = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: vi.fn(async () => {
        throw new DOMException('aborted', 'AbortError');
      }),
    });
    controller.abort();
    await expect(aborting.getPlatformStatus({ signal: controller.signal })).rejects.toMatchObject({
      kind: 'aborted',
    });
  });

  it('rejects non-JSON success bodies (for example an HTML fallback page)', async () => {
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: vi.fn(
        async () => new Response('<html>', { status: 200, headers: { 'Content-Type': 'text/html' } }),
      ),
    });
    const error = await client.getPlatformStatus().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'invalid-response' });
  });
});
