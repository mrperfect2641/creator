import { test, expect, type Page } from "@playwright/test";
import { pay } from "./razorpay-fixture";
function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}
test("create account, crop, configure hours, publish, request, approve and sign back in", async ({
  page,
  browser,
}) => {
  const username = "test" + Date.now(),
    email = username + "@example.org",
    password = "Creator!42";
  await page.request.post("/api", { data: { action: "logout" } });
  await page.goto("/?view=welcome");
  await button(page, "Join as a Creator").click();
  await page.getByLabel("Email", { exact: true }).fill("wrong");
  await button(page, "Continue with Email").click();
  await expect(page.getByRole("alert")).toContainText("including @");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await button(page, "Continue with Email").click();
  await page.getByLabel("Password", { exact: true }).fill("test");
  await button(page, "Create account").click();
  await expect(page.getByRole("alert")).toContainText("8+");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await button(page, "Create account").click();
  await expect(page.getByRole("heading", { name: "Account created",level:1 })).toBeVisible();
  await page.getByLabel("First name").fill("Mira");
  await page.getByLabel("Last name").fill("Roy");
  await page.getByLabel("Username").fill("aanya");
  await expect(page.getByText("This username is already taken.")).toBeVisible();
  await page.getByLabel("Username").fill(username);
  await button(page, "Continue").click();
  await expect(page.getByText("A profile photo is required.")).toBeVisible();
  await page.locator("input[type=file]").setInputFiles("public/person1.jpg");
  await button(page, "Save photo").click();
  await button(page, "Continue").click();
  await button(page, "Charcoal").click();
  await button(page, "Complete building the website").click();
  await button(page, "Set up bookings").click();
  await button(page, "Copy Monday").click();
  await page
    .getByRole("checkbox", { name: /Tuesday/ })
    .last()
    .check();
  await button(page, "Copy to Tuesday").click();
  await button(page, "Pricing").click();
  await expect(page.getByText("Save changes to availability?")).toBeVisible();
  await button(page, "Stay on availability").click();
  await button(page, "Add hours for Monday").click();
  await button(page, "Keep slot").click();
  await button(page, "Bookings").first().click();
  await button(page, "Keep editing").click();
  await button(page, "Save availability").click();
  await page.getByLabel("Price (₹)").first().fill("1800");
  await button(page, "Save and finish").click();
  await expect(page.getByText("You’re all caught up")).toBeVisible();
  const fan = await browser.newPage();
  await fan.goto("http://127.0.0.1:3037/book/" + username);
  await fan.locator(".time-grid button").first().click();
  await fan.getByLabel("Full name").fill("Guest Roy");
  await fan.getByLabel("Email").fill("test@example.org");
  await fan.getByLabel("Message").fill("Looking forward to it!");
  const reference=await pay(fan,1800);
  const workspace=await (await page.request.post("/api",{data:{action:"load"}})).json();
  expect(workspace.calls).toHaveLength(1);
  expect(workspace.calls[0].receipts).toMatchObject([{method:"Razorpay",amount:1800,reference}]);
  await fan.close();
  await page.reload();
  await page.locator("article").getByText("Guest Roy").waitFor();
  await button(page, "View details").click();
  await expect(
    page
      .getByRole("dialog")
      .getByText("Looking forward to it!", { exact: true }),
  ).toBeVisible();
  await page.getByRole("dialog").getByText("Accept", { exact: true }).click();
  await expect(page.locator(".upcoming")).toContainText("Guest Roy");
  await page.goto("/?view=welcome");
  await expect(button(page, "Visit dashboard")).toBeVisible();
  await expect(button(page, "Sign in")).toHaveCount(0);
  await expect(button(page, "Join as a Creator")).toHaveCount(0);
  await button(page, "Visit dashboard").click();
  await expect(page.locator(".upcoming")).toContainText("Guest Roy");
  await page.locator(".account").click();
  await button(page, "Sign out").click();
  await page.getByRole("dialog").getByText("Sign out", { exact: true }).click();
  await button(page, "Sign in").click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await button(page, "Continue with Email").click();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await button(page, "Log in").click();
  await expect(page.locator(".upcoming")).toContainText("Guest Roy");
});
test("sample dashboard actions, refunds, duplicate requests and lobby", async ({
  page,
}) => {
  const scenario = async (scenario: string) => {
    const res = await page.request.post("/api", {
      data: { action: "scenario", scenario },
    });
    expect(res.ok()).toBeTruthy();
    await page.reload();
  };
  await page.goto("/");
  await page.locator(".account").waitFor();
  await scenario("reset");
  try {
    await button(page, "Decline").first().click();
    await button(page, "Decline request").click();
    await button(page, "Undo").click();
    await expect(page.locator("article")).toHaveCount(2);
    await scenario("conflict");
    await button(page, "Accept").first().click();
    await expect(page.locator("article")).toHaveCount(2);
    await expect(button(page, "Accept").first()).toBeDisabled();
    await button(page, "Cancel all upcoming calls").click();
    await button(page, "Confirm cancellation").click();
    await expect(page.getByText("No upcoming calls")).toBeVisible();
    await scenario("live");
    await page.locator(".next-card button").click();
    await page.getByRole("dialog").getByText("Join call").click();
    await button(page, "End call").click();
    await expect(page.getByText("No upcoming calls")).toBeVisible();
  } finally {
    await scenario("reset");
  }
});
test("mobile OTP failure, success and sign out", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.request.post("/api", { data: { action: "logout" } });
  await page.goto("/?view=welcome");
  await button(page, "Sign in").click();
  await button(page, "Use mobile number").click();
  await page.getByLabel("Mobile number").fill("9990000123");
  await button(page, "Send code").click();
  await page.getByLabel("Digit 1").fill("111111");
  await button(page, "Verify").click();
  await expect(page.getByRole("alert")).toContainText("didn’t match");
  await page.getByLabel("Digit 1").fill("482916");
  await button(page, "Verify").click();
  await expect(
    page.getByRole("dialog", { name: "Complete your profile" }).locator("h1"),
  ).toHaveText("Complete your profile");
  await button(page, "Sign out").click();
  await expect(button(page, "Sign in")).toBeVisible();
});
test("date conflict warning, copied schedule persistence, brand calls and reminders", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".account").waitFor();
  async function scenario(scenario: string) {
    expect(
      (
        await page.request.post("/api", {
          data: { action: "scenario", scenario },
        })
      ).ok(),
    ).toBeTruthy();
    await page.reload();
  }
  await scenario("reset");
  try {
    await button(page, "Manage availability & pricing").click();
    await button(page, "Add unavailable days").click();
    await page
      .locator(".rdp-day:not(.rdp-disabled) .rdp-day_button")
      .first()
      .click();
    await expect(
      page.getByText(/booked call\(s\) fall on these days/),
    ).toBeVisible();
    await page.getByLabel("Note for yourself (optional)").fill("Family day");
    await page
      .getByRole("dialog")
      .getByText("Add unavailable days", { exact: true })
      .last()
      .click();
    await button(page, "Save availability").click();
    await expect(page.getByText(/Availability saved/)).toBeVisible();
    await page.reload();
    await expect(page.getByText("Family day")).toBeVisible();
    await button(page, "Bookings").first().click();
    await expect(page.locator(".upcoming")).toContainText("Kabir");
    await button(page, "Schedule a brand call").click();
    await page.getByLabel("Brand name").fill("Studio One");
    await page.getByLabel("Contact email").fill("studio@gmail");
    await button(page, "Schedule call").click();
    await expect(page.getByRole("alert")).toContainText(".com or .in");
    await page.getByLabel("Contact email").fill("studio");
    await button(page, "Schedule call").click();
    await expect(page.getByRole("alert")).toContainText("including @");
    await page.getByLabel("Contact email").fill("studio@example.com");
    await button(page, "Schedule call").click();
    await expect(page.locator(".upcoming")).toContainText("Studio One");
    await scenario("soon");
    await button(page, "Home").click();
    await expect(button(page, "Open lobby")).toBeVisible();
    await button(page, "Remind me in 5 min").click();
    await expect(button(page, "Open lobby")).not.toBeVisible();
  } finally {
    await scenario("reset");
  }
});
test("failed photo retry opens a picker and new photo can be cropped", async ({
  page,
}) => {
  await page.goto("/?view=profile");
  const file = page.locator("input[type=file]");
  await file.setInputFiles({
    name: "too-large.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(5 * 1024 * 1024),
  });
  await expect(page.getByText(/under 5 MB/)).toBeVisible();
  await file.setInputFiles({
    name: "broken.png",
    mimeType: "image/png",
    buffer: Buffer.from("invalid image"),
  });
  await expect(
    page.getByRole("heading", { name: "Upload failed", exact: true }),
  ).toBeVisible();
  const pick = page.waitForEvent("filechooser");
  await button(page, "Try again").click();
  await (await pick).setFiles("public/person1.jpg");
  await button(page, "Save photo").click();
  await expect(page.locator(".profile-box").getByRole("alert")).toHaveCount(0);
  await expect(page.locator(".upload img")).toHaveAttribute(
    "src",
    /^data:image/,
  );
});
test("website fonts and colors update the preview", async ({ page }) => {
  await page.goto("/?view=customize");
  for (const font of ["Geist", "Figtree", "DM Sans", "Urbanist"]) {
    await page.locator(".font-option").filter({ hasText: font }).click();
    await expect(page.locator(".web-preview")).toHaveCSS(
      "font-family",
      new RegExp(font),
    );
  }
  await button(page, "Orange").click();
  await expect(page.locator(".cover")).toHaveCSS(
    "background-color",
    "rgb(197, 71, 19)",
  );
});
test("decline, completed refund, history and late reminder", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".account").waitFor();
  async function scenario(scenario: string) {
    expect(
      (
        await page.request.post("/api", {
          data: { action: "scenario", scenario },
        })
      ).ok(),
    ).toBeTruthy();
    await page.reload();
  }
  await scenario("reset");
  try {
    await button(page, "View details").first().click();
    await expect(page.getByRole("dialog")).toContainText("First-time booking");
    await page
      .getByRole("dialog")
      .getByText("Decline", { exact: true })
      .click();
    await button(page, "Decline request").click();
    await expect(page.getByLabel("Booking summary")).toContainText(
      "Earned from calls",
    );
    await expect(page.getByText(/Priya refunded/)).toBeVisible({
      timeout: 16000,
    });
    await button(page, "Past calls").click();
    await page.getByText("Priya Sharma", { exact: true }).first().click();
    await expect(page.getByRole("dialog")).toContainText("refunded");
    await scenario("late");
    await expect(page.getByText(/Kabir is waiting/)).toBeVisible();
    await button(page, "Dismiss").click();
  } finally {
    await scenario("reset");
  }
});
test("centered call details and navigation", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.locator(".account").waitFor();
  expect(
    (
      await page.request.post("/api", {
        data: { action: "scenario", scenario: "reset" },
      })
    ).ok(),
  ).toBeTruthy();
  await page.reload();
  const dialog = page.getByRole("dialog");
  async function centered() {
    await expect(dialog).toBeVisible();
    await expect
      .poll(async () =>
        dialog.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.left > 8 &&
            r.top > 8 &&
            Math.abs(r.x + r.width / 2 - innerWidth / 2) < 1 &&
            Math.abs(r.y + r.height / 2 - innerHeight / 2) < 1
          );
        }),
      )
      .toBe(true);
  }
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await button(page, "Details").first().click();
    await centered();
    await expect(dialog).toContainText("Confirmed");
    await expect(dialog.locator(".call-schedule")).toBeVisible();
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await expect(
      dialog.getByRole("button", { name: "Cancel call" }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath("call-" + width + ".png"),
      animations: "disabled",
    });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    if (width === 390) {
      await button(page, "Open navigation").click();
      await centered();
      await dialog.getByRole("button", { name: "Close", exact: true }).click();
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await button(page, "View details").first().click();
  await centered();
  await expect(dialog).not.toHaveClass(/drawer/);
  await page.keyboard.press("Escape");
  await button(page, "Past calls").click();
  await page.locator("button.line").first().click();
  await centered();
});

