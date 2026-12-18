import { dispatchMail, getPool } from "@/lib/auth";
import { ids, settle, signed } from "@/lib/razorpay";

export async function POST(req: Request) {
  const signature = req.headers.get("x-razorpay-signature");
  const webhook = signature !== null;
  const reader = req.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 131072) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    chunks.push(value);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (webhook && !signed(raw, signature, process.env.RAZORPAY_WEBHOOK_SECRET))
    return new Response(null, { status: 403 });
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (webhook && data?.event !== "payment.captured")
    return new Response(null, { status: 204 });
  const entity = data?.payload?.payment?.entity;
  const parsed = ids.safeParse(
    webhook
      ? { razorpay_order_id: entity?.order_id, razorpay_payment_id: entity?.id }
      : data,
  );
  if (!parsed.success)
    return new Response(null, { status: webhook ? 204 : 400 });
  const { razorpay_order_id: order, razorpay_payment_id: payment } =
    parsed.data;
  if (
    !webhook &&
    (typeof data.razorpay_signature !== "string" ||
      !signed(
        order + "|" + payment,
        data.razorpay_signature,
        process.env.RAZORPAY_KEY_SECRET,
      ))
  )
    return new Response(null, { status: 403 });
  const db = await getPool().connect();
  try {
    const jobs: string[] = [];
    await db.query("BEGIN");
    const outcome = await settle(db, order, payment, jobs);
    await db.query("COMMIT");
    await dispatchMail(jobs);
    if (outcome === "unknown" && webhook)
      return new Response(null, { status: 204 });
    if (outcome === "invalid" || outcome === "unknown")
      return new Response(null, { status: 409 });
    if (outcome === "unconfirmed") return new Response(null, { status: 503 });
    return Response.json({ outcome });
  } catch {
    await db.query("ROLLBACK").catch(() => {});
    console.error("Razorpay reconciliation failed", order);
    return new Response(null, { status: 503 });
  } finally {
    db.release();
  }
}
