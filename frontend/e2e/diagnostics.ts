import { test as base } from '@playwright/test';

/**
 * Request diagnostics for the real-backend suites (PROMPT-014B.1 workstream K).
 *
 * The intermittent Firefox failures recorded in PROMPT-013.2 and PROMPT-014B looked like requests that never
 * finished. To tell a stalled request from a slow page or a test defect, every test records its /api requests
 * and, when it fails, attaches `api-requests.json` with the unfinished ones and the slowest finished ones.
 *
 * Only what is safe to keep in a report is recorded: method, path WITHOUT the query string, status, elapsed time
 * and the server's X-Correlation-Id (to find the same request in the backend log). No headers, cookies, tokens,
 * bodies, query values or personal data. Nothing changes timeouts or retries: this only reports.
 */
type Entry = {
  method: string;
  path: string;
  startedMs: number;
  status?: number;
  elapsedMs?: number;
  correlationId?: string;
  failure?: string;
};

const SAFE_SEGMENT = /^[A-Za-z0-9._~-]{1,80}$/;

/** The path only, with any segment that is not a plain identifier replaced, so no value from a URL leaks. */
export function safePath(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (!parsed.pathname.startsWith('/api/')) return null;
  return parsed.pathname
    .split('/')
    .map((s) => (s === '' || SAFE_SEGMENT.test(s) ? s : ':value'))
    .join('/');
}

export const test = base.extend<{ apiDiagnostics: null }>({
  apiDiagnostics: [
    async ({ context }, use, testInfo) => {
      const started = Date.now();
      const open = new Map<object, Entry>();
      const done: Entry[] = [];
      context.on('request', (request) => {
        const path = safePath(request.url());
        if (path) open.set(request, { method: request.method(), path, startedMs: Date.now() - started });
      });
      const finish = async (request: object, failure?: string) => {
        const entry = open.get(request);
        if (!entry) return;
        open.delete(request);
        entry.elapsedMs = Date.now() - started - entry.startedMs;
        if (failure) entry.failure = failure.slice(0, 120);
        done.push(entry);
      };
      context.on('requestfinished', async (request) => {
        const entry = open.get(request);
        const response = await request.response().catch(() => null);
        if (entry && response) {
          entry.status = response.status();
          const id = response.headers()['x-correlation-id'];
          if (id && SAFE_SEGMENT.test(id)) entry.correlationId = id;
        }
        await finish(request);
      });
      context.on(
        'requestfailed',
        (request) => void finish(request, request.failure()?.errorText ?? 'failed'),
      );

      await use(null);

      if (testInfo.status !== testInfo.expectedStatus) {
        const now = Date.now() - started;
        const report = {
          note: 'Paths only (no query, headers, bodies or tokens). Times in ms from the start of the test.',
          browser: testInfo.project.name,
          testDurationMs: now,
          unfinished: [...open.values()].map((e) => ({ ...e, pendingForMs: now - e.startedMs })),
          failed: done.filter((e) => e.failure),
          slowest: [...done].sort((a, b) => (b.elapsedMs ?? 0) - (a.elapsedMs ?? 0)).slice(0, 15),
          total: done.length + open.size,
        };
        await testInfo.attach('api-requests.json', {
          body: JSON.stringify(report, null, 2),
          contentType: 'application/json',
        });
      }
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
