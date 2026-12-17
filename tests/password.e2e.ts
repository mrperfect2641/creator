import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import type { Readable } from "node:stream";
const { SMTPServer } = require("smtp-server");
test("SMTP reset link changes password once and revokes sessions", async ({
  page,
  request,
}) => {
  const email = "recover" + Date.now() + "@example.org";
  const password = "Start!123",
    next = "After!123";
  const post = (action: string, data: object = {}) =>
    request.post("/api", { data: { action, ...data } });
  let url = "";
  const server = new SMTPServer({
    disabledCommands: ["AUTH", "STARTTLS"],
    authOptional: true,
    disableReverseLookup: true,
    onData(stream: Readable, _session: unknown, done: () => void) {
      let raw = "";
      stream.on("data", (chunk) => (raw += chunk));
      stream.on("end", () => {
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
              /http:\/\/127\.0\.0\.1:3037\/\?view=welcome#reset=[\w.-]+/,
            )?.[0] ?? "";
        }
        done();
      });
    },
  });
  await new Promise<void>((resolve) =>
    server.listen(2527, "127.0.0.1", resolve),
  );
  const worker = spawn(
    process.execPath,
    ["--env-file=.env", "scripts/mail.mjs"],
    {
      windowsHide: true,
      env: { ...process.env, BOOKING_TEST: "1", NODE_ENV: "test" },
      stdio: "inherit",
    },
  );
  try {
    expect((await post("register", { email, password })).ok()).toBeTruthy();
    await page.goto("/?view=welcome");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await button("Sign in").click();
    await page.getByLabel("Email", { exact: true }).fill(email);
    await button("Continue with Email").click();
    await button("Forgot password?").click();
    await button("Send reset link").click();
    await expect(page.getByText("Check your inbox")).toBeVisible();
    await expect.poll(() => !!url, { timeout: 30000 }).toBeTruthy();
    await page.goto(url);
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
  } finally {
    worker.kill();
    server.close();
  }
});
