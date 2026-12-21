import { createApiClient } from '@telecart/api-client';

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
