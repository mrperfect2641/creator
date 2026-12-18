import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { z } from "zod";
import { testing, emailOrigin } from "./database.mjs";
import { address, recordRequest } from "./analytics-server";
import {
  dateKey,
  local,
  slots,
  state,
  type Call,
  type Workspace,
} from "./model";

export function checkoutMode() {
  const key = process.env.RAZORPAY_KEY_ID;
  if (
    !key ||
    !process.env.RAZORPAY_KEY_SECRET ||
    !process.env.RAZORPAY_WEBHOOK_SECRET
  )
    return "disabled";
  return key.startsWith("rzp_test_")
    ? "test"
    : key.startsWith("rzp_live_")
      ? "live"
      : "disabled";
}

export function signed(body: string, signature: string, key?: string) {
  if (!key || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  return timingSafeEqual(
    createHmac("sha256", key).update(body).digest(),
    Buffer.from(signature, "hex"),
  );
}

async function gateway(path: string, data?: object) {
  if (checkoutMode() === "disabled")
    throw Error("Missing payment configuration");
  const auth = Buffer.from(
    testing
      ? "rzp_test_local:local-secret"
      : process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET,
  ).toString("base64");
  const base = testing
    ? "http://127.0.0.1:25487"
    : "https://api.razorpay.com/v1";
  const response = await fetch(base + path, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: "Basic " + auth,
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    console.error("Razorpay API failure", response.status);
    throw Error("Payment provider unavailable");
  }
  return response.json();
}

export async function beginCheckout(
  db: PoolClient,
  req: Request,
  creator: string,
  username: string,
  call: Call,
  visitor: unknown,
) {
  const amount = call.price * 100;
  const order = await gateway("/orders", {
    amount,
    currency: "INR",
    receipt: call.id,
    partial_payment: false,
  });
  if (
    !/^order_[a-zA-Z0-9]+$/.test(order.id) ||
    order.amount !== amount ||
    order.currency !== "INR"
  )
    throw Error("Unexpected order");
  const draft = {
    call,
    username,
    visitor: z.uuid().safeParse(visitor).data,
    ip: address(req),
  };
  await db.query(
    "INSERT INTO razorpay_orders(id,creator,amount,draft) VALUES($1,$2,$3,$4)",
    [order.id, creator, amount, draft],
  );
  return { orderId: order.id, amount, key: process.env.RAZORPAY_KEY_ID };
}

export const ids = z.object({
  razorpay_order_id: z.string().regex(/^order_[a-zA-Z0-9]{1,64}$/),
  razorpay_payment_id: z.string().regex(/^pay_[a-zA-Z0-9]{1,64}$/),
});
export function isCaptured(
  payment: Record<string, unknown>,
  orderId: string,
  paymentId: string,
  amount: number,
) {
  return (
    payment.id === paymentId &&
    payment.order_id === orderId &&
    payment.status === "captured" &&
    payment.captured === true &&
    payment.amount === amount &&
    payment.currency === "INR" &&
    !payment.amount_refunded
  );
}

// Called inside a transaction. A webhook and browser callback can arrive together.
export async function settle(
  db: PoolClient,
  orderId: string,
  paymentId: string,
  jobs: string[],
) {
  const {
    rows: [order],
  } = await db.query("SELECT * FROM razorpay_orders WHERE id=$1 FOR UPDATE", [
    orderId,
  ]);
  if (!order) return "unknown";
  if (order.payment)
    return order.payment === paymentId ? order.outcome : "invalid";
  const payment = await gateway("/payments/" + paymentId);
  if (!isCaptured(payment, order.id, paymentId, order.amount))
    return "unconfirmed";
  const {
    rows: [row],
  } = await db.query("SELECT data FROM creators WHERE email=$1 FOR UPDATE", [
    order.creator,
  ]);
  const w: Workspace = row.data;
  const {
    call,
    username,
    visitor,
    ip,
  }: { call: Call; username: string; visitor?: string; ip: string | null } =
    order.draft;
  const now = Date.now(),
    zone = w.config.zone;
  if (call.price * 100 !== order.amount)
    throw Error("Inconsistent payment amount");
  const available =
    w.ready &&
    w.profile?.username === username &&
    w.config.services.some(
      (s) =>
        s.enabled &&
        s.type === call.type &&
        s.duration === call.duration &&
        s.price === call.price,
    ) &&
    slots(
      dateKey(local(call.start, zone)),
      w.config,
      call.duration,
      w.calls,
      call.created,
    ).includes(call.start) &&
    state(call, now) === "Pending" &&
    !w.calls.some(
      (c) =>
        c.start === call.start &&
        c.handle === call.handle &&
        state(c, now) === "Pending",
    );
  const outcome = available ? "requested" : "refund_due";
  if (!available) call.status = "Cancelled";
  call.receipts = [
    {
      id: randomUUID(),
      method: "Razorpay",
      testPayment: checkoutMode() === "test",
      kind: "Payment",
      amount: call.price,
      payer: call.name,
      date: dateKey(local(now, zone)),
      created: now,
      reference: paymentId,
    },
  ];
  w.calls.unshift(call);
  w.version++;
  await db.query("UPDATE creators SET data=$1 WHERE email=$2", [
    w,
    order.creator,
  ]);
  await db.query(
    "UPDATE razorpay_orders SET payment=$2,outcome=$3,draft=NULL WHERE id=$1",
    [order.id, paymentId, outcome],
  );
  if (available)
    await recordRequest(
      db,
      null,
      { username, visitor },
      order.creator,
      now,
      ip,
    );
  const job = randomUUID();
  await db.query(
    "INSERT INTO mail_queue(id,recipient,subject,body) VALUES($1,$2,$3,$4)",
    [
      job,
      order.creator,
      available ? "New paid booking request" : "Razorpay refund required",
      available
        ? "A paid " +
          call.type.toLowerCase() +
          " call is ready to review.\n\n" +
          emailOrigin() +
          "/?view=bookings"
        : "The requested time or service changed during checkout. Refund " +
          paymentId +
          " through Razorpay and record it in Wallet.\n\n" +
          emailOrigin() +
          "/?view=wallet",
    ],
  );
  jobs.push(job);
  return outcome;
}
