import { createApiClient } from '@telecart/api-client';

let csrfToken: string | null = null;

/** Keeps the CSRF token in memory only (from the session-state response); never in storage. */
export function setCsrfToken(token: string | null | undefined) {
  csrfToken = token ?? null;
}

/** Same-origin API base by default (dev proxy / Caddy); override with VITE_API_BASE_URL. */
export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  language: () => document.documentElement.lang || 'km',
  csrfToken: () => csrfToken,
});
