import { subDays } from "date-fns";
import { at, local, dateKey } from "./model";
import { getPool } from "./auth";

// Anonymous guide visits never enter creator activity or carry a creator identity.
export const events = `(SELECT id::text,email,occurred,kind,label,page,area,device,ip,NULL::text AS visit FROM account_activity
UNION ALL SELECT 'guest-'||id,NULL,occurred,kind,label,'Creator guide',area,device,NULL,visit FROM guide_guest_activity)`;
type Metrics = {
  views: number;
  clicks: number;
  actions: number;
  active: number;
  docs: number;
  readers: number;
  guests: number;
  searches: number;
  opens: number;
  images: number;
  checks: number;
};
type Breakdown = Metrics & {
  day: string;
  section: string;
  current: boolean;
  grouping: "total" | "page" | "chapter" | "day" | "control";
};
export async function insights(
  now: number,
  days: number,
  zone: string,
  email: string,
  ago = 0,
) {
  const pool = getPool(),
    today = local(now, zone);
  const dates = Array.from({ length: days }, (_, i) =>
    dateKey(subDays(today, ago + days - 1 - i)),
  );
  const start = at(dates[0], 0, zone),
    previous = at(dateKey(subDays(today, ago + days * 2 - 1)), 0, zone),
    end = ago ? at(dateKey(today), 0, zone) : now + 1;
  const result = await pool.query<Breakdown>(
    `
WITH e AS (
 SELECT *,occurred >= $1 AND occurred < $4 AS current_period, to_char(to_timestamp(occurred/1000.0) AT TIME ZONE $2,'YYYY-MM-DD') AS day,
 page='Creator guide' AS guide,case when page='Creator guide' then area end AS chapter
 FROM ${events} a WHERE occurred >= $3 AND occurred < $4 AND ($5='' OR email=$5)
)
SELECT current_period AS current,day,coalesce(page,chapter,label) AS section,
 CASE WHEN grouping(day)=0 THEN 'day' WHEN grouping(page)=0 THEN 'page' WHEN grouping(chapter)=0 THEN 'chapter' WHEN grouping(label)=0 THEN 'control' ELSE 'total' END AS grouping,
 count(*) FILTER (WHERE kind='Page' AND NOT guide)::int AS views,
 count(*) FILTER (WHERE kind='Click' AND NOT guide)::int AS clicks,
 count(*) FILTER (WHERE kind='Action')::int AS actions,
 count(distinct email)::int AS active,
 count(*) FILTER (WHERE guide AND kind='Page')::int AS docs,
 count(distinct email) FILTER (WHERE guide AND kind='Page')::int AS readers,
 count(distinct visit) FILTER (WHERE guide AND kind='Page')::int AS guests,
 count(*) FILTER (WHERE guide AND label='Opened search')::int AS searches,
 count(*) FILTER (WHERE guide AND label='Opened app')::int AS opens,
 count(*) FILTER (WHERE guide AND label='Opened screenshot')::int AS images,
 count(*) FILTER (WHERE guide AND label='Checked setup step')::int AS checks
 FROM e GROUP BY GROUPING SETS ((current_period),(current_period,day),(current_period,page),(current_period,chapter),(current_period,label))`,
    [start, zone, previous, end, email],
  );
  const zero: Metrics = {
    views: 0,
    clicks: 0,
    actions: 0,
    active: 0,
    docs: 0,
    readers: 0,
    guests: 0,
    searches: 0,
    opens: 0,
    images: 0,
    checks: 0,
  };
  const current = result.rows.filter((r) => r.current);
  const totals = current.find((r) => r.grouping === "total") ?? zero;
  const before =
    result.rows.find((r) => !r.current && r.grouping === "total") ?? zero;
  const daily = dates.map((day) => ({
    ...(current.find((r) => r.day === day) ?? zero),
    day,
  }));
  const top = current
    .filter((r) => r.grouping === "page" && r.section && r.views)
    .sort((a, b) => b.views - a.views);
  const controls = current
    .filter((r) => r.grouping === "control" && r.section && r.clicks)
    .sort((a, b) => b.clicks - a.clicks);
  const guide = current
    .filter((r) => r.grouping === "chapter" && r.section && r.docs)
    .sort((a, b) => b.docs - a.docs);
  const {
    rows: [summary],
  } = await pool.query<{
    accounts: number;
    creator: string | null;
    signups: number;
    bookings: number;
    newBookings: number;
    pending: number;
    upcoming: number;
    completed: number;
    value: number;
  }>(
    `
WITH scope AS (SELECT registered_at,data->'calls' AS calls FROM creators WHERE email<>'demo' AND ($1='' OR email=$1)),
bookings AS (SELECT b->>'status' AS status,(b->>'created')::bigint AS created,(b->>'start')::bigint AS start,
 (b->>'start')::bigint+(b->>'duration')::int*60000 AS finish, (b->>'price')::int AS price, b->>'joined' AS joined
 FROM scope CROSS JOIN LATERAL jsonb_array_elements(calls) b),
stats AS (SELECT *,status='Completed' OR (status='Confirmed' AND finish<=$3 AND coalesce(joined,'') NOT IN ('','false','0')) AS completed FROM bookings)
SELECT (SELECT count(*)::int FROM scope) AS accounts,
(SELECT concat_ws(' ',data#>>'{profile,first}',data#>>'{profile,last}') FROM creators WHERE email=$1 AND $1<>'') AS creator,
(SELECT count(*)::int FROM scope WHERE registered_at >= $2 AND registered_at < $4) AS signups,
count(*)::int AS bookings,count(*) FILTER(WHERE created >= $2 AND created < $4)::int AS "newBookings",
count(*) FILTER(WHERE status='Pending' AND least(created+172800000,start-7200000)>$3)::int AS pending,
count(*) FILTER(WHERE status='Confirmed' AND finish>$3)::int AS upcoming,
count(*) FILTER(WHERE completed)::int AS completed,
coalesce(sum(price) FILTER(WHERE completed),0)::float8 AS value FROM stats`,
    [email, start, now, end],
  );
  return {
    totals,
    before,
    daily,
    top,
    guide,
    controls,
    summary,
    start,
    end,
    days,
    ago,
    email,
  };
}
