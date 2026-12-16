import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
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
type Row = { email: string; password: string; data: string };
const globals = globalThis as typeof globalThis & { bookingsDB?: DatabaseSync };
function database() {
  if (!globals.bookingsDB) {
    mkdirSync(".data", { recursive: true });
    const db = new DatabaseSync(
      process.env.BOOKING_TEST === "1"
        ? ".data/test.sqlite"
        : ".data/creators.sqlite",
    );
    db.exec(
      "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000; CREATE TABLE IF NOT EXISTS creators(email TEXT PRIMARY KEY,password TEXT,username TEXT UNIQUE,data TEXT); CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,email TEXT,expires INTEGER); CREATE TABLE IF NOT EXISTS resets(id TEXT PRIMARY KEY,email TEXT,expires INTEGER)",
    );
    const data = newWorkspace(true);
    data.calls = samples(Date.now());
    db.prepare("INSERT OR IGNORE INTO creators VALUES(?,?,?,?)").run(
      "demo",
      "",
      "aanya",
      JSON.stringify(data),
    );
    globals.bookingsDB = db;
  }
  return globals.bookingsDB;
}
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}
function hash(password: string, salt = randomUUID() as string) {
  return salt + ":" + scryptSync(password, salt, 32).toString("hex");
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
function processAction(
  req: NextRequest,
  input: Record<string, unknown>,
  db: DatabaseSync,
) {
  // Keep the final slot check and the write in the same SQLite transaction.
  const now = Date.now(),
    action = input.action;
  const id = req.cookies.get("creator_session")?.value || "";
  const session = db
    .prepare("SELECT email FROM sessions WHERE id=? AND expires>?")
    .get(id, now);
  const byEmail = (email: string) =>
    db.prepare("SELECT * FROM creators WHERE email=?").get(email) as
      Row | undefined;
  const byName = (name: string) =>
    db.prepare("SELECT * FROM creators WHERE username=?").get(name) as
      Row | undefined;
  function login(email: string) {
    const sid = randomUUID();
    db.prepare("DELETE FROM sessions WHERE id=? OR expires<?").run(id, now);
    db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
      sid,
      email,
      now + 30 * 24 * hour,
    );
    const res = json(JSON.parse(byEmail(email)!.data));
    res.cookies.set("creator_session", sid, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 86400,
    });
    return res;
  }
  if (action === "logout") {
    db.prepare("DELETE FROM sessions WHERE id=?").run(id);
    const res = json({});
    res.cookies.set("creator_session", "out", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    return res;
  }
  if (action === "demo" || (action === "load" && !id)) return login("demo");
  if (action === "phone") {
    check(
      /^\d{10}$/.test(String(input.mobile)) && input.code === "482916",
      "That code didn’t match. Try again.",
    );
    const name = "phone-" + input.mobile;
    if (!byEmail(name))
      db.prepare("INSERT INTO creators VALUES(?,?,NULL,?)").run(
        name,
        "",
        JSON.stringify(newWorkspace()),
      );
    return login(name);
  }
  if (action === "reset") {
    const token = z.string().uuid().parse(input.token);
    const reset = db
      .prepare("SELECT email FROM resets WHERE id=? AND expires>?")
      .get(token, now);
    check(reset, "This link has expired. Request another reset.");
    db.prepare("UPDATE creators SET password=? WHERE email=?").run(
      hash(passwordRule.parse(input.password)),
      reset.email,
    );
    db.prepare("DELETE FROM resets WHERE email=?").run(reset.email);
    db.prepare("DELETE FROM sessions WHERE email=?").run(reset.email);
    return login(String(reset.email));
  }
  if (["lookup", "login", "register", "forgot"].includes(String(action))) {
    const email = z.email().max(200).parse(input.email).toLowerCase();
    const row = byEmail(email);
    if (action === "lookup") return json({ exists: !!row });
    if (action === "forgot") {
      if (row) {
        const token = randomUUID();
        db.prepare("INSERT INTO resets VALUES(?,?,?)").run(
          token,
          email,
          now + 15 * minute,
        );
        console.info("Local password reset link: /?reset=" + token);
      }
      return json({});
    }
    if (action === "register") {
      check(!row, "That email is already registered.");
      db.prepare("INSERT INTO creators VALUES(?,?,NULL,?)").run(
        email,
        hash(passwordRule.parse(input.password)),
        JSON.stringify(newWorkspace()),
      );
    } else {
      const password = z.string().max(128).parse(input.password);
      check(
        row?.password &&
          timingSafeEqual(
            Buffer.from(row.password),
            Buffer.from(hash(password, row.password.split(":")[0])),
          ),
        "Incorrect password. Try again or reset it.",
      );
    }
    return login(email);
  }
  if (action === "username")
    return json({
      taken: input.username === "aanya" || !!byName(String(input.username)),
    });
  // Public responses contain busy times, never attendee details or private notes.
  const guest = action === "public" || action === "request";
  const row = guest
    ? byName(String(input.username))
    : byEmail(String(session?.email));
  if (!row && !guest && action === "load") return json(null);
  check(
    row,
    guest ? "This booking page is unavailable." : "Please sign in again.",
  );
  const w: Workspace = JSON.parse(row.data);
  function save() {
    w.version++;
    db.prepare("UPDATE creators SET data=?, username=? WHERE email=?").run(
      JSON.stringify(w),
      w.profile?.username ?? null,
      row!.email,
    );
    return json(w);
  }
  if (action === "load") return json(w);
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
    });
    if (managed) return save();
    save();
    return json({ ok: true });
  }
  if (action === "profile") {
    const profile = profileSchema.parse(input.profile);
    check(
      profile.username === w.profile?.username ||
        ((profile.username !== "aanya" || w.demo) && !byName(profile.username)),
      "This username is already taken.",
    );
    w.profile = profile;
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
  } else if (action === "scenario") {
    check(w.demo, "Scenarios are available in the example account.");
    const scenario = String(input.scenario);
    if (scenario === "reset") {
      const version = w.version;
      Object.assign(w, newWorkspace(true), { calls: samples(now), version });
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
    if (action === "star") {
      c.starred = z.boolean().parse(input.starred);
    } else if (action === "addEntry") {
      const entry = z
        .object({
          kind: z.enum(["note", "reply"]),
          text: z.string().trim().min(1).max(1000),
        })
        .parse(input);
      (c.entries ??= []).push({ ...entry, at: now });
    } else if (action === "accept" || action === "decline") {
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
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return new NextResponse(null, { status: 403 });
  const body = await req.text();
  if (body.length > 650000)
    return NextResponse.json({ error: "Image is too large." }, { status: 413 });
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = processAction(req, JSON.parse(body), db);
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    const error =
      e instanceof z.ZodError
        ? "Check your details and try again."
        : e instanceof Error && e.constructor === Error && !("code" in e)
          ? e.message
          : "Could not save. Try again.";
    return NextResponse.json({ error }, { status: 400 });
  }
}
