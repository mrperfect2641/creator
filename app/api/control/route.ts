import { randomBytes, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { digest, getPool } from "@/lib/auth";
import { origin } from "@/lib/database.mjs";
import { address } from "@/lib/analytics-server";
import { filter, report } from "@/lib/admin-report";

const cookie = "control_session",
  ttl = 3600;
function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
function failure(error: string, status: number) {
  return reply({ error }, status);
}
export async function POST(req: NextRequest) {
  try {
    if (
      req.headers.get("origin") !== origin() ||
      req.headers.get("content-type") !== "application/json" ||
      req.headers.get("sec-fetch-site") === "cross-site"
    )
      return failure("Request blocked.", 403);
    const reader = req.body?.getReader();
    if (!reader) return failure("Invalid request.", 400);
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 4096) {
        await reader.cancel();
        return failure("Invalid request.", 413);
      }
      chunks.push(value);
    }
    let body;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString());
    } catch {
      return failure("Invalid request.", 400);
    }
    if (!body || typeof body !== "object")
      return failure("Invalid request.", 400);
    const user = process.env.MASTER_ADMIN_USERNAME,
      pass = process.env.MASTER_ADMIN_PASSWORD;
    if (!user?.trim() || !pass?.trim())
      return failure("Administrator access is not configured.", 503);
    const fingerprint = digest(JSON.stringify([user, pass]));
    const key = (token: string) => digest(fingerprint + token);
    const db = getPool(),
      now = Date.now(),
      old = req.cookies.get(cookie)?.value;
    const options = {
      httpOnly: true,
      secure: origin().startsWith("https:"),
      sameSite: "strict" as const,
      path: "/api/control",
    };
    if (body.action === "logout") {
      if (old)
        await db.query("DELETE FROM admin_sessions WHERE id=$1", [key(old)]);
      const res = reply({ ok: true });
      res.cookies.set(cookie, "", { ...options, maxAge: 0 });
      return res;
    }
    if (body.action === "login") {
      const bucket = digest("admin:" + (address(req) ?? "shared"));
      const hit = await db.query(
        `INSERT INTO throttle VALUES($1,1,$2) ON CONFLICT(key) DO UPDATE SET
 count=CASE WHEN throttle.expires<=$3 THEN 1 ELSE throttle.count+1 END,
 expires=CASE WHEN throttle.expires<=$3 THEN $2 ELSE throttle.expires END RETURNING count`,
        [bucket, now + 900000, now],
      );
      if (hit.rows[0].count > 10)
        return failure("Too many attempts. Try again in 15 minutes.", 429);
      const supplied = digest(JSON.stringify([body.username, body.password]));
      if (!timingSafeEqual(Buffer.from(fingerprint), Buffer.from(supplied)))
        return failure("Incorrect administrator credentials.", 401);
      const token = randomBytes(32).toString("hex");
      await db.query("DELETE FROM throttle WHERE key=$1", [bucket]);
      if (old)
        await db.query("DELETE FROM admin_sessions WHERE id=$1", [key(old)]);
      await db.query("INSERT INTO admin_sessions VALUES($1,$2)", [
        key(token),
        now + ttl * 1000,
      ]);
      const res = reply({ ok: true });
      res.cookies.set(cookie, token, { ...options, maxAge: ttl });
      return res;
    }
    const session =
      old &&
      (
        await db.query(
          "SELECT expires FROM admin_sessions WHERE id=$1 AND expires>$2",
          [key(old), now],
        )
      ).rows[0];
    if (!session) return failure("Sign in to continue.", 401);
    const parsed = filter.safeParse(body);
    if (body.action !== "report" || !parsed.success)
      return failure("Invalid filters.", 400);
    return reply({
      ...(await report(parsed.data)),
      expires: Number(session.expires),
    });
  } catch (e) {
    console.error(
      "Admin request failed",
      e instanceof Error ? e.name : "Error",
    );
    return failure(
      "Unable to load the console. Check the database and server configuration.",
      503,
    );
  }
}
