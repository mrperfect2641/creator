import { test, expect } from "@playwright/test";
test("wallet tracks external payments separately from call value", async ({
  page,
  browser,
}, info) => {
  await page.goto("/");
  await page.locator(".account").waitFor();
  const post = (action: string, params = {}) =>
    page.request.post("/api", { data: { action, ...params } });
  await post("scenario", { scenario: "reset" });
  const fan = await browser.newPage();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  try {
    await fan.goto("/book/aanya");
    await fan.locator(".time-grid button").first().click();
    await fan.getByRole("checkbox").check();
    await fan.getByLabel("Brand name").fill("Studio North");
    await fan.getByLabel("Contact name").fill("Ria Roy");
    await fan.getByLabel("Email").fill("ria@example.org");
    await fan.getByRole("button", { name: "Request call" }).click();
    await expect(fan.getByText("Request sent")).toBeVisible();
    const { calls } = await (await post("load")).json();
    const id = calls[0].id;
    await page.goto("/?view=wallet");
    const net = page.locator(".wal-hero strong");
    await expect(net).toHaveText("₹0");
    await page.getByLabel("Search payments").fill("studio north");
    await page.locator(".wal-row").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Ria Roy");
    await button("Record payment").click();
    await dialog.getByLabel("Amount").fill("500");
    await dialog.getByLabel("Paid by").fill("North Finance");
    await dialog.getByLabel("Method").selectOption("UPI");
    await dialog.getByLabel("Reference").fill("demo-ref-123");
    await button("Save payment").click();
    await expect(dialog.getByText("Partial", { exact: true })).toBeVisible();
    await expect(net).toHaveText("₹500");
    const { receipts } = (await (await post("load")).json()).calls[0];
    const entry = receipts[0];
    expect(
      (await post("receipt", { id, entry, revision: "" })).ok(),
    ).toBeFalsy();
    expect(
      (
        await post("receipt", {
          id,
          entry: { ...entry, amount: 501, kind: "Refund" },
          revision: entry.id,
        })
      ).ok(),
    ).toBeFalsy();
    const pub = await fan.request.post("/api", {
      data: { action: "public", username: "aanya" },
    });
    expect(await pub.text()).not.toContain("demo-ref-123");
    await button("Record refund").click();
    await dialog.getByLabel("Amount").fill("150");
    await button("Save refund").click();
    await expect(net).toHaveText("₹350");
    await button("Void last entry").click();
    await button("Confirm void").click();
    await expect(net).toHaveText("₹500");
    await page.reload();
    await expect(net).toHaveText("₹500");
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 910 });
      await page.screenshot({
        path: info.outputPath("wallet-" + width + ".png"),
        animations: "disabled",
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    await page.getByLabel("Payment or call status").selectOption("Partial");
    await expect(page.locator(".wal-row")).toHaveCount(1);
    const download = page.waitForEvent("download");
    await button("Export CSV").click();
    expect((await download).suggestedFilename()).toMatch(/wallet-.*csv/);
    await page.locator(".wal-row").click();
    await expect(dialog).toContainText("demo-ref-123");
    await expect(dialog).toContainText("Voided");
    await expect(dialog).toContainText("North Finance");
    expect((await post("accept", { id })).ok()).toBeTruthy();
    expect((await post("cancel", { id })).ok()).toBeTruthy();
    await page.reload();
    await page.getByLabel("Payment or call status").selectOption("Refund due");
    await expect(page.locator(".wal-row")).toContainText("North Finance");
    await page.locator(".wal-row").click();
    await button("Record refund").click();
    await button("Save refund").click();
    await expect(net).toHaveText("₹0");
    await expect(dialog).toContainText("Refunded");
  } finally {
    await fan.close();
    await post("scenario", { scenario: "reset" });
  }
});