test("messages inbox saves notes and stars, keeps entries private and opens bookings", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.locator(".account").waitFor();
  const post = (data: object) => page.request.post("/api", { data });
  expect(
    (await post({ action: "scenario", scenario: "reset" })).ok(),
  ).toBeTruthy();
  await page.goto("/?view=messages");
  const rows = page.locator(".msg-row");
  await expect(rows).toHaveCount(29);
  await page.setViewportSize({ width: 1440, height: 850 });
  const shot = (name: string) =>
    page.screenshot({
      path: info.outputPath(name + ".png"),
      animations: "disabled",
    });
  await shot("inbox");
  await button(page, "Pending").click();
  await expect(rows).toHaveCount(2);
  await rows.filter({ hasText: "Priya" }).click();
  await button(page, "Star conversation").click();
  await button(page, "Unstar conversation").waitFor();
  await button(page, "Thank you").click();
  await expect(page.locator(".mail textarea")).toHaveValue(/Hi Priya/);
  await button(page, "Send").click();
  const guest = await post({ action: "public", username: "aanya" });
  expect(guest.ok()).toBeTruthy();
  expect(await guest.text()).not.toMatch(/Hi Priya/);
  await page.reload();
  await button(page, "Starred").click();
  await expect(rows).toHaveCount(1);
  await page.locator(".msg-booking").click();
  await expect(page.getByRole("dialog")).not.toHaveClass(/drawer/);
  await page.keyboard.press("Escape");
  await button(page, "All").click();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.getByLabel("Search messages").fill("ananya");
    await expect(rows).toHaveCount(1);
    await rows.click();
    await expect(page.locator(".msg-thread")).toContainText("weekly plan");
    expect(
      await page
        .locator(".msg-thread")
        .evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth &&
            el.scrollHeight <= el.clientHeight,
        ),
    ).toBe(true);
    await shot("messages-" + width);
    await page.locator(".msg-booking").click();
    await expect(page.getByRole("dialog")).toContainText("Confirmed");
    await page.keyboard.press("Escape");
    await button(page, "Back to messages").click();
    await button(page, "Clear search").click();
  }
  await post({ action: "scenario", scenario: "reset" });
});
