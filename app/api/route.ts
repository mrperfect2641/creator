import { entrySchema, balance } from "@/lib/wallet";
import { beginCheckout, checkoutMode } from "@/lib/razorpay";
import {
  readTraffic,
  recordVisit,
  recordRequest,
} from "@/lib/analytics-server";
import {
  digest,
  dispatchMail,
  getPool,
  session as issueSession,
  welcome,
} from "@/lib/auth";
import { recordActivity, recordGuide } from "@/lib/activity-server";
import { testing, validate, origin, emailOrigin } from "@/lib/database.mjs";
import type { PoolClient } from "pg";
import { promisify } from "node:util";
import { randomUUID, createHmac, scrypt, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { siteSchema, themeSchema } from "@/lib/site";
import { z } from "zod";
import {
  type Workspace,
  newWorkspace,
  samples,
  configSchema,
  profileSchema,
  state,
  conflict,
  slots,
  dateKey,
  local,
  invalid,
  minute,
  hour,
  emailIssue,
} from "@/lib/model";
export const runtime = "nodejs";
type Row = { email: string; password: string; data: Workspace };
class InputError extends Error {}
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new InputError(message);
}
const derive = promisify(scrypt);
async function hash(password: string, salt: string = randomUUID()) {
  const key = (await derive(password, salt, 32)) as Buffer;
  return salt + ":" + key.toString("hex");
}
const passwordRule = z
  .string()
  .min(8)
  .max(128)
  .regex(/[a-z]/i)
  .regex(/\d/)
  .regex(/[^\w\s]|_/);
const json = (obj: unknown) =>
  NextResponse.json(obj, { headers: { "Cache-Control": "no-store" } });
