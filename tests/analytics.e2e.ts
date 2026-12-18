import { test, expect } from "@playwright/test";
test("real page visits, conversion, creator-only activity and responsive reports", async ({
  page,
  browser,
}, info) => {
  await page.goto("/");
  await page.locator(".account").waitFor();
  const reset = async () => {
    for (const scenario of ["reset", "empty"])
      expect(
        (
          await page.request.post("/api", {
            data: { action: "scenario", scenario },
          })
        ).ok(),
      ).toBeTruthy();
  };
  await reset();
  const visitor = await browser.newPage({
    extraHTTPHeaders: { "x-forwarded-for": "8.8.8.8, 13.232.0.1" },
  });
  const report = async () => {
    const r = await page.request.post("/api", {
      data: { action: "analytics", days: 30 },
    });
    expect(r.ok()).toBeTruthy();
    return r.json();
  };
  try {
    expect(
      (
        await visitor.request.post("/api", {
          data: { action: "analytics", days: 30 },
        })
      ).ok(),
    ).toBeFalsy();
    await page.goto("/u/aanya");
    await page.getByText(/Wellness coach/).waitFor();
    await visitor.goto("/u/aanya");
    await expect.poll(async () => (await report()).current?.views).toBe(1);
    await visitor.reload();
    await expect.poll(async () => (await report()).current?.views).toBe(2);
    await visitor.getByRole("link", { name: /Book a 1:1 call/ }).click();
    await visitor.locator(".time-grid button").first().click();
    await visitor.getByLabel("Full name").fill("Visitor Test");
    await visitor.getByLabel("Email").fill("analytics@example.org");
    await visitor.getByRole("button", { name: "Request call" }).click();
    await expect(visitor.getByText("Request sent")).toBeVisible();
    const hidden = await report();
    expect(
      hidden.events.every(
        (e: { ip: string | null; city: string | null }) =>
          e.ip === null && e.city === null,
      ),
    ).toBe(true);
    const revealed = await (
      await page.request.post("/api", {
        data: { action: "analytics", days: 30, showIp: true },
        headers: { "x-real-ip": "8.8.8.8" },
      })
    ).json();
    expect(revealed.ipStatus).toBe("active");
    expect(revealed.events[0].city).toBe("Mumbai");
    expect(revealed.events).toHaveLength(5);
    for (const event of revealed.events) expect(event.ip).toBe("13.232.0.1");
    expect((await report()).current).toMatchObject({
      views: 2,
      visitors: 1,
      clickers: 1,
      clicks: 1,
      forms: 1,
      requests: 1,
      converted: 1,
    });
    await page.goto("/?view=analytics");
    await expect(page.locator(".ins-convert")).toContainText("100%");
    await expect(page.locator(".ins-log")).not.toContainText("13.232.0.1");
    await page.getByRole("button", { name: "Show IPs" }).click();
    await expect(page.locator(".ins-log")).toContainText("13.232.0.1");
    await page.getByLabel("Analytics date range").selectOption("7");
    await expect(page.locator(".ins-plot button")).toHaveCount(7);
    const download = page.waitForEvent("download");
    await page.getByText("Export CSV").click();
    expect((await download).suggestedFilename()).toMatch(/traffic-.*csv/);
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 950 });
      await page.screenshot({
        path: info.outputPath("analytics-" + width + ".png"),
        fullPage: true,
        animations: "disabled",
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    const change = async (action: string, params = {}) => {
      const response = await page.request.post("/api", {
        data: { action, ...params },
      });
      expect(response.ok()).toBeTruthy();
      return response.json();
    };
    const { calls } = await change("load");
    await change("accept", { id: calls[0].id });
    const live = await change("scenario", { scenario: "live" });
    const { id, price } = live.calls.find(
      (c: { id: string }) => c.id === "kabir",
    );
    await change("join", { id });
    await change("finish", { id });
    await page.reload();
    await expect(page.locator(".ins-income strong")).toHaveText(
      "₹" + price.toLocaleString("en-IN"),
    );
    await expect(page.locator(".ins-calls .ins-grid b")).toHaveText([
      "0",
      "1",
      "1",
      "1",
    ]);
    await expect(page.locator(".ins-outcomes b").first()).toHaveText("2");
  } finally {
    await visitor.close();
    await reset();
  }
});
