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
