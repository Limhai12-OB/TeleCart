import { appendFileSync } from 'node:fs';
import type { ProxyOptions } from 'vite';

/**
 * The /api proxy of every app's dev and preview server (TD-016 §5), with an opt-in request log for test runs
 * (PROMPT-014B.1 workstream K). The intermittent cross-browser failures are requests through this proxy that
 * never answer; the log shows whether each request was forwarded, answered or failed, and how long it took.
 *
 * Off unless TELECART_PROXY_LOG names a file. One line per request: time, app port, method, path WITHOUT the
 * query string, status or error code, elapsed milliseconds and whether the backend connection was reused. No
 * headers, cookies, tokens, bodies or query values are written.
 */
export function apiProxy(target: string, port: number): Record<string, ProxyOptions> {
  const file = process.env.TELECART_PROXY_LOG;
  const write = (line: string) => {
    if (file) appendFileSync(file, `${new Date().toISOString()} ${port} ${line}\n`);
  };
  const path = (url?: string) => (url ?? '').split('?')[0]?.slice(0, 200) ?? '';
  return {
    '/api': {
      target,
      changeOrigin: false,
      configure: file
        ? (proxy) => {
            const started = new WeakMap<object, number>();
            proxy.on('proxyReq', (proxyReq, req) => {
              started.set(req, Date.now());
              // Written once the request has been handed to the backend connection (a stalled request shows
              // a "sent" line without an "answered" line).
              proxyReq.on('finish', () => {
                write(`sent ${req.method ?? '?'} ${path(req.url)} reused=${proxyReq.reusedSocket}`);
              });
            });
            proxy.on('proxyRes', (proxyRes, req) => {
              const t = started.get(req);
              write(
                `answered ${req.method ?? '?'} ${path(req.url)} ${proxyRes.statusCode ?? '?'} ${t ? Date.now() - t : '?'}ms`,
              );
            });
            proxy.on('error', (err, req) => {
              const t = started.get(req);
              const code = (err as { code?: string }).code ?? err.name;
              write(`error ${req.method ?? '?'} ${path(req.url)} ${code} ${t ? Date.now() - t : '?'}ms`);
            });
          }
        : undefined,
    },
  };
}
