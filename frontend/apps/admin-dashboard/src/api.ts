import { createApiClient } from '@telecart/api-client';

/** Same-origin API base by default (dev proxy / Caddy); override with VITE_API_BASE_URL. */
export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  language: () => document.documentElement.lang || 'km',
});
