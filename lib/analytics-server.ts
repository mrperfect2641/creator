import { isIP } from "node:net";
import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { z } from "zod";
import { digest } from "./auth";
import { testing } from "./database.mjs";
import { dateKey, local, at } from "./model";
import { subDays } from "date-fns";

export function address(req: Request) {
  const key = testing
    ? "x-real-ip"
    : process.env.ANALYTICS_IP_HEADER?.trim().toLowerCase();
  if (
    !key ||
    !["x-real-ip", "cf-connecting-ip", "x-forwarded-for"].includes(key)
  )
    return null;
  const ip = req.headers.get(key)?.trim();
  return ip && !ip.includes("%") && isIP(ip) ? ip : null;
}
export async function recordVisit(
  db: PoolClient,
  req: Request,
  input: Record<string, unknown>,
  session: string,
) {
  const { username, visitor, event, kind } = z
    .object({
      username: z.string().max(30),
      visitor: z.uuid(),
      event: z.uuid(),
      kind: z.enum(["landing", "form", "click"]),
    })
    .parse(input);
  const now = Date.now();
  await db.query(
    `INSERT INTO creator_events(id,creator,visitor,kind,occurred,ip)
 SELECT $1,c.email,$2,$3,$4,$5 FROM creators c WHERE username=$6
 AND CASE WHEN $3='form' THEN (data->>'ready')::boolean ELSE coalesce((data->'site'->>'published')::boolean,(data->>'ready')::boolean) END
 AND NOT EXISTS (SELECT FROM sessions s WHERE s.id=$7 AND s.expires>$4 AND s.email=c.email)
 ON CONFLICT DO NOTHING`,
    [
      event,
      digest(username + ":" + visitor),
      kind,
      now,
      address(req),
      username,
      session,
    ],
  );
}
// A missing analytics migration must never prevent a valid booking.
export async function recordRequest(
  db: PoolClient,
  req: Request,
  input: Record<string, unknown>,
  email: string,
  now: number,
) {
  await db.query("SAVEPOINT request_event");
  try {
    const visitor = z.uuid().safeParse(input.visitor);
    await db.query(
      "INSERT INTO creator_events(id,creator,visitor,kind,occurred,ip) VALUES($1,$2,$3,'request',$4,$5)",
      [
        randomUUID(),
        email,
        digest(
          input.username +
            ":" +
            (visitor.success ? visitor.data : randomUUID()),
        ),
        now,
        address(req),
      ],
    );
  } catch {
    await db.query("ROLLBACK TO SAVEPOINT request_event");
    console.error(
      "Booking recorded without analytics. Check database migrations.",
    );
  }
  await db.query("RELEASE SAVEPOINT request_event");
}

export async function readTraffic(
  db: PoolClient,
  email: string,
  zone: string,
  input: Record<string, unknown>,
) {
  const days = z
    .union([z.literal(7), z.literal(30), z.literal(90)])
    .parse(input.days);
  const page = z
    .number()
    .int()
    .min(0)
    .max(100000)
    .parse(input.page ?? 0);
  const now = Date.now(),
    today = local(now, zone);
  const from = at(dateKey(subDays(today, days - 1)), 0, zone);
  const previous = at(dateKey(subDays(today, 2 * days - 1)), 0, zone);
  const metrics = await db.query(
    `WITH grouped AS (
 SELECT occurred >= $3 AS current_range,visitor,
 min(occurred) FILTER(WHERE kind='landing') AS landing,
 min(occurred) FILTER(WHERE kind='click') AS click,
 min(occurred) FILTER(WHERE kind='form') AS opened,
 max(occurred) FILTER(WHERE kind='request') AS submitted,
 count(*) FILTER(WHERE kind='landing') AS views,
 count(*) FILTER(WHERE kind='click') AS clicks,
 count(*) FILTER(WHERE kind='request') AS requests
 FROM creator_events WHERE creator=$1 AND occurred >= $2 GROUP BY 1,2)
 SELECT current_range,count(landing)::int visitors,count(click)::int clickers,count(opened)::int forms,
 count(submitted)::int bookers,count(*) FILTER(WHERE submitted>=opened)::int converted,
 sum(views)::int views,sum(clicks)::int clicks,sum(requests)::int requests
 FROM grouped GROUP BY 1`,
    [email, previous, from],
  );
  const daily = await db.query(
    `SELECT to_char(to_timestamp(occurred/1000.0) AT TIME ZONE $3,'YYYY-MM-DD') AS day,
 count(DISTINCT visitor) FILTER(WHERE kind='landing')::int visitors,
 count(*) FILTER(WHERE kind='click')::int clicks,
 count(*) FILTER(WHERE kind='form')::int forms,
 count(*) FILTER(WHERE kind='request')::int requests
 FROM creator_events WHERE creator=$1 AND occurred >= $2 GROUP BY 1 ORDER BY 1`,
    [email, from, zone],
  );
  if (input.summary === true)
    return {
      from,
      days,
      zone,
      daily: daily.rows,
      current: metrics.rows.find((r) => r.current_range),
    };
  const recent = await db.query(
    `SELECT id,kind,occurred::float8 AS ts, CASE WHEN $5::boolean AND occurred>=$3 THEN host(ip) END AS ip
 FROM creator_events WHERE creator=$1 AND occurred >= $2 ORDER BY occurred DESC,id DESC LIMIT 11 OFFSET $4`,
    [email, from, now - 30 * 86400000, page * 10, input.showIp === true],
  );
  return {
    from,
    now,
    days,
    page,
    zone,
    current: metrics.rows.find((r) => r.current_range),
    previous: metrics.rows.find((r) => !r.current_range),
    daily: daily.rows,
    events: recent.rows.slice(0, 10),
    more: recent.rows.length > 10,
  };
}
