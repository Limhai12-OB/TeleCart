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

  it('sends the in-memory CSRF token on unsafe methods only and the bearer token when configured', async () => {
    const seen: RequestInit[] = [];
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, init: RequestInit = {}) => {
      seen.push(init);
      return init.method === 'POST'
        ? new Response(null, { status: 204 })
        : new Response(JSON.stringify({ state: 'ANONYMOUS' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
    });
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: fetchImpl as unknown as typeof fetch,
      csrfToken: () => 'csrf-1',
      accessToken: () => 'bearer-1',
    });
    await client.seller.session();
    await expect(client.seller.logout()).resolves.toBeUndefined();
    const get = seen[0]?.headers as Record<string, string>;
    const post = seen[1]?.headers as Record<string, string>;
    expect(get['X-CSRF-Token']).toBeUndefined();
    expect(post['X-CSRF-Token']).toBe('csrf-1');
    expect(post.Authorization).toBe('Bearer bearer-1');
    expect(seen[1]?.credentials).toBe('same-origin');
    expect(seen[1]?.cache).toBe('no-store');
  });

  it('sends the same product again with the same key only when the first answer was lost', async () => {
    const answers = [
      () => Promise.reject(new TypeError('connection lost')),
      () => Promise.resolve(new Response('', { status: 502 })),
      () =>
        Promise.resolve(
          new Response(JSON.stringify({ status: 409, code: 'IDEMPOTENCY_KEY_IN_USE' }), {
            status: 409,
            headers: { 'Content-Type': 'application/problem+json' },
          }),
        ),
      () => Promise.resolve(product()),
      () => Promise.resolve(product()),
      () => Promise.reject(new TypeError('connection lost')),
      () => Promise.resolve(product()),
    ];
    const product = () =>
      new Response(JSON.stringify({ productId: 'p1' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    const keys: string[] = [];
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: ((_url: string, init: RequestInit) => {
        keys.push(new Headers(init.headers).get('Idempotency-Key') ?? '');
        return answers[keys.length - 1]?.();
      }) as unknown as typeof fetch,
    });
    const create = (en: string) =>
      client.seller.createProduct('s1', { type: 'SIMPLE', name: { en } } as never).catch(() => undefined);
    await create('Tea'); // lost
    await create('Tea'); // gateway error
    await create('Tea'); // the first one is still being processed
    await create('Tea'); // answered
    await create('Tea'); // a deliberate second product
    await create('Coffee'); // lost
    await create('Coffee, changed'); // another request
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).toBe(keys[0]);
    expect(keys[3]).toBe(keys[0]);
    expect(new Set(keys).size).toBe(4);
  });

  it('remembers an unanswered product while others are sent in between (S-8)', async () => {
    const keys: string[] = [];
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: ((_url: string, init: RequestInit) => {
        keys.push(new Headers(init.headers).get('Idempotency-Key') ?? '');
        return Promise.reject(new TypeError('connection lost'));
      }) as unknown as typeof fetch,
    });
    const create = (en: string) =>
      client.seller.createProduct('s1', { type: 'SIMPLE', name: { en } } as never).catch(() => undefined);
    await create('Tea');
    await create('Coffee');
    await create('Tea');
    expect(keys[2]).toBe(keys[0]);
    expect(keys[1]).not.toBe(keys[0]);
    for (let n = 0; n < 20; n++) await create(`Other ${n}`); // bounded: the oldest are forgotten
    await create('Coffee');
    expect(keys.at(-1)).not.toBe(keys[1]);
  });

  it('sends a key with every new option and reuses it after a lost answer (D-16)', async () => {
    const keys: string[] = [];
    let calls = 0;
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: ((_url: string, init: RequestInit) => {
        keys.push(new Headers(init.headers).get('Idempotency-Key') ?? '');
        calls += 1;
        return calls === 1
          ? Promise.reject(new TypeError('connection lost'))
          : Promise.resolve(
              new Response(JSON.stringify({ variantId: 'v1' }), {
                status: 201,
                headers: { 'Content-Type': 'application/json' },
              }),
            );
      }) as unknown as typeof fetch,
    });
    const add = () =>
      client.seller.createVariant('s1', 'p1', { attributeValues: [{ en: 'S' }] }).catch(() => undefined);
    await add();
    await add();
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(keys[1]).toBe(keys[0]);
  });

  it('applies a retried stock change once and sends JSON-only quick products with their version (PROMPT-014C)', async () => {
    const sent: { url: string; key: string; ifMatch: string | null; type: string | null; body: string }[] =
      [];
    let calls = 0;
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: ((url: string, init: RequestInit) => {
        const h = new Headers(init.headers);
        sent.push({
          url,
          key: h.get('Idempotency-Key') ?? '',
          ifMatch: h.get('If-Match'),
          type: h.get('Content-Type'),
          body: String(init.body),
        });
        calls += 1;
        return calls === 1
          ? Promise.reject(new TypeError('connection lost'))
          : Promise.resolve(
              new Response('{}', { status: 201, headers: { 'Content-Type': 'application/json' } }),
            );
      }) as unknown as typeof fetch,
    });
    const restock = { skuId: 'k1', type: 'RESTOCK', quantityDelta: '5', reasonNote: 'New stock' } as never;
    await client.seller.adjustStock('s1', restock).catch(() => undefined); // lost
    await client.seller.adjustStock('s1', restock); // retried: same key, applied once by the server
    await client.seller.adjustStock('s1', restock); // a deliberate second delivery: new key
    expect(sent[1]?.key).toBe(sent[0]?.key);
    expect(sent[2]?.key).not.toBe(sent[0]?.key);

    await client.seller.quickProduct('s1', {
      name: { en: 'Tea' },
      price: { amount: '2', currency: 'USD' },
      intent: 'DRAFT',
    });
    const quick = sent[3];
    expect(quick?.url).toBe('/api/v1/seller/stores/s1/quick-products');
    expect(quick?.type).toContain('application/json');
    expect(quick?.body).not.toContain('photo');

    await client.seller.configureVariants('s1', 'p1', 7, { variants: [] } as never);
    expect(sent[4]?.ifMatch).toBe('"7"');
    expect(sent[4]?.key).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('builds storefront queries and absolute cart quantities without exposing extra fields (PROMPT-015)', async () => {
    const sent: { url: string; method: string; auth: string | null; body: string }[] = [];
    const client = createApiClient({
      baseUrl: '/api/v1',
      accessToken: () => 'customer-token',
      fetchImpl: ((url: string, init: RequestInit) => {
        sent.push({
          url,
          method: String(init.method),
          auth: new Headers(init.headers).get('Authorization'),
          body: String(init.body),
        });
        return Promise.resolve(jsonResponse(200, { items: [] }));
      }) as unknown as typeof fetch,
    });
    await client.public.products('my-shop', {
      q: 'tea cup',
      inStock: true,
      categoryId: undefined,
      limit: 20,
    });
    expect(sent[0]?.url).toBe('/api/v1/public/stores/my-shop/products?q=tea+cup&inStock=true&limit=20');
    await client.public.product('my-shop', 'p/../1');
    expect(sent[1]?.url).toBe('/api/v1/public/stores/my-shop/products/p%2F..%2F1');
    await client.cart.setQuantity('my-shop', 'sku-1', 3);
    expect(sent[2]).toMatchObject({
      url: '/api/v1/customer/stores/my-shop/cart/items/sku-1',
      method: 'PUT',
      auth: 'Bearer customer-token',
      body: '{"quantity":3}',
    });
    await client.cart.clear('my-shop');
    expect(sent[3]).toMatchObject({ url: '/api/v1/customer/stores/my-shop/cart', method: 'DELETE' });
  });

  it('exposes field errors and Retry-After from problems', async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            type: 'urn:x',
            title: 'x',
            status: 422,
            code: 'VALIDATION_FAILED',
            errors: [
              { field: 'password', code: 'PASSWORD_TOO_SHORT', message: 'Use at least 15 characters.' },
            ],
          }),
          { status: 422, headers: { 'Content-Type': 'application/problem+json', 'Retry-After': '30' } },
        ),
    );
    const client = createApiClient({ baseUrl: '/api/v1', fetchImpl: fetchImpl as unknown as typeof fetch });
    const error = await client.seller
      .register({ username: 'a', password: 'b', recoveryEmail: 'c@d.test', acceptedTermsVersion: 'v' })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).fieldErrors[0]?.code).toBe('PASSWORD_TOO_SHORT');
    expect((error as ApiError).retryAfterSeconds).toBe(30);
  });
});
