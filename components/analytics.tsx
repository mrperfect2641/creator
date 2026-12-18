import { useEffect, useState } from "react";
import { addDays } from "date-fns";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Eye,
  EyeOff,
  Globe2,
  IndianRupee,
  MousePointerClick,
  RefreshCw,
  Send,
  Users,
  Video,
  Phone,
  Activity,
} from "lucide-react";
import { api, useApp, useWorkspace } from "@/lib/client";
import { dateKey, local, stamp, state, money, type Call } from "@/lib/model";
import { Button, Avatar } from "./ui";
import "./analytics.css";

const metrics = [
  ["visitors", "Landing visitors", Globe2],
  ["clicks", "Booking clicks", MousePointerClick],
  ["forms", "Form visitors", Users],
  ["requests", "Booking requests", Send],
] as const;
type Key = (typeof metrics)[number][0];
type Totals = Record<
  Key | "bookers" | "clickers" | "converted" | "views",
  number
>;
type Day = Record<Key, number> & { day: string };
const labels = {
  landing: "Landing page viewed",
  click: "Booking link clicked",
  form: "Booking form opened",
  request: "Booking requested",
};
export type Report = {
  ipStatus?: "active" | "disabled" | "missing" | "nonpublic" | "invalid";
  current?: Totals;
  previous?: Totals;
  from: number;
  now: number;
  zone: string;
  days: number;
  page: number;
  daily: Day[];
  events: {
    id: string;
    kind: keyof typeof labels;
    ts: number;
    ip: string | null;
    city: string | null;
  }[];
  more: boolean;
};
const zero: Totals = {
  visitors: 0,
  views: 0,
  clicks: 0,
  clickers: 0,
  forms: 0,
  requests: 0,
  bookers: 0,
  converted: 0,
};
const count = (n: number) => n.toLocaleString("en-IN");
function exportDays(rows: Day[]) {
  const csv = [
    "Date,Daily unique landing visitors,Booking clicks,Form opens,Public requests",
    ...rows.map((r) =>
      [r.day, r.visitors, r.clicks, r.forms, r.requests].join(","),
    ),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "traffic-" + rows[0].day + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function dailyRows(
  data: Pick<Report, "days" | "from" | "zone" | "daily">,
) {
  return Array.from({ length: data.days }, (_, i) => {
    const day = dateKey(addDays(local(data.from, data.zone), i));
    return (
      data.daily.find((d) => d.day === day) ?? {
        day,
        visitors: 0,
        forms: 0,
        clicks: 0,
        requests: 0,
      }
    );
  });
}
export function Analytics() {
  const w = useWorkspace(),
    nav = useApp((s) => s.nav);
  const [days, setDays] = useState(30),
    [page, setPage] = useState(0),
    [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<Report>(),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(true);
  const [metric, setMetric] = useState<Key>("visitors"),
    [showIp, setShowIp] = useState(false),
    [sessions, setSessions] = useState(false),
    [callPage, setCallPage] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      setBusy(true);
      try {
        const data = await api<Report>("analytics", { days, page, showIp });
        if (active) {
          setResult(data);
          setError(false);
        }
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setBusy(false);
      }
    }
    void load();
    const timer = setInterval(() => {
      if (!document.hidden && !page && !showIp) void load();
    }, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [days, page, refresh, w.profile?.username, w.config.zone, showIp]);
  const data =
    result?.days === days && result.zone === w.config.zone ? result : undefined;
  const rows = data ? dailyRows(data) : [];
  const total = data?.current ?? zero,
    prev = data?.previous ?? zero;
  const plural = (n: number, label: string) =>
    count(n) + " " + label + (n === 1 ? "" : "s");
  const hints = {
    visitors: plural(total.views, "page view"),
    clicks: plural(total.clickers, "unique browser"),
    forms: "Including direct links",
    requests: plural(total.bookers, "unique browser"),
  };
  const now = Date.now(),
    zone = w.config.zone;
  const completed = w.calls
    .filter((c) => state(c, now) === "Completed")
    .sort((a, b) => b.start - a.start);
  const period = completed.filter(
    (c) => c.start >= (data?.from ?? now) && c.start <= now,
  );
  const upcoming = w.calls.filter(
    (c) => state(c, now) === "Confirmed" && c.start > now,
  );
  const sum = (calls: Call[]) => calls.reduce((v, c) => v + c.price, 0);
  const revenue = sum(period),
    video = sum(period.filter((c) => c.type === "Video"));
  const created = w.calls.filter((c) => data && c.created >= data.from);
  const booked = created.filter((c) =>
    ["Completed", "Confirmed", "Missed"].includes(state(c, now)),
  );
  const clients = new Set(booked.map((c) => c.handle.trim().toLowerCase()))
    .size;
  const pending = w.calls.filter((c) => state(c, now) === "Pending");
  const missed = w.calls.filter(
    (c) => c.start >= (data?.from ?? now) && state(c, now) === "Missed",
  );
  const conversion = total.forms
    ? Number(((100 * total.converted) / total.forms).toFixed(1)) + "%"
    : "—";
  const traffic = data?.page === page ? data : undefined;
  const index = sessions ? callPage : page;
  function move(n: number) {
    if (sessions) setCallPage(n);
    else {
      setShowIp(false);
      setPage(n);
    }
  }
  return (
    <div className="insights">
      <header className="page-head">
        <div>
          <h1>Analytics</h1>
          <p>
            {data
              ? "Updated " + stamp(data.now, zone, "h:mm a") + " · " + zone
              : "Website traffic and call performance"}
          </p>
        </div>
        <div className="ins-tools">
          <select
            value={days}
            aria-label="Analytics date range"
            onChange={(e) => {
              setDays(Number(e.target.value));
              setPage(0);
              setShowIp(false);
            }}
          >
            {[7, 30, 90].map((d) => (
              <option key={d} value={d}>
                Last {d} days
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            aria-label="Refresh analytics"
            disabled={busy}
            onClick={() => {
              setRefresh(refresh + 1);
              void useApp
                .getState()
                .load()
                .catch(() => setError(true));
            }}
          >
            <RefreshCw className={busy ? "animate-spin" : ""} />
          </Button>
          <Button disabled={!data} onClick={() => exportDays(rows)}>
            <Download />
            Export CSV
          </Button>
        </div>
      </header>
      {error && (
        <p className="ins-error" role="alert">
          Couldn’t update traffic.{" "}
          {data ? "Showing the last available report. " : ""}Check the database
          migration and refresh.
        </p>
      )}
      {data ? (
        <>
          <div className="ins-grid">
            {metrics.map(([key, label, Icon]) => {
              const change = prev[key]
                ? Math.round(((total[key] - prev[key]) * 100) / prev[key])
                : null;
              return (
                <button
                  className="ins-box ins-kpi"
                  key={key}
                  aria-pressed={metric === key}
                  onClick={() => setMetric(key)}
                >
                  <span>
                    <i>
                      <Icon size={16} />
                    </i>
                    {label}
                  </span>
                  <strong>
                    {count(total[key])}
                    {change !== null && (
                      <small
                        data-negative={change < 0}
                        title={"Previous " + days + " days · " + prev[key]}
                      >
                        {change > 0 ? "+" : ""}
                        {change}%
                      </small>
                    )}
                  </strong>
                  <small>{hints[key]}</small>
                </button>
              );
            })}
          </div>
          <div className="ins-overview">
            <section className="ins-box ins-trend">
              <div className="ins-between">
                <div>
                  <h2>
                    {metric === "forms"
                      ? "Form opens"
                      : metrics.find((m) => m[0] === metric)![1]}
                  </h2>
                  <small>
                    Daily · {stamp(data.from, zone, "d MMM")} –{" "}
                    {stamp(data.now, zone, "d MMM yyyy")}
                  </small>
                </div>
                <Activity size={21} color="var(--purple)" />
              </div>
              <Trend rows={rows} metric={metric} key={days + metric} />
              <div className="ins-convert">
                <div>
                  <b>{conversion}</b> Form conversion
                </div>
                <span>
                  {total.converted} of {plural(total.forms, "form visitor")}{" "}
                  requested a call
                </span>
              </div>
            </section>
            <section className="ins-box ins-income">
              <div className="ins-between">
                <h2>Call earnings</h2>
                <IndianRupee size={19} />
              </div>
              <strong>{money(revenue)}</strong>
              <p>
                {period.length} completed · Last {days} days
              </p>
              <div className="ins-split">
                <div
                  style={{
                    width: (revenue ? (video / revenue) * 100 : 0) + "%",
                  }}
                />
                <div
                  style={{
                    width:
                      (revenue ? ((revenue - video) / revenue) * 100 : 0) + "%",
                  }}
                />
              </div>
              <div className="ins-between">
                <span>
                  <Video size={16} /> Video
                </span>
                <b>{money(video)}</b>
              </div>
              <div className="ins-between">
                <span>
                  <Phone size={16} /> Voice
                </span>
                <b>{money(revenue - video)}</b>
              </div>
              <div className="ins-between ins-lifetime">
                <span>All time</span>
                <b>{money(sum(completed))}</b>
              </div>
              <small>
                Completed call value at booked prices. Payments are simulated.
              </small>
            </section>
          </div>
        </>
      ) : (
        !error && (
          <div className="ins-box ins-loading" role="status">
            Loading analytics…
          </div>
        )
      )}
      <section className="ins-box ins-calls">
        <div className="ins-between">
          <h2>Call overview</h2>
          <button onClick={() => nav("bookings")}>
            Bookings <ArrowUpRight size={15} />
          </button>
        </div>
        <div className="ins-grid">
          {(
            [
              ["Needs response", pending.length, Clock3, "Open requests now"],
              [
                "Upcoming",
                upcoming.length,
                CalendarDays,
                money(sum(upcoming)) + " scheduled",
              ],
              [
                "Completed",
                data ? period.length : "—",
                CheckCircle2,
                completed.length + " all time",
              ],
              [
                "You joined",
                data
                  ? w.calls.filter(
                      (c) => c.joined && c.start >= data.from && c.start <= now,
                    ).length
                  : "—",
                Video,
                data
                  ? missed.length + " missed · " + days + " days"
                  : "Loading",
              ],
            ] as const
          ).map(([label, value, Icon, hint]) => (
            <div key={label}>
              <span>
                <Icon size={16} />
                {label}
              </span>
              <b>{value}</b>
              <small>{hint}</small>
            </div>
          ))}
        </div>
        <small>
          Attendance tracks your lobby joins by call date. Guest presence isn’t
          recorded.
        </small>
      </section>
      {data && (
        <section className="ins-box ins-outcomes">
          <h2>Booking outcomes</h2>
          <small>
            All bookings created in the last {days} days, including those
            scheduled by you. Clients are counted by email.
          </small>
          <div className="ins-grid">
            {(
              [
                ["Clients booked", clients],
                ["Accepted calls", booked.length],
                [
                  "Cancelled",
                  created.filter((c) => state(c, now) === "Cancelled").length,
                ],
                [
                  "Declined or expired",
                  created.filter((c) =>
                    ["Declined", "Expired"].includes(state(c, now)),
                  ).length,
                ],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <b>{count(value)}</b>
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="ins-box ins-log">
        <div className="ins-between">
          <div className="ins-tabs">
            {["Visitor activity", "Completed sessions"].map((label, i) => (
              <button
                key={label}
                aria-pressed={sessions === !!i}
                onClick={() => {
                  setSessions(!!i);
                  setShowIp(false);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {!sessions && (
            <button className="ins-ip" onClick={() => setShowIp(!showIp)}>
              {showIp ? <EyeOff size={15} /> : <Eye size={15} />}
              {showIp ? "Hide IPs" : "Show IPs"}
            </button>
          )}
        </div>
        {sessions ? (
          <>
            {completed.slice(index * 10, index * 10 + 10).map((c) => (
              <div className="ins-event" key={c.id}>
                <Avatar name={c.name} src={c.photo} size={32} />
                <div>
                  <b>{c.name}</b>
                  <small>
                    {c.type} · {stamp(c.start, zone, "d MMM yyyy, h:mm a")}
                  </small>
                </div>
                <b>{money(c.price)}</b>
              </div>
            ))}
            {!completed.length && <p>No completed sessions yet.</p>}
          </>
        ) : (
          <>
            <small>
              Unique visitors are estimated by browser. IPs are kept for 30
              days.
              {showIp &&
                traffic?.ipStatus === "disabled" &&
                " IP collection is disabled on this server."}
              {showIp &&
                traffic?.ipStatus === "missing" &&
                " The proxy sent no IP for this dashboard request."}
              {showIp &&
                traffic?.ipStatus === "nonpublic" &&
                " This dashboard request came through with a private or reserved IP. Check proxy forwarding."}
              {showIp &&
                traffic?.ipStatus === "invalid" &&
                " The proxy sent an invalid IP for this dashboard request."}
              {showIp && " Cities are estimated from public IPs."}
            </small>
            {traffic?.events.map((e) => (
              <div className="ins-event" key={e.id}>
                <i data-kind={e.kind}>
                  {e.kind === "landing" ? (
                    <Globe2 />
                  ) : e.kind === "click" ? (
                    <MousePointerClick />
                  ) : e.kind === "request" ? (
                    <Send />
                  ) : (
                    <CalendarDays />
                  )}
                </i>
                <div>
                  <b>{labels[e.kind]}</b>
                  <small>{stamp(e.ts, zone, "d MMM, h:mm:ss a")}</small>
                </div>
                <code>
                  {showIp && e.ip && (
                    <strong>{e.city || "City unavailable"}</strong>
                  )}
                  {showIp
                    ? e.ip ||
                      (e.ts < traffic.now - 30 * 86400000
                        ? "Expired"
                        : "Not recorded")
                    : "•••.•••.•••.•••"}
                </code>
              </div>
            ))}
            {!traffic?.events.length && (
              <p>
                {busy
                  ? "Loading activity…"
                  : error
                    ? "Activity unavailable."
                    : "No visits recorded in this period. Share your website or booking link to start tracking."}
              </p>
            )}
          </>
        )}
        <div className="ins-pager">
          <button
            aria-label="Previous page"
            disabled={!index || busy}
            onClick={() => move(index - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          Page {index + 1}
          <button
            aria-label="Next page"
            disabled={
              busy ||
              !(sessions ? completed.length > (index + 1) * 10 : traffic?.more)
            }
            onClick={() => move(index + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </section>
    </div>
  );
}
export function Trend({ rows, metric }: { rows: Day[]; metric: Key }) {
  const [focus, setFocus] = useState<number>();
  const peak = Math.max(...rows.map((r) => r[metric])),
    step = Math.max(1, Math.ceil(peak / 4));
  const points = rows
    .map((r, i) =>
      [
        (i * 600) / (rows.length - 1),
        180 - (180 * r[metric]) / (step * 4),
      ].join(","),
    )
    .join(" ");
  const label = (day: string) =>
    new Date(day + "T00:00:00Z").toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  return (
    <div className="ins-plot" onMouseLeave={() => setFocus(undefined)}>
      {[4, 3, 2, 1, 0].map((n) => (
        <div className="ins-axis" key={n} style={{ top: 25 * (4 - n) + "%" }}>
          <span>{count(n * step)}</span>
        </div>
      ))}
      <svg viewBox="0 0 600 180" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="ins-fill" x2="0" y2="1">
            <stop stopColor="#7951ef" stopOpacity=".22" />
            <stop offset="1" stopColor="#7951ef" stopOpacity=".01" />
          </linearGradient>
        </defs>
        <polygon
          points={"0,180 " + points + " 600,180"}
          fill="url(#ins-fill)"
        />
        <polyline
          points={points}
          fill="none"
          stroke="#7045e6"
          strokeWidth="2.5"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {!peak && focus === undefined && (
        <span className="ins-zero">No activity in this period</span>
      )}
      {rows.map((r, i) => {
        const x = (i * 100) / (rows.length - 1);
        return (
          <button
            key={r.day}
            aria-label={label(r.day) + " · " + r[metric]}
            style={{ left: x + "%", width: 100 / (rows.length - 1) + "%" }}
            onMouseEnter={() => setFocus(i)}
            onFocus={() => setFocus(i)}
            onClick={() => setFocus(i)}
            onBlur={() => setFocus(undefined)}
          >
            {(focus === i || i === rows.length - 1) && (
              <i style={{ bottom: (100 * r[metric]) / (4 * step) + "%" }} />
            )}
            {focus === i && (
              <b
                style={{
                  transform:
                    x < 20
                      ? "translateX(0)"
                      : x > 80
                        ? "translateX(-100%)"
                        : "translateX(-50%)",
                }}
              >
                {label(r.day)} · {count(r[metric])}
              </b>
            )}
          </button>
        );
      })}
      <div className="ins-dates">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i}>
            {label(rows[Math.round(((rows.length - 1) * i) / 4)].day)}
          </span>
        ))}
      </div>
    </div>
  );
}
