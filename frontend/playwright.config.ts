import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke tests against the REAL backend (start it first: `scripts/dev.sh up` and
 * `scripts/dev.sh backend`). The three apps are served by `vite preview` with the /api proxy.
 */
const apiTarget = process.env.TELECART_API_PROXY_TARGET ?? 'http://localhost:8080';
const app = (name: string, port: number) => ({
  command: `pnpm --filter @telecart/${name} preview`,
  url: `http://127.0.0.1:${port}`,
  reuseExistingServer: !process.env.CI,
  env: { TELECART_API_PROXY_TARGET: apiTarget },
  timeout: 60_000,
});

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: { trace: 'retain-on-failure' },
  webServer: [app('customer-miniapp', 3000), app('seller-dashboard', 3001), app('admin-dashboard', 3002)],
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], browserName: 'chromium' } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
});
