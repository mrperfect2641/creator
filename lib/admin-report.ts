import { getPool } from "./auth";
import { state, type Call } from "./model";
import { z } from "zod";
export const filter = z.object({
  tab: z.enum(["Accounts", "Activity", "Bookings"]).default("Accounts"),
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
  const summary = (
    await pool.query(
      `SELECT count(*)::int AS accounts,
 count(*) FILTER(WHERE registered_at >= $1)::int AS signups,
 coalesce(sum(jsonb_array_length(data->'calls')),0)::int AS bookings,
 (SELECT count(DISTINCT email)::int FROM account_activity WHERE occurred >= $2) AS active,
 (SELECT count(*)::int FROM account_activity WHERE occurred >= $2 AND kind='Click') AS clicks
 FROM creators WHERE email<>'demo'`,
      [now - 7 * day, now - day],
    )
  ).rows[0];
  const popular = (
    await pool.query(
      `SELECT page,count(*)::int AS views FROM account_activity
 WHERE occurred >= $1 AND kind='Page' GROUP BY page ORDER BY views DESC,page LIMIT 5`,
      [now - 7 * day],
    )
  ).rows as { page: string; views: number }[];
  const profile =
    "concat_ws(' ',c.data#>>'{profile,first}',c.data#>>'{profile,last}')";
  const common = `c.email<>'demo' AND ($1='' OR c.email=$1) AND
 strpos(lower(concat_ws(' ',c.email,c.username,${profile})),lower($2))>0`;
  const params = [
    q.email,
    q.search.trim().replace(/^@/, ""),
    q.from,
    q.to,
    q.offset,
  ];
  const limit = " LIMIT 21 OFFSET $5";
  const name = `c.email,c.username,${profile} AS name`;
  const range = (field: string) => field + " >= $3 AND " + field + " < $4";
  const recent = "a.occurred > " + (now - 180 * day);
  const ip =
    "CASE WHEN a.occurred > " + (now - 30 * day) + " THEN host(a.ip) END AS ip";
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
      : q.tab === "Activity"
        ? `SELECT ${name},a.id,a.occurred,a.kind,a.label,a.page,a.area,a.device,${ip}
 FROM account_activity a JOIN creators c USING(email) WHERE ${common} AND ${recent}
 AND ${range("a.occurred")} AND ($6='All' OR a.kind=$6) ORDER BY occurred DESC,id DESC`
        : `SELECT ${name}, b->>'id' AS id,b->>'name' AS guest,b->>'type' AS service,
 b->>'created' AS created,b->>'start' AS start,b->>'duration' AS duration,b->>'price' AS price,
 b->>'status' AS status,b->'joined' AS joined,b->'brand' AS brand
 FROM creators c CROSS JOIN LATERAL jsonb_array_elements(c.data->'calls') b
 WHERE ${common} AND ${range("(b->>'" + bookingDate + "')::bigint")}
 ORDER BY (b->>'${bookingDate}')::bigint DESC,c.email,b->>'id'`;
  if (q.tab === "Activity") params.push(q.kind);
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
    summary,
    popular,
    now,
    rows: rows.slice(0, 20),
    more: rows.length > 20,
  };
}
