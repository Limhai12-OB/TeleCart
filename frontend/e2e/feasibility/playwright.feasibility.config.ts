import { defineConfig, devices } from '@playwright/test';

/** OI-076 feasibility checks (TEST-ONLY): a static harness page, so no app servers are started. */
export default defineConfig({
  testDir: '.',
  testMatch: /feasibility\.spec\.ts$/,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  projects: [
    { name: 'mobile-android-chrome', use: { ...devices['Pixel 7'], browserName: 'chromium' } },
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } },
  ],
});
