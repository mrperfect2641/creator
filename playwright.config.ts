import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";
const password = (process.env.ADMIN_TEST_PASSWORD ??=
  randomBytes(24).toString("hex"));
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
      ANALYTICS_IP_HEADER: "x-real-ip",
      RAZORPAY_KEY_ID: "rzp_test_local",
      RAZORPAY_KEY_SECRET: "local-secret",
      RAZORPAY_WEBHOOK_SECRET: "local-webhook",
      NODE_ENV: "development",
      SITE_URL: "https://creators.example.org",
      MASTER_ADMIN_USERNAME: "operator",
      MASTER_ADMIN_PASSWORD: password,
      GOOGLE_CLIENT_ID: "local-test",
      GOOGLE_CLIENT_SECRET: "local-test",
    },
    reuseExistingServer: false,
    timeout: 120000,
  },
});
