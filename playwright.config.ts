import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "*.e2e.ts",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    actionTimeout: 12000,
    baseURL: "http://127.0.0.1:3037",
    channel: "chrome",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run db:migrate && npm run dev:test",
    url: "http://127.0.0.1:3037",
    env: {
      BOOKING_TEST: "1",
      GOOGLE_CLIENT_ID: "local-test",
      GOOGLE_CLIENT_SECRET: "local-test",
    },
    reuseExistingServer: false,
    timeout: 120000,
  },
});
