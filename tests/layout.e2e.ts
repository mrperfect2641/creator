import { test, expect } from "@playwright/test";
test("responsive screens", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [width, height] of [
    [1440, 1000],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    for (const view of [
      "bookings",
      "availability",
      "welcome",
      "customize",
      "pricing",
      "history",
      "public",
    ]) {
      await page.goto(view === "public" ? "/book/aanya" : "/?view=" + view);
      await expect(page.locator("h1").first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: info.outputPath(view + width + ".png"),
        fullPage: true,
        animations: "disabled",
      });
      expect
        .soft(
          await page.evaluate(() => document.documentElement.scrollWidth),
          view,
        )
        .toBeLessThanOrEqual(width);
    }
  }
  expect(errors).toEqual([]);
});
