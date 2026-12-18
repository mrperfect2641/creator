import { test, expect } from "@playwright/test";
import { NextRequest } from "next/server";
import { OAuth2Client } from "google-auth-library";
import { mock } from "node:test";
import { randomUUID } from "node:crypto";

test("Google buttons start a PKCE redirect and show cancelled sign-in", async ({
  page,
}) => {
  await page.request.post("/api", { data: { action: "logout" } });
  await page.goto("/?view=welcome");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Join as a Creator").click();
  await expect(btn("Sign up with Google")).toBeVisible();
  await page.route("https://accounts.google.com/**", (route) =>
    route.fulfill({ body: "Test Google authorization page" }),
  );
  await btn("Sign up with Google").click();
  await page.waitForURL("https://accounts.google.com/**");
  const url = new URL(page.url());
  expect(url.hostname).toBe("accounts.google.com");
  expect(url.searchParams.get("code_challenge_method")).toBe("S256");
  expect(url.searchParams.get("redirect_uri")).toBe(
    "http://127.0.0.1:3037/api/google/callback",
  );
  await page.goto(
    "/api/google/callback?error=access_denied&state=" +
      url.searchParams.get("state"),
  );
  await expect(page.getByRole("alert")).toContainText("cancelled");
});

test("Google sign-up and repeat sign-in with simulated provider and local PostgreSQL", async () => {
  Object.assign(process.env, { NODE_ENV: "test" });
  process.loadEnvFile(".env");
  process.env.BOOKING_TEST = "1";
  process.env.GOOGLE_CLIENT_ID = "local-test";
  process.env.GOOGLE_CLIENT_SECRET = "local-test";
  const { origin: currentOrigin, testing } = require("../lib/database.mjs");
  const origin = currentOrigin();
  expect(testing).toBe(true);
  const {
    startGoogle,
    finishGoogle,
  }: typeof import("../lib/google") = require("../lib/google");
  const { getPool }: typeof import("../lib/auth") = require("../lib/auth");
  let email = randomUUID() + "@example.org";
  let sub = randomUUID();
  let nonce = "";
  const token = mock.method(OAuth2Client.prototype, "getToken", async () => ({
    tokens: { id_token: "test-only" },
  }));
  const ticket = mock.method(
    OAuth2Client.prototype,
    "verifyIdToken",
    async () => ({
      getPayload: () => ({ email, email_verified: true, nonce, sub }),
    }),
  );
  async function flow(mode: string, invalid = false, sid = "") {
    const start = await startGoogle(
      new NextRequest(origin + "/api/google?mode=" + mode, {
        method: "POST",
        headers: { origin, cookie: "creator_session=" + sid },
      }),
    );
    const params = new URL((await start.json()).url).searchParams;
    nonce = invalid ? "mismatch" : params.get("nonce")!;
    const req = new NextRequest(
      origin + "/api/google/callback?code=test&state=" + params.get("state"),
    );
    req.cookies.set("google_flow", start.cookies.get("google_flow")!.value);
    req.cookies.set("creator_session", sid);
    return finishGoogle(req);
  }
  try {
    expect((await flow("signin")).headers.get("location")).toContain(
      "google=missing",
    );
    expect((await flow("signup", true)).headers.get("location")).toContain(
      "google=unverified",
    );
    const first = await flow("signup");
    expect(first.cookies.has("creator_session")).toBe(true);
    expect((await flow("signin")).cookies.has("creator_session")).toBe(true);
    expect(
      (
        await getPool().query("select id from mail_queue where recipient=$1", [
          email,
        ])
      ).rowCount,
    ).toBe(1);
    sub = randomUUID();
    expect((await flow("signin")).headers.get("location")).toContain(
      "google=mismatch",
    );
    email = randomUUID() + "@example.org";
    const { digest } = require("../lib/auth");
    const sid = randomUUID();
    await getPool().query(
      "INSERT INTO creators(email,password,data) VALUES ($1,'test-password-hash','{}')",
      [email],
    );
    const joined = await flow("signup");
    expect(joined.cookies.has("creator_session")).toBe(true);
    expect(joined.headers.get("location") ?? "").not.toContain("google=link");
    expect((await flow("link")).headers.get("location")).toContain(
      "google=mismatch",
    );
    await getPool().query("INSERT INTO sessions VALUES ($1,$2,$3)", [
      digest(sid),
      email,
      Date.now() + 60000,
    ]);
    expect((await flow("link", false, sid)).headers.get("location")).toContain(
      "google=linked",
    );
    expect((await flow("signin")).cookies.has("creator_session")).toBe(true);
  } finally {
    token.mock.restore();
    ticket.mock.restore();
    await getPool().end();
  }
});
