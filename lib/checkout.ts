export type Order = { key: string; orderId: string; amount: number };
export type Proof = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type Checkout = new (options: Record<string, unknown>) => { open(): void };
declare global {
  interface Window {
    Razorpay?: Checkout;
  }
}

export async function openCheckout(
  order: Order,
  description: string,
  color: string,
  name: string,
  email: string,
) {
  if (!window.Razorpay) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        reject(
          new Error(
            "Could not load Razorpay. Check your connection and try again.",
          ),
        );
      };
      document.head.appendChild(script);
    });
  }
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw Error("Checkout unavailable. Try again.");
  return new Promise<Proof>((resolve, reject) => {
    new Razorpay({
      key: order.key,
      order_id: order.orderId,
      amount: order.amount,
      currency: "INR",
      name: "Creators.app",
      description,
      prefill: { name, email },
      theme: { color },
      handler: (proof: Proof) =>
        resolve({ ...proof, razorpay_order_id: order.orderId }),
      modal: {
        ondismiss: () =>
          reject(
            new Error(
              "Checkout closed. Your booking request hasn’t been submitted.",
            ),
          ),
      },
    }).open();
  });
}

export async function verifyCheckout(
  proof: Proof,
): Promise<"requested" | "refund_due"> {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt)
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    const res = await fetch("/api/razorpay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(proof),
      signal: AbortSignal.timeout(12000),
    }).catch(() => null);
    if (res?.ok) {
      const data = await res.json();
      if (data.outcome === "requested" || data.outcome === "refund_due")
        return data.outcome;
    }
    if (res && res.status < 500) break;
  }
  throw Error(
    "Payment verification is pending. Don’t pay again. Check the status or contact the creator with reference " +
      proof.razorpay_payment_id +
      ".",
  );
}
