import { OAuth2Client, CodeChallengeMethod } from "google-auth-library";
import { randomBytes, createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { origin, validate } from "./database.mjs";
import { digest, dispatchMail, getPool, session, welcome } from "./auth";
import { recordActivity } from "./activity-server";
import { newWorkspace } from "./model";

const cookie = "google_flow";
const path = "/api/google";
function config() {
  validate();
  const id = process.env.GOOGLE_CLIENT_ID?.trim(),
    secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!id || !secret) return null;
  return {
    id,
    client: new OAuth2Client(id, secret, origin() + path + "/callback"),
  };
}
function flow(req: NextRequest, value: string) {
  const sid = digest(req.cookies.get("creator_session")?.value ?? "");
  const derive = (key: string) =>
    createHmac("sha256", process.env.RESET_SECRET!)
      .update("google:" + key + ":" + value + ":" + sid)
      .digest("base64url");
  return { sid, state: derive("state"), nonce: derive("nonce") };
}
export async function startGoogle(req: NextRequest) {
  if (req.headers.get("origin") !== origin())
    return new NextResponse(null, { status: 403 });
  const mode = req.nextUrl.searchParams.get("mode");
  if (!mode || !["signin", "signup", "link"].includes(mode))
    return new NextResponse(null, { status: 400 });
  const cfg = config();
  if (!cfg)
    return NextResponse.json(
      { error: "Google sign-in is not configured yet. Please use email." },
      { status: 503 },
    );
  const { codeVerifier, codeChallenge } =
    await cfg.client.generateCodeVerifierAsync();
  const value = [
    mode,
    Date.now(),
    randomBytes(24).toString("hex"),
    codeVerifier,
  ].join(":");
  const { state, nonce } = flow(req, value);
  const url = new URL(
    cfg.client.generateAuthUrl({
      scope: ["openid", "email"],
      prompt: "select_account",
      state,
      code_challenge: codeChallenge,
      code_challenge_method: CodeChallengeMethod.S256,
    }),
  );
  url.searchParams.set("nonce", nonce);
  const res = NextResponse.json(
    { url: url.toString() },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.set(cookie, value, {
    path,
    httpOnly: true,
    sameSite: "lax",
    secure: origin().startsWith("https:"),
    maxAge: 600,
  });
  return res;
}
function finish(view: string) {
  const response = NextResponse.redirect(new URL("/?" + view, origin()), 303);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(cookie, "", {
    path,
    maxAge: 0,
    httpOnly: true,
    secure: origin().startsWith("https:"),
  });
  return response;
}
export async function finishGoogle(req: NextRequest) {
  const value = req.cookies.get(cookie)?.value ?? "";
  const [mode, issued, , codeVerifier] = value.split(":");
  const link = mode === "link";
  const fail = (reason: string) =>
    finish(
      "view=" +
        (link ? "bookings" : "welcome") +
        "&google=" +
        reason +
        (mode === "signup" ? "&signup=1" : ""),
    );
  try {
    const cfg = config();
    const { state, nonce, sid } = flow(req, value);
    const params = req.nextUrl.searchParams;
    if (
      !cfg ||
      !codeVerifier ||
      !(Date.now() - Number(issued) < 600000) ||
      params.get("state") !== state
    )
      return fail("expired");
    const code = params.get("code");
    if (!code)
      return fail(
        params.get("error") === "access_denied" ? "cancelled" : "failed",
      );
    const { tokens } = await cfg.client.getToken({ code, codeVerifier });
    if (!tokens.id_token) return fail("failed");
    const ticket = await cfg.client.verifyIdToken({
      idToken: tokens.id_token,
      audience: cfg.id,
    });
    const claims = ticket.getPayload();
    if (
      !claims?.sub ||
      !claims.email_verified ||
      !claims.email ||
      !("nonce" in claims) ||
      claims.nonce !== nonce
    )
      return fail("unverified");
    const email = z.email().max(200).parse(claims.email).toLowerCase();
    const db = await getPool().connect();
    const jobs: string[] = [];
    try {
      await db.query("BEGIN");
      await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [email]);
      const linked = (
        await db.query(
          "SELECT email,subject FROM google_accounts WHERE subject=$1 OR email=$2",
          [claims.sub, email],
        )
      ).rows;
      const existing = (
        await db.query("SELECT email FROM creators WHERE email=$1 FOR UPDATE", [
          email,
        ])
      ).rowCount;
      if (linked.some((r) => r.email !== email || r.subject !== claims.sub)) {
        await db.query("ROLLBACK");
        return fail("mismatch");
      }
      if (link) {
        const active = await db.query(
          "SELECT 1 FROM sessions WHERE id=$1 AND email=$2 AND expires>$3 FOR UPDATE",
          [sid, email, Date.now()],
        );
        if (!active.rowCount) {
          await db.query("ROLLBACK");
          return fail("mismatch");
        }
      } else if (!existing) {
        if (mode !== "signup") {
          await db.query("ROLLBACK");
          return fail("missing");
        }
        await db.query(
          "INSERT INTO creators(email,password,data,registered_at,signup_method) VALUES($1,'',$2,$3,'Google')",
          [email, newWorkspace(), Date.now()],
        );
        jobs.push(await welcome(db, email));
      }
      if (!linked.length)
        await db.query(
          "INSERT INTO google_accounts(subject,email) VALUES($1,$2)",
          [claims.sub, email],
        );
      await recordActivity(
        db,
        req,
        email,
        link ? "link" : existing ? "google" : "googleSignup",
      );
      const response = await session(
        db,
        sid,
        email,
        finish(
          link
            ? "view=bookings&google=linked"
            : existing
              ? "view=bookings"
              : "view=bookings&google=created",
        ),
      );
      await db.query("COMMIT");
      await dispatchMail(jobs);
      return response;
    } catch (error) {
      await db.query("ROLLBACK");
      throw error;
    } finally {
      db.release();
    }
  } catch {
    return fail("failed");
  }
}
