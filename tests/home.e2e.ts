import { test, expect } from "@playwright/test";
test("Home overview, booking actions, traffic, inbox links and setup", async ({
  page,
  browser,
}, info) => {
  await page.goto("/");
  await page.locator(".account").waitFor();
  const scenario = async (scenario: string) =>
    expect(
      (
        await page.request.post("/api", {
          data: { action: "scenario", scenario },
        })
      ).ok(),
    ).toBeTruthy();
  const home = async () => {
    await page.goto("/?view=home");
    await page.locator(".dash-week").waitFor();
  };
  const visitor = await browser.newPage();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  try {
    await scenario("reset");
    await visitor.goto("/u/aanya");
    await visitor.getByRole("button", { name: "Send enquiry" }).click();
    await visitor.getByLabel("Your email").fill("reader@example.org");
    await visitor.getByLabel("Message").fill("Can we book a workshop?");
    await visitor.getByRole("button", { name: "Send message" }).click();
    await expect(visitor.getByText("Enquiry sent")).toBeVisible();
    await home();
    await expect(page.locator(".dash-series b").first()).toHaveText("1");
    await expect(page.locator(".dash-stat strong")).toHaveText([
      "2",
      "3",
      "24",
      "₹0",
    ]);
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 960 });
      await page.screenshot({
        path: info.outputPath("home-" + width + ".png"),
        animations: "disabled",
        fullPage: true,
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    await page.setViewportSize({ width: 1440, height: 960 });
    const dismiss = button("Dismiss reminder");
    if (await dismiss.isVisible()) await dismiss.click();
    await page.locator(".dash-week button").first().click();
    await expect(page.locator(".dash-agenda .dash-line")).toHaveCount(1);
    await button("Show all").click();
    await page
      .locator(".dash-line")
      .filter({ hasText: "Priya Sharma" })
      .first()
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Accept", exact: true })
      .click();
    await expect(page.locator(".dash-stat strong").first()).toHaveText("1");
    await page.locator("a[href*='thread=priya']").click();
    await expect(page.locator(".msg-person")).toContainText("Priya Sharma");
    await home();
    await button("Enquiries · 1").click();
    await page.getByRole("link", { name: /reader@example.org/ }).click();
    await expect(page.locator(".studio-fields")).toContainText(
      "Can we book a workshop?",
    );
    await scenario("empty");
    await home();
    await expect(page.getByText("Your schedule is open")).toBeVisible();
    await page.screenshot({
      path: info.outputPath("empty.png"),
      fullPage: true,
      animations: "disabled",
    });
    await scenario("setup");
    await home();
    await page.locator(".dash-tools button").click();
    await expect(page).toHaveURL(/view=availability/);
  } finally {
    await visitor.close();
    await scenario("reset");
  }
});
