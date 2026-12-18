import { createApiClient } from '@telecart/api-client';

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
