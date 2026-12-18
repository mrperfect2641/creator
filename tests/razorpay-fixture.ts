import { createServer } from "node:http";
import { createHmac, randomBytes } from "node:crypto";
import { expect, type Page } from "@playwright/test";

export async function pay(page: Page, rupees: number) {
  const suffix = randomBytes(8).toString("hex");
  const order = "order_" + suffix,
    payment = "pay_" + suffix;
  const sign = (key: string, body: string) =>
    createHmac("sha256", key).update(body).digest("hex");
  const proof = {
    razorpay_order_id: order,
    razorpay_payment_id: payment,
    razorpay_signature: sign("local-secret", order + "|" + payment),
  };
  let amount = 0;
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk);
    res.setHeader("Content-Type", "application/json");
    if (req.url === "/orders" && req.method === "POST") {
      const body = JSON.parse(Buffer.concat(chunks).toString());
      amount = body.amount;
      res.end(JSON.stringify({ id: order, amount, currency: body.currency }));
    } else if (req.url === "/payments/" + payment) {
      res.end(
        JSON.stringify({
          id: payment,
          order_id: order,
          amount,
          currency: "INR",
          captured: true,
          status: "captured",
          amount_refunded: 0,
        }),
      );
    } else {
      res.statusCode = 404;
      res.end();
    }
  });
  await new Promise<void>((resolve) =>
    server.listen(25487, "127.0.0.1", resolve),
  );
  try {
    const data = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: payment, order_id: order } } },
    });
    const webhook = (secret: string) =>
      page.request.post("/api/razorpay", {
        data,
        headers: {
          "content-type": "application/json",
          "x-razorpay-signature": sign(secret, data),
        },
      });
    let verifiedByWebhook = false;
    await page.route("**/api/razorpay", async (route) => {
      // Complete the order without the browser proof, then let the browser retry.
      expect((await webhook("wrong")).status()).toBe(403);
      expect(await (await webhook("local-webhook")).json()).toEqual({
        outcome: "requested",
      });
      verifiedByWebhook = true;
      await route.continue();
    });
    await page.route("**/api", async (route) => {
      const body = route.request().postDataJSON();
      if (body.action === "request") {
        const altered = await page.request.post("/api", {
          data: { ...body, price: 1 },
        });
        expect(altered.status()).toBe(400);
        expect(amount).toBe(0);
      }
      await route.continue();
    });
    await page.route("https://checkout.razorpay.com/v1/checkout.js", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `window.Razorpay=class {
          constructor(options){this.options=options}
          open(){
            const {description,prefill,amount,currency,handler}=this.options;
            const modal=document.createElement("dialog");
            modal.textContent=[description,prefill.name,prefill.email,amount,currency].join(" ");
            const pay=document.createElement("button");
            pay.textContent="Complete test payment";
            pay.onclick=()=>{modal.close();handler(${JSON.stringify(proof)})};
            modal.append(pay);
            document.body.append(modal);
            modal.showModal();
          }
        }`,
      }),
    );
    await page
      .getByRole("button", { name: "Request call", exact: true })
      .click();
    const popup = page.getByRole("dialog");
    await expect(popup).toContainText("Video call · 30 min");
    await expect(popup).toContainText(
      "Guest Roy test@example.org " + rupees * 100 + " INR",
    );
    await expect(page.getByText("Request sent")).toHaveCount(0);
    await popup.getByRole("button", { name: "Complete test payment" }).click();
    await expect(page.getByText("Request sent")).toBeVisible();
    expect(verifiedByWebhook).toBe(true);
    expect(amount).toBe(rupees * 100);
    const post = (data: object) => page.request.post("/api/razorpay", { data });
    expect(
      (await post({ ...proof, razorpay_signature: "0".repeat(64) })).status(),
    ).toBe(403);
    expect((await post(proof)).ok()).toBeTruthy();
    const replay = await webhook("local-webhook");
    expect(replay.ok()).toBeTruthy();
    return payment;
  } finally {
    server.close();
  }
}
