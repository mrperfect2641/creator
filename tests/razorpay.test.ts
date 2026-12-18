import { createHmac } from "node:crypto";
import { expect, test, vi, afterEach } from "vitest";
import { isCaptured, signed, checkoutMode } from "../lib/razorpay";

afterEach(() => {
  vi.unstubAllEnvs();
});

test("checkout requires both secrets and a recognized key", () => {
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_sample");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "example");
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "");
  expect(checkoutMode()).toBe("disabled");
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "webhook");
  expect(checkoutMode()).toBe("test");
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_live_sample");
  expect(checkoutMode()).toBe("live");
});

test("checkout signatures bind the exact order and payment and use a different secret from webhooks", () => {
  const body = "order_A|pay_B";
  const signature = createHmac("sha256", "api").update(body).digest("hex");
  expect(signed(body, signature, "api")).toBe(true);
  expect(signed(body + "x", signature, "api")).toBe(false);
  expect(signed(body, signature, "webhook")).toBe(false);
  expect(signed(body, "bad", "api")).toBe(false);
});

test("only an exact captured INR payment settles a booking", () => {
  const payment = {
    id: "pay_B",
    order_id: "order_A",
    amount: 180000,
    currency: "INR",
    captured: true,
    status: "captured",
    amount_refunded: 0,
  };
  const check = (changes: object) =>
    isCaptured({ ...payment, ...changes }, "order_A", "pay_B", 180000);
  expect(check({})).toBe(true);
  for (const mismatch of [
    { amount: 1800 },
    { currency: "USD" },
    { order_id: "order_X" },
    { id: "pay_X" },
    { status: "authorized" },
    { captured: false },
    { amount_refunded: 100 },
  ])
    expect(check(mismatch)).toBe(false);
});