async function processAction(
  req: NextRequest,
  input: Record<string, unknown>,
  db: PoolClient,
  jobs: string[],
) {
  const now = Date.now(),
    action = z.string().parse(input.action);
  const id = digest(req.cookies.get("creator_session")?.value || "");
  const byEmail = async (email: string, lock = false) =>
    (
      await db.query<Row>(
        "SELECT * FROM creators WHERE email=$1" + (lock ? " FOR UPDATE" : ""),
        [email],
      )
    ).rows[0];
  const byName = async (name: string, lock = false) =>
    (
      await db.query<Row>(
        "SELECT * FROM creators WHERE username=$1" +
          (lock ? " FOR UPDATE" : ""),
        [name],
      )
    ).rows[0];
  async function queue(
    recipient: string,
    subject: string,
    body: string,
    reset: string | null = null,
  ) {
    const job = randomUUID();
    await db.query(
      "INSERT INTO mail_queue(id,recipient,subject,body,reset_id) VALUES($1,$2,$3,$4,$5)",
      [job, recipient, subject, body, reset],
    );
    jobs.push(job);
  }
  async function login(email: string) {
    await recordActivity(db, req, email, action);
    const data = (await byEmail(email)).data;
    const linked = await db.query(
      "SELECT 1 FROM google_accounts WHERE email=$1",
      [email],
    );
    return issueSession(
      db,
      id,
      email,
      json({ ...data, google: !!linked.rowCount }),
    );
  }
  if (action === "logout") {
    const ended = await db.query(
      "DELETE FROM sessions WHERE id=$1 RETURNING email,expires",
      [id],
    );
    if (ended.rows[0]?.expires > now)
      await recordActivity(db, req, ended.rows[0].email, action);
    const res = json({});
    res.cookies.set("creator_session", "out", {
      httpOnly: true,
      secure: origin().startsWith("https:"),
      sameSite: "lax",
      path: "/",
      maxAge: testing ? 86400 : 0,
    });
    return res;
  }
  if (
    testing &&
    (action === "demo" ||
      (action === "load" && !req.cookies.has("creator_session")))
  ) {
    const w = newWorkspace(true);
    w.calls = samples(now);
    await db.query(
      "INSERT INTO creators VALUES('demo','','aanya',$1) ON CONFLICT DO NOTHING",
      [w],
    );
    return login("demo");
  }
  if (testing && action === "phone") {
    check(
      /^\d{10}$/.test(String(input.mobile)) && input.code === "482916",
      "That code didn’t match. Try again.",
    );
    const name = "phone-" + input.mobile;
    await db.query(
      "INSERT INTO creators VALUES($1,'',NULL,$2) ON CONFLICT DO NOTHING",
      [name, newWorkspace()],
    );
    return login(name);
  }
  if (action === "reset") {
    const token = z.string().max(110).parse(input.token);
    const [rid] = token.split(".");
    const expected =
      rid +
      "." +
      createHmac("sha256", process.env.RESET_SECRET!).update(rid).digest("hex");
    const invalid = "This link is invalid or expired. Request another reset.";
    check(
      z.uuid().safeParse(rid).success &&
        timingSafeEqual(
          Buffer.from(digest(token)),
          Buffer.from(digest(expected)),
        ),
      invalid,
    );
    const reset = (
      await db.query(
        "DELETE FROM resets WHERE id=$1 AND expires>$2 RETURNING email",
        [rid, now],
      )
    ).rows[0];
    check(reset, invalid);
    await db.query("UPDATE creators SET password=$1 WHERE email=$2", [
      await hash(passwordRule.parse(input.password)),
      reset.email,
    ]);
    await db.query("DELETE FROM sessions WHERE email=$1", [reset.email]);
    await queue(
      reset.email,
      "Your password was changed",
      "Your Creators.app password was reset. If you did not request this, reset your password immediately at " +
        emailOrigin(),
    );
    const response = json({});
    response.cookies.delete("creator_session");
    return response;
  }
  if (["login", "register", "forgot"].includes(action)) {
    const email = z.email().max(200).parse(input.email).toLowerCase();
    if (action === "forgot") {
      await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [email]);
      const row = await byEmail(email);
      if (row) {
        const rid = randomUUID();
        await db.query("DELETE FROM resets WHERE email=$1", [email]);
        await db.query("INSERT INTO resets VALUES($1,$2,$3)", [
          rid,
          email,
          now + 15 * minute,
        ]);
        await queue(
          email,
          "Reset your Creators.app password",
          emailOrigin(),
          rid,
        );
      }
      return json({});
    }
    if (action === "register") {
      const password = await hash(passwordRule.parse(input.password));
      await db.query(
        "INSERT INTO creators(email,password,username,data,registered_at,signup_method) VALUES($1,$2,NULL,$3,$4,'Email')",
        [email, password, newWorkspace(), now],
      );
      jobs.push(await welcome(db, email));
    } else {
      check(action === "login", "Invalid action.");
      const row = await byEmail(email, true);
      const actual = await hash(
        z.string().max(128).parse(input.password),
        row?.password?.split(":")[0] || randomUUID(),
      );
      check(row, "User does not exist. Check your email or create an account.");
      check(
        row.password,
        "This account uses Google. Continue with Google or reset your password to set one.",
      );
      check(
        timingSafeEqual(
          Buffer.from(digest(actual)),
          Buffer.from(digest(row.password)),
        ),
        "Incorrect password for this user. Try again or reset your password.",
      );
    }
    return login(email);
  }
  if (action === "traffic") {
    await recordVisit(db, req, input, id);
    return json({ ok: true });
  }
  const guest =
    action === "enquiry" || action === "public" || action === "request";
  const session = guest
    ? null
    : (
        await db.query(
          "SELECT email FROM sessions WHERE id=$1 AND expires>$2",
          [id, now],
        )
      ).rows[0];
  if (action === "guide") {
    await recordGuide(db, req, session?.email, input);
    return json({ ok: true });
  }
  if (action === "activity") {
    check(session, "Sign in first.");
    await recordActivity(db, req, session.email, action, input);
    return json({ ok: true });
  }
  if (action === "analytics") {
    check(session, "Sign in first.");
    const {
      rows: [creator],
    } = await db.query(
      "SELECT data->'config'->>'zone' AS zone FROM creators WHERE email=$1",
      [session.email],
    );
    return json(await readTraffic(db, session.email, creator.zone, input, req));
  }
  if (action === "username") {
    check(session, "Sign in first.");
    return json({
      taken:
        input.username === "aanya" || !!(await byName(String(input.username))),
    });
  }
  const row = guest
    ? await byName(
        String(input.username),
        action === "enquiry" || (testing && action === "request"),
      )
    : session && (await byEmail(session.email, action !== "load"));
  if (!row && !guest && action === "load") return json(null);
  check(
    row,
    guest ? "This booking page is unavailable." : "Please sign in again.",
  );
  const w: Workspace = row.data;
  async function present() {
    const linked = await db.query(
      "SELECT 1 FROM google_accounts WHERE email=$1",
      [row.email],
    );
    return json({ ...w, google: !!linked.rowCount });
  }
  async function save() {
    if (!guest) await recordActivity(db, req, row.email, action);
    w.version++;
    await db.query("UPDATE creators SET data=$1, username=$2 WHERE email=$3", [
      w,
      w.profile?.username ?? null,
      row.email,
    ]);
    return present();
  }
  if (action === "load") return present();
  if (action === "enquiry") {
    check(
      w.profile && (w.site?.published ?? w.ready),
      "This website is unavailable.",
    );
    const email = z.email().max(200).parse(input.email);
    const message = z.string().trim().min(1).max(800).parse(input.message);
    w.enquiries ??= [];
    check(
      w.enquiries.length < 200,
      "This inbox is full. Please try again later.",
    );
    w.enquiries.unshift({ id: randomUUID(), email, message, created: now });
    await save();
    return json({ ok: true });
  }
  if (guest || action === "schedule") {
    check(w.ready && w.profile, "This creator hasn’t opened bookings yet.");
    const { zone, week, blocked, services, buffer, horizon, notice } = w.config;
    if (action === "public") {
      const busy = w.calls
        .filter((c) => state(c, now) === "Confirmed")
        .map((c) => ({
          start: c.start,
          duration: c.duration,
          status: c.status,
        }));
      return json({
        profile: w.profile,
        hasSite: w.site?.published ?? true,
        checkout: testing && w.demo ? "demo" : checkoutMode(),
        config: {
          zone,
          week,
          blocked: blocked.map(({ from, to }) => ({ from, to })),
          services,
          buffer,
          horizon,
          notice,
        },
        calls: busy,
      });
    }
    const managed = action === "schedule";
    const handle =
      typeof input.handle === "string" ? input.handle.trim() : input.handle;
    const issue = emailIssue(handle);
    check(!issue, issue);
    input.handle = handle;
    const details = z
      .object({
        brand: z.boolean().optional(),
        contact: z.string().trim().max(70).optional(),
        name: z.string().trim().min(2).max(70),
        handle: z.email().max(150),
        message: z.string().trim().max(300),
        start: z.number().int(),
        service: z.number().int(),
        price: z.number(),
        duration: z.number(),
        type: z.string(),
      })
      .parse(input);
    const service = services[details.service];
    check(
      service?.enabled &&
        service.price === details.price &&
        service.type === details.type &&
        service.duration === details.duration,
      "Price or service changed. Refresh the page.",
    );
    check(
      slots(
        dateKey(local(details.start, zone)),
        w.config,
        service.duration,
        w.calls,
        now,
      ).includes(details.start),
      "That slot is no longer available. Choose a different time.",
    );
    check(
      !w.calls.some(
        (c) =>
          c.start === details.start &&
          c.handle === details.handle &&
          state(c, now) === "Pending",
      ),
      "You already requested this time.",
    );
    const repeat = w.calls.filter(
      (c) => c.handle === details.handle && state(c, now) === "Completed",
    ).length;
    w.calls.unshift({
      id: randomUUID(),
      brand: managed || details.brand,
      contact:
        managed || details.brand ? details.contact || undefined : undefined,
      repeat,
      name: details.name,
      handle: details.handle,
      message: details.message,
      start: details.start,
      type: service.type,
      price: service.price,
      duration: service.duration,
      created: now,
      status: managed ? "Confirmed" : "Pending",
      read: managed ? undefined : false,
    });
    if (managed) return save();
    if (!(testing && w.demo)) {
      check(
        checkoutMode() !== "disabled",
        "Online payments are unavailable. Please contact the creator.",
      );
      return json(
        await beginCheckout(
          db,
          req,
          row.email,
          w.profile.username,
          w.calls[0],
          input.visitor,
        ),
      );
    }
    await recordRequest(db, req, input, row.email, now);
    await save();
    return json({ ok: true });
  }
  if (action === "profile") {
    const profile = profileSchema.parse(input.profile);
    check(
      profile.username === w.profile?.username ||
        ((profile.username !== "aanya" || w.demo) &&
          !(await byName(profile.username))),
      "This username is already taken.",
    );
    w.profile = w.profile
      ? { ...profile, color: w.profile.color, font: w.profile.font }
      : profile;
  } else if (action === "removeEnquiry") {
    w.enquiries = w.enquiries?.filter((item) => item.id !== input.id);
  } else if (action === "site") {
    check(w.profile, "Complete your profile first.");
    check(
      (w.siteRevision ?? "") === input.revision &&
        w.profile.username === input.username,
      "Your website changed in another tab. Reload before saving.",
    );
    w.site = siteSchema.parse(input.site);
    w.siteRevision = randomUUID();
    w.profile = { ...w.profile, ...themeSchema.parse(input.theme) };
  } else if (action === "config") {
    const cfg = configSchema.parse(input.config);
    check(!invalid(cfg), invalid(cfg));
    check(w.profile, "Complete your profile first.");
    check(
      JSON.stringify(configSchema.parse(w.config)) ===
        JSON.stringify(configSchema.parse(input.original)),
      "Availability changed in another tab. Refresh before editing.",
    );
    w.config = cfg;
    w.ready = true;
  } else if (action === "ai") {
    w.ai = !w.ai;
  } else if (testing && action === "scenario") {
    check(w.demo, "Scenarios are available in the example account.");
    const scenario = String(input.scenario);
    if (scenario === "reset") {
      await db.query("DELETE FROM creator_events WHERE creator=$1", [
        row.email,
      ]);
      const version = w.version;
      Object.assign(w, newWorkspace(true), { calls: samples(now), version });
      delete w.site;
      delete w.enquiries;
      delete w.siteRevision;
    } else if (scenario === "setup") {
      w.ready = false;
      w.calls = [];
      w.ai = false;
    } else if (scenario === "empty") w.calls = [];
    else if (scenario === "conflict") {
      const c =
        w.calls.find((c) => state(c, now) === "Pending") || samples(now)[0];
      if (!w.calls.includes(c)) w.calls.unshift(c);
      w.calls.unshift({
        ...c,
        name: "Maya Roy",
        handle: "maya.roy",
        photo: "/person8.jpg",
        id: randomUUID(),
      });
    } else if (scenario === "new") {
      w.calls.unshift({
        ...samples(now)[0],
        id: randomUUID(),
        name: "Diya Rao",
        handle: "diya",
        photo: "/person0.jpg",
      });
    } else {
      const eta = (
        { soon: 8, live: 0, late: -3, advance: 30 } as Record<string, number>
      )[scenario];
      check(typeof eta === "number", "Unknown scenario.");
      w.calls = w.calls.filter((c) => c.id !== "kabir");
      w.calls.push({
        ...samples(now)[2],
        start: now + eta * minute,
      });
    }
    if (scenario !== "setup") w.ready = true;
  } else if (action === "cancelAll") {
    check(
      w.version === input.version,
      "Bookings changed. Review the list again.",
    );
    for (const c of w.calls)
      if (state(c, now) === "Confirmed" && c.start > now)
        c.status = "Cancelled";
  } else {
    const c = w.calls.find((c) => c.id === input.id);
    check(c, "Booking unavailable.");
    const s = state(c, now);
    if (action === "receipt" || action === "voidReceipt") {
      const records = (c.receipts ??= []);
      check(
        input.revision === records.map((r) => r.voided ?? r.id).join(","),
        "Payment history changed. Reopen the booking and try again.",
      );
      const summary = balance(c, now);
      if (action === "voidReceipt") {
        const last = summary.entries.at(-1);
        check(
          last && last.method !== "Razorpay" && last.id === input.entryId,
          "Only the latest active entry can be voided.",
        );
        last.voided = now;
      } else {
        const entry = entrySchema.parse(input.entry);
        check(
          entry.date <= dateKey(local(now, w.config.zone)),
          "Choose today or an earlier date.",
        );
        check(
          records.length < 100 || entry.kind === "Refund",
          "This booking has reached its entry limit.",
        );
        if (entry.kind === "Refund") {
          check(
            entry.amount <= summary.net,
            "Refund exceeds recorded payments.",
          );
        } else {
          check(
            !summary.cancelled && entry.amount <= c.price - summary.net,
            "Payment exceeds the remaining booking value or this call is no longer billable.",
          );
        }
        records.push({ ...entry, id: randomUUID(), created: now });
      }
    } else if (action === "star") {
      c.starred = z.boolean().parse(input.starred);
    } else if (action === "addEntry") {
      const entry = z
        .object({
          kind: z.enum(["note", "reply"]),
          text: z.string().trim().min(1).max(1000),
        })
        .parse(input);
      (c.entries ??= []).push({ ...entry, at: now });
    } else if (action === "sendMail") {
      const text = z.string().trim().min(1).max(1000).parse(input.text);
      const subject = z
        .string()
        .trim()
        .min(1)
        .max(120)
        .refine((value) => !/[\r\n]/.test(value), "Choose a subject.")
        .parse(input.subject);
      (c.entries ??= []).push({ kind: "reply", text, subject, at: now });
      if (z.email().safeParse(c.handle).success)
        await queue(c.handle, subject, text);
    } else if (action === "read") {
      c.read = true;
    } else if (action === "accept" || action === "decline") {
      if (c.read !== true) c.read = false;
      check(s === "Pending", "This request is no longer pending.");
      if (action === "accept") {
        check(
          !conflict(c.start, c.duration, w.calls, w.config.buffer, now),
          "That time is already booked. Decline this request to offer a new time.",
        );
        c.status = "Confirmed";
      } else {
        c.reason = z.string().min(1).max(80).parse(input.reason);
        c.reply = z.string().max(180).parse(input.reply);
        c.rebook = !!input.rebook;
        c.status = "Declined";
        c.declinedAt = now;
      }
    } else if (action === "undo") {
      check(
        s === "Declined" && c.declinedAt && now - c.declinedAt < 10000,
        "The refund is already complete.",
      );
      c.status = "Pending";
      delete c.declinedAt;
      delete c.reason;
      delete c.reply;
      delete c.rebook;
    } else if (action === "cancel") {
      check(
        s === "Confirmed" && c.start > now,
        "Only upcoming calls can be cancelled.",
      );
      c.status = "Cancelled";
    } else if (action === "join") {
      check(
        s === "Confirmed" && c.start - now <= 10 * minute,
        "The lobby is unavailable.",
      );
      c.joined = true;
    } else if (action === "finish") {
      check(
        s === "Confirmed" && c.joined && c.start <= now,
        "This call has not started.",
      );
      c.status = "Completed";
    } else throw Error("Invalid action.");
  }
  return save();
}

