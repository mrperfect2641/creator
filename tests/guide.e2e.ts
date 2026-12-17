import { test, expect } from "@playwright/test";
import { chapters } from "../app/doc/chapters";
import { newWorkspace } from "../lib/model";
test("guide is reachable before and after registration", async ({ page }) => {
  let signed = false;
  await page.route("**/api", (r) =>
    r.fulfill({ json: signed ? newWorkspace(true) : null }),
  );
  for (const width of [1440, 940, 830, 390]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/?view=welcome");
    const link = page.getByRole("link", { name: /creator guide/i });
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute("href", "/doc");
    await expect(link).toHaveAttribute("target", "_blank");
  }
  signed = true;
  await page.setViewportSize({ width: 1300, height: 850 });
  await page.goto("/?view=bookings");
  await expect(
    page.getByRole("link", { name: "Creator guide" }),
  ).toHaveAttribute("href", "/doc");
});
test("creator guide search, chapter links, screenshots and checklist", async ({
  page,
  context,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/doc");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your first booking",
  );
  await page.getByRole("checkbox", { name: "Complete profile" }).check();
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Complete profile" }),
  ).toBeChecked();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: info.outputPath("desktop.png"),
    animations: "disabled",
  });
  await page.keyboard.press("/");
  const search = page.getByRole("searchbox");
  await search.fill("reset password");
  await page.getByRole("link", { name: /I forgot my password/ }).click();
  await expect(page).toHaveURL(/#help-1$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Troubleshooting",
  );
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(page.url());
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your first booking",
  );
  await page.getByRole("button", { name: /Enlarge screenshot/ }).click();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.getByRole("button", { name: "Fit image" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("checkbox", { name: "Complete profile" }),
  ).toBeChecked();
  await page.screenshot({
    path: info.outputPath("phone.png"),
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Browse topics" }).click();
  await page.getByRole("link", { name: "Set your availability" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Set your availability",
  );
  await page.setViewportSize({ width: 320, height: 720 });
  for (const chapter of chapters) {
    await page.goto("/doc#" + chapter.id);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      chapter.title,
    );
    const imgs = page.locator(".gd-shot img");
    await expect(imgs).toHaveCount(
      chapter.sections.filter((s) => s.image).length,
    );
    for (const img of await imgs.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect
        .poll(() => img.evaluate((e) => (e as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      chapter.id,
    ).toBeLessThanOrEqual(320);
  }
});
