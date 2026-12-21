import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The dev server proxies /api to the backend so the browser stays same-origin (TD-016 §5).
const apiTarget = process.env.TELECART_API_PROXY_TARGET ?? 'http://localhost:8080';
const port = Number(process.env.TELECART_SELLER_MINIAPP_PORT ?? 3003);

export default defineConfig({
  plugins: [react()],
  server: {
    port,
    strictPort: true,
    host: '127.0.0.1',
    proxy: { '/api': { target: apiTarget, changeOrigin: false } },
  },
  preview: {
    port,
    strictPort: true,
    host: '127.0.0.1',
    proxy: { '/api': { target: apiTarget, changeOrigin: false } },
  },
  build: { sourcemap: true },
  test: { environment: 'jsdom', globals: true, setupFiles: ['../../vitest.setup.ts'] },
});
