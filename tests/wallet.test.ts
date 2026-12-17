import { test, expect } from "vitest";
import { balance, totals, type Receipt } from "../lib/wallet";
import { samples, type Call } from "../lib/model";

const now = Date.now();
const c: Call = {
  ...samples(now)[5],
  price: 1000,
  status: "Completed",
  type: "Voice",
};
const payment: Receipt = {
  kind: "Payment",
  id: "test",
  amount: 600,
  method: "UPI",
  date: "2026-01-01",
  payer: "Client",
  reference: "",
  created: now,
};
const refund: Receipt = {
  ...payment,
  kind: "Refund",
  id: "refund",
  amount: 100,
};
test("completed call value and recorded funds stay separate", () => {
  expect(totals([balance(c, now)])).toMatchObject({
    value: 1000,
    net: 0,
    due: 1000,
    settled: 0,
  });
  const partial = balance({ ...c, receipts: [payment, refund] }, now);
  const full = balance({ ...c, receipts: [{ ...payment, amount: 1000 }] }, now);
  expect(totals([full, partial])).toMatchObject({
    clients: 1,
    transactions: 2,
    value: 2000,
    net: 1500,
    due: 500,
    settled: 1,
    voice: 2000,
  });
});
test("cancelled external payments stay refundable until the refund is logged", () => {
  const cancelled: Call = {
    ...c,
    status: "Cancelled",
    receipts: [payment, { ...refund, voided: now }],
  };
  expect(balance(cancelled, now)).toMatchObject({
    payment: "Refund due",
    refundDue: 600,
    net: 600,
    due: 0,
  });
  expect(
    balance(
      { ...cancelled, receipts: [payment, { ...refund, amount: 600 }] },
      now,
    ),
  ).toMatchObject({ payment: "Refunded", refundDue: 0, net: 0, due: 0 });
});
test("missing a confirmed session moves its payment to refunds due", () => {
  expect(
    balance({ ...c, status: "Confirmed", receipts: [payment] }, now),
  ).toMatchObject({ status: "Missed", refundDue: 600 });
});
