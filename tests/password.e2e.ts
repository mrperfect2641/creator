import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import type { Readable } from "node:stream";
const { SMTPServer } = require("smtp-server");
test("SMTP reset link changes password once and revokes sessions", async ({
  page,
  request,
}) => {
  const email = "recover" + Date.now() + "@example.org";
  const publicSite = "https://creators.example.org";
  const password = "Start!123",
    next = "After!123";
  const post = (action: string, data: object = {}) =>
    request.post("/api", { data: { action, ...data } });
  let url = "";
  const mail: string[] = [];
  const server = new SMTPServer({
    disabledCommands: ["AUTH", "STARTTLS"],
    authOptional: true,
    disableReverseLookup: true,
    onData(stream: Readable, _session: unknown, done: () => void) {
      let raw = "";
      stream.on("data", (chunk) => (raw += chunk));
      stream.on("end", () => {
        if (raw.includes(email)) mail.push(raw);
        if (
          raw.includes(email) &&
          raw.includes("Reset your Creators.app password")
        ) {
          const body = Buffer.from(
            raw.split(/\r?\n\r?\n/)[1],
            "base64",
          ).toString();
          url =
            body.match(
              /https?:\/\/[^\s]+\/\?view=welcome#reset=[\w.-]+/,
            )?.[0] ?? "";
        }
        done();
      });
    },
  });
  await new Promise<void>((resolve) =>
    server.listen(2527, "127.0.0.1", resolve),
  );
  try {
    expect((await post("register", { email, password })).ok()).toBeTruthy();
    await expect
      .poll(() => mail.some((raw) => raw.includes("Welcome to Creators.app")))
      .toBe(true);
    expect(
      (
        await (
          await post("login", { email: "missing" + email, password })
        ).json()
      ).error,
    ).toContain("User does not exist");
    await page.request.post("/api", { data: { action: "logout" } });
    await page.goto("/?view=welcome");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await button("Sign in").click();
    await expect(button("Sign in with Google")).toBeVisible();
    await page.getByLabel("Email", { exact: true }).fill(email);
    await button("Continue with Email").click();
    await page.getByLabel("Password", { exact: true }).fill("incorrect");
    await button("Log in").click();
    await expect(page.getByRole("alert")).toContainText(
      "Incorrect password for this user",
    );
    await button("Forgot password?").click();
    await button("Send reset link").click();
    await expect(page.getByText("Reset request received")).toBeVisible();
    await expect.poll(() => !!url, { timeout: 30000 }).toBeTruthy();
    expect(new URL(url).origin).toBe(publicSite);
    const first = url;
    await post("forgot", { email });
    await expect.poll(() => url !== first).toBe(true);
    expect(
      (
        await post("reset", { token: first.split("#reset=")[1], password })
      ).ok(),
    ).toBe(false);
    const reset = new URL(url);
    expect(reset.origin).toBe(publicSite);
    // Exercise the same path and token on the isolated browser-test server.
    await page.goto(reset.pathname + reset.search + reset.hash);
    await page.getByLabel("Password", { exact: true }).fill(next);
    await button("Save password").click();
    await expect(
      page.getByText("Password updated. Sign in with your new password."),
    ).toBeVisible();
    expect(await (await post("load")).json()).toBeNull();
    expect(
      (await post("reset", { token: url.split("#reset=")[1], password })).ok(),
    ).toBe(false);
    expect((await post("login", { email, password })).ok()).toBe(false);
    expect((await post("login", { email, password: next })).ok()).toBeTruthy();
    await expect
      .poll(() => mail.some((raw) => raw.includes("Your password was changed")))
      .toBe(true);
  } finally {
    server.close();
  }
});

test("worker recovers a rejected welcome email", async ({ request }) => {
  const email = "retry" + Date.now() + "@example.org";
  let rejected = false;
  let delivered = 0;
  const server = new SMTPServer({
    disabledCommands: ["AUTH", "STARTTLS"],
    authOptional: true,
    disableReverseLookup: true,
    onData(stream: Readable, _session: unknown, done: (error?: Error) => void) {
      let raw = "";
      stream.on("data", (chunk) => (raw += chunk));
      stream.on("end", () => {
        if (raw.includes(email)) {
          if (!rejected) {
            rejected = true;
            return done(
              Object.assign(new Error("Temporary failure"), {
                responseCode: 451,
              }),
            );
          }
          delivered++;
        }
        done();
      });
    },
  });
  await new Promise<void>((resolve) =>
    server.listen(2527, "127.0.0.1", resolve),
  );
  try {
    expect(
      (
        await request.post("/api", {
          data: { action: "register", email, password: "Start!123" },
        })
      ).ok(),
    ).toBeTruthy();
    await expect.poll(() => rejected).toBe(true);
    const publicSite = "https://creators.example.org";
    const worker = spawn(
      process.execPath,
      ["--env-file=.env", "scripts/mail.mjs"],
      {
        windowsHide: true,
        env: {
          ...process.env,
          BOOKING_TEST: "1",
          NODE_ENV: "test",
          APP_URL: "http://localhost:3000",
          SITE_URL: publicSite + "/",
        },
        stdio: "inherit",
      },
    );

    try {
      await expect.poll(() => delivered, { timeout: 30000 }).toBe(1);
    } finally {
      worker.kill();
    }
  } finally {
    server.close();
  }
});
