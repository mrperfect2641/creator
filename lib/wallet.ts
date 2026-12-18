import { z } from "zod";
import { state, type Call } from "./model";

export const methods = [
  "UPI",
  "Bank transfer",
  "Card",
  "Cash",
  "Other",
] as const;
export const entrySchema = z.object({
  kind: z.enum(["Payment", "Refund"]),
  amount: z.number().int().positive().max(1000000),
  method: z.enum(methods),
  payer: z.string().trim().min(1).max(80),
  reference: z.string().trim().max(80),
  date: z.iso.date(),
});
export type Receipt = Omit<z.infer<typeof entrySchema>, "method"> & {
  method: (typeof methods)[number] | "Razorpay";
  testPayment?: boolean;
  id: string;
  created: number;
  voided?: number;
};
export const paymentStates = [
  "Paid",
  "Partial",
  "Unrecorded",
  "Refund due",
  "Refunded",
  "No charge",
] as const;
export function balance(call: Call, now: number) {
  const status = state(call, now);
  const cancelled = ["Cancelled", "Expired", "Declined", "Missed"].includes(
    status,
  );
  const entries = call.receipts?.filter((r) => !r.voided) ?? [];
  let paid = 0,
    refunded = 0;
  for (const r of entries) {
    if (r.kind === "Payment") paid += r.amount;
    else refunded += r.amount;
  }
  const net = paid - refunded;
  const payment =
    net === 0
      ? refunded
        ? "Refunded"
        : cancelled
          ? "No charge"
          : "Unrecorded"
      : cancelled
        ? "Refund due"
        : net === call.price
          ? "Paid"
          : "Partial";
  return {
    call,
    status,
    entries,
    paid,
    refunded,
    net,
    payment,
    cancelled,
    due: status === "Completed" ? call.price - net : 0,
    refundDue: cancelled ? net : 0,
  };
}
export type WalletRow = ReturnType<typeof balance>;
export function totals(rows: WalletRow[]) {
  const clients = new Set<string>();
  let net = 0,
    paid = 0,
    refunded = 0,
    due = 0,
    refundDue = 0,
    completed = 0,
    video = 0,
    voice = 0,
    transactions = 0,
    settled = 0;
  for (const r of rows) {
    net += r.net;
    paid += r.paid;
    refunded += r.refunded;
    due += r.due;
    refundDue += r.refundDue;
    if (r.net > 0) clients.add(r.call.handle.toLowerCase());
    transactions += r.entries.filter((e) => e.kind === "Payment").length;
    if (r.payment === "Paid") settled++;
    if (r.status === "Completed") {
      completed++;
      if (r.call.type === "Video") video += r.call.price;
      else voice += r.call.price;
    }
  }
  return {
    net,
    paid,
    refunded,
    due,
    refundDue,
    completed,
    video,
    voice,
    value: voice + video,
    transactions,
    settled,
    clients: clients.size,
  };
}
