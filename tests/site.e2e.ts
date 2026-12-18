import { test, expect } from "@playwright/test";

test("portfolio credit stays centered on loading, dashboard and public pages", async ({
  page,
}) => {
  const credit = page.locator("footer.site-credit a");
  const check = async (left = 0) => {
    await expect(credit).toHaveText("Designed & Developed by: Anurag Yadav");
    await expect(credit).toHaveAttribute(
      "href",
      "https://anuragyadav2641.netlify.app",
    );
    await expect(credit).toHaveAttribute("target", "_blank");
    const offset = await credit.evaluate((link, inset) => {
      const box = link.getBoundingClientRect();
      return Math.abs(
        box.left + box.right - document.documentElement.clientWidth - inset,
      );
    }, left);
    expect(offset).toBeLessThan(2);
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api", async (route) => {
    await ready;
    await route.continue();
  });
  await page.goto("/?view=home", { waitUntil: "domcontentloaded" });
  try {
    await expect(page.locator(".loading")).toBeVisible();
    await check();
  } finally {
    release();
  }
  await page.locator(".sidebar").waitFor();
  await check(
    await page
      .locator(".sidebar")
      .evaluate((el) => el.getBoundingClientRect().width),
  );
  await page.setViewportSize({ width: 375, height: 812 });
  await check();
  for (const [path, selector] of [
    ["/book/aanya", ".public-box"],
    ["/doc", ".gd"],
    ["/u/aanya", ".creator-site"],
    ["/?view=welcome", ".landing"],
  ]) {
    await page.goto(path);
    await page.locator(selector).first().waitFor();
    await check();
  }
});
test("creator landing page, new-tab drafts, booking deep links and privacy", async ({
  page,
  browser,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await page.locator(".account").waitFor();
  const reset = () =>
    page.request.post("/api", {
      data: { action: "scenario", scenario: "reset" },
    });
  await reset();
  const visitor = await browser.newPage();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  try {
    await visitor.goto("/u/aanya");
    await expect(visitor.getByText(/Wellness coach/)).toBeVisible();
    await expect(visitor.locator(".site-top")).toHaveCount(0);
    await expect(visitor.getByText(/This creator sees page/)).toHaveCount(0);
    const credit = visitor.getByRole("link", {
      name: "Designed & Developed by: Anurag Yadav",
      exact: true,
    });
    await expect(credit).toHaveAttribute(
      "href",
      "https://anuragyadav2641.netlify.app",
    );
    await expect(credit).toHaveAttribute("target", "_blank");
    await expect(credit).toHaveAttribute("rel", /noopener/);
    await visitor.screenshot({
      path: info.outputPath("starter.png"),
      fullPage: true,
    });
    await visitor.getByRole("button", { name: "Members only" }).click();
    await expect(visitor.getByText(/Sunday market/)).toHaveCount(0);
    await visitor.getByRole("button", { name: "All", exact: true }).click();
    await visitor.getByRole("button", { name: "Open image 1" }).click();
    await visitor.getByRole("button", { name: "Next", exact: true }).click();
    await expect(visitor.getByText("Image 2 of 5")).toBeVisible();
    await visitor.keyboard.press("Escape");
    await visitor.getByRole("button", { name: "Subscribe" }).first().click();
    await visitor.getByLabel("Your email").fill("reader@example.org");
    await visitor.getByRole("button", { name: "Send message" }).click();
    await expect(visitor.getByText("Enquiry sent")).toBeVisible();
    await page.reload();
    const view = page.getByRole("link", { name: "View website", exact: true });
    await expect(view).toHaveAttribute("href", "/u/aanya");
    await expect(view).toHaveAttribute("target", "_blank");
    await button("Customize website").first().click();
    await page.getByRole("button", { name: /Inbox/ }).click();
    await expect(page.locator(".studio-fields")).toContainText(
      "reader@example.org",
    );
    await button("Feed").click();
    await page
      .getByRole("textbox", { name: "Post 1", exact: true })
      .fill("Weekend in the studio");
    await page
      .getByLabel("Gallery files")
      .setInputFiles(["public/person1.jpg", "public/wellness.jpg"]);
    await expect(page.locator(".site-thumbs img")).toHaveCount(2);
    await button("Offers").click();
    await page.getByLabel("Plan name 1").fill("Studio club");
    await page.getByLabel("Checkout URL 1").fill("https://example.org/club");
    await page.getByLabel("Event title").fill("Live from the studio");
    await button("Design").click();
    await button("Teal").click();
    await button("Content").click();
    const headline = "Mindful movement for busy people";
    await page.getByLabel("Headline").fill(headline);
    await page
      .getByLabel("Bio", { exact: true })
      .fill(
        "I help you build a sustainable practice with short, focused sessions. Bring your questions and we’ll work through them together.",
      );
    await page.getByLabel("Topics").fill("Yoga, Mobility, Nutrition");
    await page.getByLabel("Booking button").fill("Work with me");
    await button("Links").click();
    await button("Add link").click();
    await page.getByLabel("Link title 1").fill("Weekly field notes");
    await page.getByLabel("Link URL 1").fill("https://example.org/notes");
    await button("Add link").click();
    await page.getByLabel("Link title 2").fill("Studio videos");
    await page.getByLabel("Link URL 2").fill("https://example.org/video");
    await button("Move link 2 up").click();
    const tab = page.context().waitForEvent("page");
    await button("Preview").click();
    const preview = await tab;
    await expect(preview.getByText(headline)).toBeVisible();
    await button("Content").click();
    await page.getByLabel("Headline").fill(headline + "!");
    await expect(
      preview.getByText(headline + "!", { exact: true }),
    ).toBeVisible();
    await preview.close();
    await visitor.goto("/u/aanya");
    await expect(visitor.getByText(headline)).toHaveCount(0);
    await button("Save changes").click();
    await expect(page.getByText("Your website is live")).toBeVisible();
    await page.reload();
    await button("Design").waitFor();
    await page.screenshot({
      path: info.outputPath("editor.png"),
      animations: "disabled",
    });
    await visitor.reload();
    await expect(visitor.getByText(headline + "!")).toBeVisible();
    await expect(visitor.getByText("Studio videos")).toBeVisible();
    await expect(visitor.getByText("Weekend in the studio")).toBeVisible();
    await expect(visitor.getByText("Live from the studio")).toBeVisible();
    await expect(
      visitor.getByRole("link", { name: "Subscribe" }),
    ).toHaveAttribute("href", "https://example.org/club");
    await expect(visitor.locator(".site-gallery img")).toHaveCount(2);
    await expect(visitor.getByText("reader@example.org")).toHaveCount(0);
    await expect(
      visitor.getByRole("link", { name: "Work with me" }),
    ).toHaveAttribute("href", "/book/aanya");
    for (const width of [1920, 1440, 1024, 800, 640, 390, 320]) {
      await visitor.setViewportSize({ width, height: 900 });
      const grid = await visitor.locator(".site-columns").boundingBox();
      expect(grid!.width).toBeGreaterThan(width * 0.9);
      await visitor.screenshot({
        path: info.outputPath("site-" + width + ".png"),
        animations: "disabled",
        fullPage: true,
      });
      expect(
        await visitor.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    await visitor.getByRole("link", { name: /Voice call/ }).click();
    await expect(
      visitor.locator(".service-choice[aria-pressed=true]"),
    ).toContainText("Voice");
    await visitor.getByText("View creator website").click();
    await expect(visitor.getByText(headline + "!")).toBeVisible();
    await page.locator("input[type=file]").setInputFiles("public/wellness.jpg");
    await button("Replace cover").waitFor();
    await page.getByLabel("Public website").uncheck();
    await button("Unpublish website").click();
    await expect(page.getByText("Website saved privately")).toBeVisible();
    await visitor.reload();
    await expect(visitor.getByText("Website unavailable")).toBeVisible();
    await visitor.goto("/book/aanya");
    await expect(visitor.locator(".service-choice").first()).toBeVisible();
    await expect(visitor.getByText("View creator website")).toHaveCount(0);
    await page.reload();
    await button("Replace cover").waitFor();
    await page.getByLabel("Public website").check();
    await button("Content").click();
    await page.getByLabel("Show booking options").uncheck();
    await button("Publish website").click();
    await expect(page.getByText("Your website is live")).toBeVisible();
    await visitor.goto("/u/aanya");
    await expect(visitor.locator(".cover img")).toBeVisible();
    await expect(visitor.getByText("Book a call")).toHaveCount(0);
    await expect(visitor.getByText("Studio videos")).toBeVisible();
  } finally {
    await visitor.close();
    await reset();
  }
});
