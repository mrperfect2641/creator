import { test, expect } from "@playwright/test";
import { defaults, dateKey, local, slots } from "../lib/model";
test("admin access, account activity and booking history", async ({
  page,
  browser,
}, info) => {
  const username = "audit" + Date.now(),
    email = username + "@example.org";
  const headers = {
    "x-real-ip": "13.232.0.1",
    origin: "http://127.0.0.1:3037",
  };
  await page.setExtraHTTPHeaders({ "x-real-ip": headers["x-real-ip"] });
  async function post(action: string, data: object = {}) {
    const r = await page.request.post("/api", {
      headers,
      data: { action, ...data },
    });
    expect(r.ok(), await r.text()).toBeTruthy();
  }
  const report = () =>
    page.request.post("/api/control", { headers, data: { action: "report" } });
  await post("register", { email, password: "Start!123" });
  await post("profile", {
    profile: {
      first: "Alex",
      last: "Reed",
      username,
      photo: "/person1.jpg",
      font: "Inter",
      color: "#123456",
    },
  });
  const config = defaults();
  await post("config", { original: config, config });
  const service = config.services[0],
    now = Date.now();
  const start = Array.from({ length: 10 }, (_, i) =>
    slots(
      dateKey(local(now + (2 + i) * 86400000, config.zone)),
      config,
      service.duration,
      [],
      now,
    ),
  ).flat()[0];
  await post("schedule", {
    ...service,
    start,
    service: 0,
    name: "Sample guest",
    handle: "client@example.org",
    message: "private booking text",
  });
  expect((await report()).status()).toBe(401);
  await page.goto("/?view=home");
  await page.locator("aside").getByText("Messages", { exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Messages", exact: true }),
  ).toBeVisible();
  const guest = await browser.newPage();
  const waitView = guest.waitForResponse(
    (r) =>
      r.url().endsWith("/api") &&
      r.request().postDataJSON().event === "Viewed chapter",
  );
  await guest.goto("/doc#pricing");
  expect((await waitView).ok()).toBe(true);
  await guest.close();
  const read = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api") &&
      r.request().postDataJSON().event === "Viewed chapter",
  );
  await page.goto("/doc#hours");
  expect((await read).ok()).toBe(true);
  await page.getByRole("button", { name: /Enlarge screenshot/ }).click();
  await page.keyboard.press("Escape");
  await page.goto("/master-admin");
  await page.getByLabel("Username").fill("operator");
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("p[role=alert]")).toContainText("Incorrect");
  await page.getByLabel("Password").fill(process.env.ADMIN_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("admin.png") });
  const { overview } = await (await report()).json();
  expect(overview.totals.readers).toBeGreaterThan(0);
  expect(overview.totals.guests).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Today" }).click();
  await expect(page.locator(".op-graph button")).toHaveCount(1);
  await expect(page.getByText("vs yesterday")).toBeVisible();
  await page.getByRole("button", { name: "Yesterday" }).click();
  await expect(page.locator(".op-graph button")).toHaveCount(1);
  await expect(page.getByText("vs the day before")).toBeVisible();
  await page.getByRole("button", { name: "30 days" }).click();
  await expect(page.locator(".op-graph button")).toHaveCount(30);
  await page.getByLabel("Rank by").selectOption("clicks");
  await page
    .locator(".op-ranking")
    .getByText("Messages", { exact: true })
    .click();
  await expect(page.locator("tbody")).toContainText("Clicked Messages");
  await page.getByLabel("Rank by").selectOption("guide");
  await page.getByLabel("Trend metric").selectOption("docs");
  await page.locator(".op-graph button").last().click();
  await expect(page.locator("tbody")).toContainText("Viewed chapter");
  await page.getByRole("button", { name: "Guide", exact: true }).click();
  await expect(page.locator("tbody")).toContainText("Set your availability");
  await expect(page.locator("tbody")).toContainText("Opened screenshot");
  await page.getByLabel("Audience").selectOption("Guests");
  await expect(page.locator("tbody")).toContainText("Guest reader");
  await expect(page.locator("tbody")).not.toContainText(email);
  await page.getByRole("button", { name: "Accounts", exact: true }).click();
  await page.getByLabel("Search creators").fill(username);
  await page.getByText(email, { exact: true }).click();
  await expect(page.locator("tbody")).toContainText("Messages");
  await expect(page.locator("tbody")).toContainText("Viewed page");
  await expect(page.locator("tbody")).toContainText("Scheduled a call");
  await page
    .locator(".opslist")
    .screenshot({ path: info.outputPath("detail.png") });
  await expect(page.locator("tbody")).not.toContainText(headers["x-real-ip"]);
  await page.getByText("Show IPs").click();
  await expect(page.locator("tbody")).toContainText("Mumbai");
  await expect(page.locator("tbody")).toContainText(headers["x-real-ip"]);
  await page.getByRole("button", { name: "Bookings", exact: true }).click();
  await expect(page.locator("tbody")).toContainText("Sample guest");
  await expect(page.locator("tbody")).not.toContainText("private booking text");
  await page.getByLabel("Date field").selectOption("1");
  await page.getByLabel("Call date").fill("2000-01-01");
  await expect(page.getByText("No matching records")).toBeVisible();
  await page.getByText("Clear filters").click();
  await expect(page.locator("tbody")).toContainText("Sample guest");
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.getByText("Sign out").click();
  await expect(page.getByLabel("Username")).toBeVisible();
  expect((await report()).status()).toBe(401);
});
