import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
const chrome =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
  (process.platform === "win32" &&
  existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe")
    ? "C:/Program Files/Google/Chrome/Application/chrome.exe"
    : undefined);
export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  expect: { timeout: 12000 },
  reporter: "list",
  use: {
    actionTimeout: 12000,
    baseURL: "http://127.0.0.1:3215",
    viewport: { width: 1100, height: 800 },
    launchOptions: { executablePath: chrome },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node scripts/qa.mjs alternate-server",
      url: "http://127.0.0.1:3217",
      reuseExistingServer: false,
      timeout: 90000,
    },
    {
      command: "node scripts/qa.mjs server",
      url: "http://127.0.0.1:3215",
      reuseExistingServer: false,
      timeout: 90000,
    },
    {
      command: "node scripts/qa.mjs email-server",
      url: "http://127.0.0.1:3216",
      reuseExistingServer: false,
      timeout: 90000,
    },
  ],
});
