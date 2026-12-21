import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the REAL backend (start it first: `scripts/dev.sh up` and the backend
 * with the e2e profile, see scripts/dev.sh e2e). The three apps are served by `vite preview` with
 * the /api proxy (the Seller Mini App is the fourth). Ports are configurable so tests can run beside running dev servers.
 */
const apiTarget = process.env.TELECART_API_PROXY_TARGET ?? 'http://localhost:8080';
const PORTS = {
  customer: Number(process.env.TELECART_E2E_CUSTOMER_PORT ?? 3000),
  seller: Number(process.env.TELECART_E2E_SELLER_PORT ?? 3001),
  admin: Number(process.env.TELECART_E2E_ADMIN_PORT ?? 3002),
  sellerApp: Number(process.env.TELECART_E2E_SELLER_APP_PORT ?? 3003),
};
const app = (name: string, port: number, portVariable: string) => ({
  command: `pnpm --filter @telecart/${name} preview`,
  url: `http://127.0.0.1:${port}`,
  reuseExistingServer: !process.env.CI,
  env: { TELECART_API_PROXY_TARGET: apiTarget, [portVariable]: String(port) },
  timeout: 60_000,
});

/**
 * Opt-in browsers (TASK-013.2): `TELECART_E2E_BROWSERS=firefox,webkit` adds one desktop and one phone
 * size per engine and includes e2e/cross-browser. Unset, the projects and suites are as before.
 * The browser builds come from the Playwright container: run e2e/cross-browser/run.sh.
 * Playwright WebKit is not Safari (see the Manual Browser Checklist).
 */
const extraBrowsers = (process.env.TELECART_E2E_BROWSERS ?? '').split(',').filter(Boolean);
const extraProjects = {
  firefox: [
    { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'] } },
    {
      // Firefox has no mobile emulation in Playwright: a phone-sized window with touch.
      name: 'firefox-phone',
      use: { ...devices['Desktop Firefox'], viewport: { width: 390, height: 844 }, hasTouch: true },
    },
  ],
  webkit: [
    { name: 'webkit-desktop', use: { ...devices['Desktop Safari'] } },
    { name: 'webkit-phone', use: { ...devices['iPhone 15'] } },
  ],
};
for (const name of extraBrowsers) {
  if (!(name in extraProjects)) throw new Error(`TELECART_E2E_BROWSERS: unknown browser "${name}"`);
}

export default defineConfig({
  testDir: 'e2e',
  testIgnore: extraBrowsers.length ? [] : ['cross-browser/**'],
  // Visual baselines (e2e/visual/visual.spec.ts) are platform-neutral names, generated on Linux.
  snapshotPathTemplate: '{testDir}/visual/__screenshots__/{arg}{ext}',
  fullyParallel: false,
  // One shared backend: one worker by default (deterministic, light on a 16 GB machine).
  workers: Number(process.env.TELECART_E2E_WORKERS ?? 1),
  // No retries: a flaky test must fail visibly instead of passing on a second attempt.
  retries: 0,
  reporter: [
    ...(process.env.CI ? ([['list'], ['github']] as const) : ([['list']] as const)),
    ...(process.env.CI || process.env.TELECART_QA_REPORTS
      ? ([
          ['html', { outputFolder: 'qa-reports/playwright-html', open: 'never' }],
          ['json', { outputFile: 'qa-reports/playwright-results.json' }],
          ['junit', { outputFile: 'qa-reports/playwright-junit.xml' }],
        ] as const)
      : []),
  ],
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure', video: 'retain-on-failure' },
  webServer: [
    app('customer-miniapp', PORTS.customer, 'TELECART_CUSTOMER_PORT'),
    app('seller-dashboard', PORTS.seller, 'TELECART_SELLER_PORT'),
    app('admin-dashboard', PORTS.admin, 'TELECART_ADMIN_PORT'),
    app('seller-miniapp', PORTS.sellerApp, 'TELECART_SELLER_MINIAPP_PORT'),
  ],
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], browserName: 'chromium' } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    ...extraBrowsers
      .flatMap((name) => extraProjects[name as keyof typeof extraProjects])
      // Screenshot baselines are Chromium images and the nine-viewport sweep runs once, in Chromium.
      .map((project) => ({ ...project, grepInvert: /screenshot: |viewports: / })),
  ],
});