export async function POST(req: NextRequest) {
  const site = req.headers.get("origin");
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site" ||
    (site && site !== origin())
  )
    return new NextResponse(null, { status: 403 });
  let db: PoolClient | undefined;
  try {
    validate();
    const reader = req.body?.getReader();
    check(reader, "Missing body.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 1300000) {
        await reader.cancel();
        return NextResponse.json(
          { error: "Image is too large." },
          { status: 413 },
        );
      }
      chunks.push(value);
    }
    const input = z
      .record(z.string(), z.unknown())
      .parse(JSON.parse(Buffer.concat(chunks).toString()));
    const pool = getPool();
    db = await pool.connect();
    const action = String(input.action);
    if (action === "traffic") {
      const visitor = z.uuid().parse(input.visitor);
      const hit = await db.query(
        "INSERT INTO throttle VALUES($1,1,$2) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN throttle.expires<=$3 THEN 1 ELSE throttle.count+1 END,expires=CASE WHEN throttle.expires<=$3 THEN $2 ELSE throttle.expires END RETURNING count",
        [digest("visitor:" + visitor), Date.now() + minute, Date.now()],
      );
      if (hit.rows[0].count > 60)
        return new NextResponse(null, { status: 429 });
    }
    if (size > 650000 && action !== "site")
      return NextResponse.json(
        { error: "Request too large." },
        { status: 413 },
      );
    if (
      ["register", "login", "forgot", "reset", "request", "enquiry"].includes(
        action,
      )
    ) {
      const identity =
        action === "request"
          ? input.handle
          : action === "reset"
            ? input.token
            : input.email;
      const target = z.string().max(200).parse(identity).trim().toLowerCase();
      const now = Date.now();
      const limits: [string, number][] = [
        ["total:" + action, 500],
        [digest(action + ":" + target), action === "forgot" ? 4 : 15],
      ];
      if (action === "enquiry")
        limits.push([
          digest(
            "inbox:" + z.string().max(30).parse(input.username).toLowerCase(),
          ),
          30,
        ]);
      for (const [key, max] of limits) {
        const hit = await db.query(
          "INSERT INTO throttle VALUES($1,1,$2) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN throttle.expires<=$3 THEN 1 ELSE throttle.count+1 END,expires=CASE WHEN throttle.expires<=$3 THEN $2 ELSE throttle.expires END RETURNING count",
          [key, now + 15 * minute, now],
        );
        if (hit.rows[0].count > max)
          return NextResponse.json(
            { error: "Too many attempts. Try again in 15 minutes." },
            { status: 429, headers: { "Retry-After": "900" } },
          );
      }
    }
    await db.query("BEGIN");
    const jobs: string[] = [];
    const result = await processAction(req, input, db, jobs);
    await db.query("COMMIT");
    await dispatchMail(jobs);
    return result;
  } catch (e) {
    if (db)
      await db.query("ROLLBACK").catch(() => {
        db?.release(true);
        db = undefined;
      });
    if (
      e instanceof InputError ||
      e instanceof z.ZodError ||
      e instanceof SyntaxError
    )
      return NextResponse.json(
        {
          error:
            e instanceof InputError
              ? e.message
              : "Check your details and try again.",
        },
        { status: 400 },
      );
    if ((e as { code?: string }).code === "23505")
      return NextResponse.json(
        { error: "This email or username is already in use. Try signing in." },
        { status: 409 },
      );
    console.error(
      "Booking API error",
      (e as { code?: string }).code ?? "configuration or database error",
    );
    return NextResponse.json(
      { error: "Service temporarily unavailable. Please try again." },
      { status: 503 },
    );
  } finally {
    db?.release();
  }
}
