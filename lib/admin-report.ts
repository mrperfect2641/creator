import { locateRows } from "./visitor-location";
import { events, insights } from "./admin-insights";
import { getPool } from "./auth";
import { state, type Call } from "./model";
import { z } from "zod";
export const filter = z.object({
  showIp: z.boolean().default(false),
  tab: z
    .enum(["Accounts", "Activity", "Guide", "Bookings"])
    .default("Accounts"),
  days: z
    .union([z.literal(1), z.literal(7), z.literal(30), z.literal(90)])
    .default(7),
  ago: z.union([z.literal(0), z.literal(1)]).default(0),
  zone: z
    .string()
    .max(80)
    .refine((z) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: z });
        return /^[a-zA-Z_+0-9/-]+$/.test(z);
      } catch {
        return false;
      }
    })
    .default("UTC"),
  chapter: z.string().max(90).default(""),
  audience: z.enum(["All", "Creators", "Guests"]).default("All"),
  page: z.string().max(80).default(""),
  control: z.string().max(100).default(""),
  email: z.string().max(320).default(""),
  search: z.string().max(100).default(""),
  offset: z.number().int().min(0).max(10000000).default(0),
  from: z.number().int().nonnegative().default(0),
  to: z.number().int().positive().default(8640000000000000),
  scheduled: z.boolean().default(false),
  kind: z.enum(["All", "Page", "Click", "Action"]).default("All"),
});
export type Report = Awaited<ReturnType<typeof report>>;
export async function report(q: z.infer<typeof filter>) {
  const pool = getPool(),
    now = Date.now(),
    day = 86400000;
  const overview = await insights(
    now,
    q.ago ? 1 : q.days,
    q.zone,
    q.email,
    q.ago,
  );
  const activity = q.tab === "Activity" || q.tab === "Guide";
  const profile =
    "concat_ws(' ',c.data#>>'{profile,first}',c.data#>>'{profile,last}')";
  const common = `c.email<>'demo' AND ($1='' OR c.email=$1) AND
 strpos(lower(concat_ws(' ',c.email,c.username,${profile})),lower($2))>0`;
  const params = [
    q.email,
    q.search.trim().replace(/^@/, ""),
    activity && q.from === 0 ? overview.start : q.from,
    activity && q.from === 0 && q.to >= 8640000000000000 ? overview.end : q.to,
    q.offset,
  ];
  const limit = " LIMIT 21 OFFSET $5";
  const name = `c.email,c.username,${profile} AS name`;
  const range = (field: string) => field + " >= $3 AND " + field + " < $4";
  const recent = "a.occurred > " + (now - 180 * day);
  const ip = !q.showIp
    ? "NULL::text AS ip"
    : "CASE WHEN a.occurred > " +
      (now - 30 * day) +
      " THEN host(a.ip) END AS ip";
  const bookingDate = q.scheduled ? "start" : "created";
  const sql =
    q.tab === "Accounts"
      ? `SELECT ${name},c.registered_at,c.signup_method,
 g.email IS NOT NULL AS google,jsonb_array_length(c.data->'calls') AS bookings,
 last_event.*, (SELECT count(*) FROM account_activity a WHERE a.email=c.email AND ${recent} AND kind='Click') AS clicks
 FROM creators c LEFT JOIN google_accounts g USING(email)
 LEFT JOIN LATERAL (SELECT a.occurred,a.label,a.page,${ip},a.device FROM account_activity a
 WHERE a.email=c.email AND ${recent} ORDER BY occurred DESC,id DESC LIMIT 1) last_event ON true
 WHERE ${common} AND ((c.registered_at IS NULL AND $3::bigint=0) OR (${range("c.registered_at")}))
 ORDER BY occurred DESC NULLS LAST,c.registered_at DESC NULLS LAST,c.email`
      : activity
        ? `SELECT ${name},a.id,a.occurred,a.kind,a.label,a.page,a.area,a.device,${ip}
 FROM ${events} a LEFT JOIN creators c USING(email) WHERE
 ((${common}) OR (a.email IS NULL AND $1='' AND $2='' AND $7='Guide'))
 AND ${recent} AND ${range("a.occurred")} AND ($6='All' OR a.kind=$6)
 AND ($7='Activity' OR a.page='Creator guide')
 AND ($8='' OR a.area=$8)
 AND ($9='All' OR ($9='Guests' AND a.email IS NULL) OR ($9='Creators' AND a.email IS NOT NULL))
 AND ($10='' OR a.page=$10 OR ($10='workspace' AND a.page<>'Creator guide'))
 AND ($11='' OR a.label=$11)
 ORDER BY a.occurred DESC,a.id DESC`
        : `SELECT ${name}, b->>'id' AS id,b->>'name' AS guest,b->>'type' AS service,
 b->>'created' AS created,b->>'start' AS start,b->>'duration' AS duration,b->>'price' AS price,
 b->>'status' AS status,b->'joined' AS joined,b->'brand' AS brand
 FROM creators c CROSS JOIN LATERAL jsonb_array_elements(c.data->'calls') b
 WHERE ${common} AND ${range("(b->>'" + bookingDate + "')::bigint")}
 ORDER BY (b->>'${bookingDate}')::bigint DESC,c.email,b->>'id'`;
  if (activity)
    params.push(q.kind, q.tab, q.chapter, q.audience, q.page, q.control);
  const { rows } = await pool.query(sql + limit, params);
  if (q.tab === "Bookings")
    for (const r of rows) {
      r.status = state(
        {
          ...r,
          start: Number(r.start),
          created: Number(r.created),
          duration: Number(r.duration),
        } as Call,
        now,
      );
      delete r.joined;
    }
  return {
    overview,
    now,
    rows: await locateRows(rows.slice(0, 20)),
    more: rows.length > 20,
  };
}
