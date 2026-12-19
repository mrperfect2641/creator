"use client";
import { useEffect, useState } from "react";
import {
  BookOpen,
  Monitor,
  MousePointer2,
  CheckCircle2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  ArrowUpRight,
  Eye,
  EyeOff,
  X,
} from "lucide-react";
import { Brand, Button } from "@/components/ui";
import type { Report } from "@/lib/admin-report";
import "./console.css";
import { OverviewPanel, periodCopy, type Drill } from "./overview";
import { chapters } from "@/app/doc/chapters";

const tabs = ["Accounts", "Activity", "Guide", "Bookings"] as const;
type Tab = (typeof tabs)[number];
const initial = {
  tab: "Accounts" as Tab,
  email: "",
  search: "",
  date: "",
  scheduled: false,
  days: 7,
  ago: 0,
  chapter: "",
  audience: "All",
  page: "",
  control: "",
  offset: 0,
  kind: "All",
};
const format = (ms: string | number) =>
  ms
    ? new Date(Number(ms)).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "medium",
      })
    : "—";
async function send(data: object) {
  const r = await fetch("/api/control", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return { status: r.status, body: await r.json() };
}
export default function Console() {
  const [q, setQ] = useState(initial),
    [data, setData] = useState<(Report & { expires: number }) | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(true),
    [ips, setIps] = useState(false),
    [version, update] = useState(0),
    [login, setLogin] = useState(false);
  const refresh = () => update((n) => n + 1);
  function change(next: Partial<typeof q>) {
    setQ((old) => ({ ...old, offset: 0, ...next }));
  }
  function clear() {
    setLogin(true);
    setData(null);
    setIps(false);
    setQ(initial);
    setBusy(false);
  }
  useEffect(() => {
    if (login) return;
    let stopped = false;
    setBusy(true);
    setError("");
    const timer = setTimeout(async () => {
      const start = new Date(q.date + "T00:00:00");
      const from = q.date ? start.getTime() : 0,
        to = q.date ? start.setDate(start.getDate() + 1) : undefined;
      try {
        const res = await send({
          action: "report",
          ...q,
          showIp: ips,
          from,
          to,
          zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        });
        if (stopped) return;
        if (res.status === 401) {
          clear();
          return;
        }
        if (res.status !== 200) throw Error(res.body.error);
        setData(res.body);
      } catch (e) {
        if (!stopped)
          setError(e instanceof Error ? e.message : "Connection failed");
      } finally {
        if (!stopped) setBusy(false);
      }
    }, 200);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [q, version, login, ips]);
  useEffect(() => {
    if (!data) return;
    const expire = () => {
      clear();
      setError("Session expired. Sign in again.");
    };
    const timer = setTimeout(expire, Math.max(0, data.expires - data.now));
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", restore);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pageshow", restore);
    };
  }, [data]);
  if (!data)
    return (
      <main className="ops gate">
        <section>
          <Brand />
          <ShieldCheck size={36} color="var(--purple)" />
          <h1>Administrator access</h1>
          {login ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError("");
                const fields = new FormData(e.currentTarget);
                try {
                  const r = await send({
                    action: "login",
                    username: fields.get("username"),
                    password: fields.get("password"),
                  });
                  if (r.status !== 200) throw Error(r.body.error);
                  setLogin(false);
                  refresh();
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Connection failed",
                  );
                  setBusy(false);
                }
              }}
            >
              <label>
                Username
                <input name="username" autoComplete="username" required />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </label>
              <Button type="submit" busy={busy}>
                Sign in
              </Button>
            </form>
          ) : busy ? (
            <p>Checking access…</p>
          ) : (
            <Button onClick={refresh}>Retry</Button>
          )}
          {error && <p role="alert">{error}</p>}
        </section>
      </main>
    );
  const { overview, rows, more } = data;
  const guide = q.tab === "Guide";
  function drill(next: Drill) {
    change({ ...initial, days: q.days, ago: q.ago, email: q.email, ...next });
    document.querySelector(".opslist")?.scrollIntoView({ block: "start" });
  }
  const filtered = !!(
    q.date ||
    q.search ||
    q.email ||
    q.kind !== "All" ||
    q.chapter ||
    q.control ||
    q.page ||
    q.audience !== "All"
  );
  const accounts = q.tab === "Accounts",
    events = q.tab === "Activity" || guide;
  const focused = events && !!q.email;
  const records = rows.reduce<typeof rows>((out, row) => {
    const prev = out[out.length - 1];
    if (
      focused &&
      row.kind === "Page" &&
      prev?.kind === row.kind &&
      prev.page === row.page &&
      prev.area === row.area &&
      prev.ip === row.ip &&
      prev.device === row.device &&
      prev.occurred - row.occurred <= 300000
    ) {
      prev.earliest = row.occurred;
      prev.count = (prev.count || 1) + 1;
    } else out.push({ ...row });
    return out;
  }, []);
  const dateLabel = accounts
    ? "Registration date"
    : events
      ? "Activity date"
      : q.scheduled
        ? "Call date"
        : "Booking date";
  const columns = accounts
    ? [
        "Creator",
        "Registered",
        "Last seen",
        "Last activity",
        "Clicks",
        "Bookings",
      ]
    : events
      ? [
          ...(focused ? [] : [guide ? "Reader" : "Creator"]),
          "Event",
          guide ? "Chapter" : "Page / area",
          "Device",
          "Time",
        ]
      : ["Creator", "Guest", "Service", "Booked on", "Scheduled for", "Status"];
  return (
    <main className="ops">
      <div className="opsbar">
        <Brand />
        <Button
          variant="outline"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const result = await send({ action: "logout" });
              if (result.status !== 200) throw Error();
              clear();
              setError("");
            } catch {
              setBusy(false);
              setError("Sign out failed. Please retry.");
            }
          }}
        >
          <LogOut />
          Sign out
        </Button>
      </div>
      <div className="opsbody">
        <div className="opstitle">
          <div>
            <h1>
              {q.email
                ? (overview.email === q.email && overview.summary.creator) ||
                  "Creator overview"
                : "Platform overview"}
            </h1>
            {q.email && (
              <button
                className="op-toggle"
                onClick={() => change({ email: "" })}
              >
                {q.email} <X size={14} /> All creators
              </button>
            )}
            <p>
              Updated {format(data.now)} ·{" "}
              {Intl.DateTimeFormat().resolvedOptions().timeZone}
            </p>
          </div>
          <div className="op-period">
            {(
              [
                ["Today", 1, 0],
                ["Yesterday", 1, 1],
                ["7 days", 7, 0],
                ["30 days", 30, 0],
                ["90 days", 90, 0],
              ] as const
            ).map(([label, days, ago]) => (
              <button
                key={label}
                aria-pressed={days === q.days && ago === q.ago}
                onClick={() => change({ days, ago, date: "" })}
              >
                {label}
              </button>
            ))}
          </div>
          <Button variant="outline" disabled={busy} onClick={refresh}>
            <RefreshCw className={busy ? "animate-spin" : ""} />
            Refresh
          </Button>
        </div>
        <OverviewPanel report={overview} drill={drill} />
        <section className="opslist">
          <div className="opstabs">
            {tabs.map((tab) => (
              <button
                key={tab}
                aria-pressed={tab === q.tab}
                onClick={() =>
                  change({
                    tab,
                    date: "",
                    kind: "All",
                    chapter: "",
                    page: "",
                    control: "",
                    audience: "All",
                  })
                }
              >
                {tab}
              </button>
            ))}
          </div>
          {guide && (
            <div className="op-docs">
              <div>
                <strong>{overview.totals.readers}</strong> Creator readers
              </div>
              <div>
                <strong>{overview.totals.guests}</strong> Guest sessions
              </div>
              <div>
                <strong>{overview.totals.images}</strong> Screenshot opens
              </div>
              <div>
                <strong>{overview.totals.checks}</strong> Steps checked
              </div>
              <small>
                {periodCopy(overview.days, overview.ago).short} ·{" "}
                {overview.email ? "Selected creator" : "All readers"} · Guest
                sessions are counted per browser tab.
              </small>
            </div>
          )}
          <div className="opstools">
            {q.email ? (
              <Button variant="light" onClick={() => change({ email: "" })}>
                {q.email}
                <X />
              </Button>
            ) : (
              q.audience !== "Guests" && (
                <input
                  type="search"
                  aria-label="Search creators"
                  placeholder="Search name, handle or email"
                  value={q.search}
                  maxLength={100}
                  onChange={(e) => change({ search: e.target.value })}
                />
              )
            )}
            {guide && (
              <>
                {!q.email && (
                  <select
                    aria-label="Audience"
                    value={q.audience}
                    onChange={(e) =>
                      change({ audience: e.target.value, search: "" })
                    }
                  >
                    <option value="All">All readers</option>
                    <option>Creators</option>
                    <option>Guests</option>
                  </select>
                )}
                <select
                  aria-label="Guide chapter"
                  value={q.chapter}
                  onChange={(e) => change({ chapter: e.target.value })}
                >
                  <option value="">All chapters</option>
                  {chapters.map((c) => (
                    <option key={c.id}>{c.title}</option>
                  ))}
                </select>
              </>
            )}
            {q.control && (
              <Button variant="light" onClick={() => change({ control: "" })}>
                {q.control}
                <X />
              </Button>
            )}
            {q.page && (
              <Button variant="light" onClick={() => change({ page: "" })}>
                {q.page}
                <X />
              </Button>
            )}
            {events && (
              <select
                aria-label="Event type"
                value={q.kind}
                onChange={(e) => change({ kind: e.target.value })}
              >
                {(guide
                  ? ["All", "Click", "Page"]
                  : ["All", "Click", "Page", "Action"]
                ).map((k) => (
                  <option value={k} key={k}>
                    {k === "All" ? "All events" : k}
                  </option>
                ))}
              </select>
            )}
            {q.tab === "Bookings" && (
              <select
                aria-label="Date field"
                value={Number(q.scheduled)}
                onChange={(e) => change({ scheduled: e.target.value === "1" })}
              >
                <option value="0">Booked on</option>
                <option value="1">Scheduled for</option>
              </select>
            )}
            <label>
              {dateLabel}
              <input
                type="date"
                value={q.date}
                onChange={(e) => change({ date: e.target.value })}
              />
            </label>
            {q.tab !== "Bookings" && q.audience !== "Guests" && (
              <Button variant="outline" onClick={() => setIps(!ips)}>
                {ips ? <EyeOff /> : <Eye />}
                {ips ? "Hide IPs" : "Show IPs"}
              </Button>
            )}
            {filtered && (
              <Button
                variant="ghost"
                onClick={() =>
                  setQ({ ...initial, tab: q.tab, days: q.days, ago: q.ago })
                }
              >
                Clear filters
              </Button>
            )}
          </div>
          {error ? (
            <p role="alert">{error}</p>
          ) : (
            <>
              <p className="op-caption">
                {events
                  ? (q.date
                      ? "Events on " + q.date
                      : periodCopy(q.days, q.ago).events) +
                    (focused ? " · Repeat views grouped within 5 minutes" : "")
                  : q.date
                    ? dateLabel + " · " + q.date
                    : "All dates"}{" "}
                · Newest first{accounts ? " by last activity" : ""}
              </p>
              <table aria-busy={busy}>
                <thead>
                  <tr>
                    {columns.map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {!busy &&
                    records.map((r) => {
                      const person = !r.email ? (
                        <strong>Guest reader</strong>
                      ) : (
                        <button
                          className="opsuser"
                          onClick={() =>
                            change({
                              email: r.email,
                              search: "",
                              tab: guide ? "Guide" : "Activity",
                              audience: "All",
                              date: "",
                              kind: "All",
                            })
                          }
                        >
                          <strong>
                            {r.name || r.username || "Profile incomplete"}{" "}
                            <ArrowUpRight size={14} />
                          </strong>
                          <small>{r.email}</small>
                          {r.username && <small>@{r.username}</small>}
                        </button>
                      );
                      const ip =
                        ips && r.email ? (
                          <small>
                            {r.ip
                              ? `${r.city || "City unavailable"} · ${r.ip}`
                              : "IP unavailable"}
                          </small>
                        ) : null;
                      const cells = accounts
                        ? [
                            person,
                            <>
                              {format(r.registered_at)}
                              <small>
                                {r.signup_method || "Unknown method"}
                                {r.google ? " · Google linked" : ""}
                              </small>
                            </>,
                            <>
                              {format(r.occurred)}
                              {ip}
                            </>,
                            <>
                              {r.label || "—"}
                              <small>
                                {r.page === "Creator guide" ? r.area : r.page}
                              </small>
                            </>,
                            r.clicks,
                            <button
                              className="opslink"
                              onClick={() =>
                                change({
                                  tab: "Bookings",
                                  email: r.email,
                                  search: "",
                                  date: "",
                                })
                              }
                            >
                              {r.bookings} ↗
                            </button>,
                          ]
                        : events
                          ? [
                              ...(focused ? [] : [person]),
                              <div className="op-event" data-kind={r.kind}>
                                <i>
                                  {r.page === "Creator guide" ? (
                                    <BookOpen />
                                  ) : r.kind === "Page" ? (
                                    <Monitor />
                                  ) : r.kind === "Click" ? (
                                    <MousePointer2 />
                                  ) : (
                                    <CheckCircle2 />
                                  )}
                                </i>
                                <div>
                                  <strong>
                                    {r.kind === "Page" &&
                                    r.page !== "Creator guide"
                                      ? "Viewed page"
                                      : r.kind === "Click" &&
                                          r.page !== "Creator guide"
                                        ? "Clicked " + r.label
                                        : r.label}
                                  </strong>
                                  <small>
                                    {r.page === "Creator guide"
                                      ? "Creator guide"
                                      : r.kind === "Action"
                                        ? "Account action"
                                        : r.kind === "Page"
                                          ? "Workspace"
                                          : "Control click"}
                                    {r.count ? " · " + r.count + " views" : ""}
                                  </small>
                                </div>
                              </div>,
                              r.page === "Creator guide" ? (
                                r.area
                              ) : r.page ? (
                                <>
                                  {r.page.charAt(0).toUpperCase() +
                                    r.page.slice(1)}
                                  {r.area && <small>{r.area}</small>}
                                </>
                              ) : (
                                "Account"
                              ),
                              <>
                                {r.device}
                                {ip}
                              </>,
                              <>
                                {format(r.occurred)}
                                {r.earliest && (
                                  <small>First view {format(r.earliest)}</small>
                                )}
                              </>,
                            ]
                          : [
                              person,
                              <>
                                {r.guest}
                                <small>{r.brand ? "Brand" : "Fan"}</small>
                              </>,
                              <>
                                {r.service} · {r.duration} min
                                <small>
                                  ₹{Number(r.price).toLocaleString("en-IN")}
                                </small>
                              </>,
                              format(r.created),
                              format(r.start),
                              <span data-status={r.status}>{r.status}</span>,
                            ];
                      return (
                        <tr key={String(r.email) + (r.id || "")}>
                          {cells.map((cell, i) => (
                            <td key={columns[i]} data-label={columns[i]}>
                              <div>{cell}</div>
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </>
          )}
          {!error && (busy || !rows.length) && (
            <p className="opsblank">
              {busy ? "Loading records…" : "No matching records"}
            </p>
          )}
          <div className="opsfoot">
            <small>
              {q.offset + (rows.length ? 1 : 0)}–{q.offset + rows.length} ·{" "}
              {q.tab}
            </small>
            <Button
              size="sm"
              variant="outline"
              disabled={!q.offset || busy}
              onClick={() => change({ offset: q.offset - 20 })}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!more || busy}
              onClick={() => change({ offset: q.offset + 20 })}
            >
              Next
            </Button>
          </div>
        </section>
        <p>
          Activity and click counts cover up to 180 days. Cities are
          approximate. IPs are available for up to 30 days. Earlier
          registrations may have no recorded date. Page views include returning
          to a tab.
        </p>
      </div>
    </main>
  );
}
