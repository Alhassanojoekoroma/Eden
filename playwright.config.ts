import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests (Test Plan section 2).
 *
 * Runs against a real dev server and a real database, including a mobile
 * viewport project so the responsive requirements are actually exercised
 * rather than asserted in prose.
 */
const PORT = Number(process.env.E2E_PORT ?? 3210);
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 60_000,
  // The suite runs against `next dev`, so the first request to a dynamic route
  // pays for its compilation. That cost lands inside whichever assertion follows
  // the navigation — usually a toHaveURL — and occasionally exceeded 10s on a
  // cold server. Retries would hide a real regression here, so the window is
  // widened instead.
  expect: { timeout: 15_000 },

  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],

  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
