"use client";
import { useEffect, useState } from "react";
import {
  Activity,
  CalendarDays,
  Users,
  MousePointer2,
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

const tabs = ["Accounts", "Activity", "Bookings"] as const;
type Tab = (typeof tabs)[number];
const initial = {
  tab: "Accounts" as Tab,
  email: "",
  search: "",
  date: "",
  scheduled: false,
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
        const res = await send({ action: "report", ...q, from, to });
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
  }, [q, version, login]);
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
  const { summary: s, popular, rows, more } = data;
  const accounts = q.tab === "Accounts",
    events = q.tab === "Activity";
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
      ? ["Creator", "Event", "Page / area", "Device", "Time"]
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
            <h1>Platform overview</h1>
            <p>
              Updated {format(data.now)} ·{" "}
              {Intl.DateTimeFormat().resolvedOptions().timeZone}
            </p>
          </div>
          <Button variant="outline" disabled={busy} onClick={refresh}>
            <RefreshCw className={busy ? "animate-spin" : ""} />
            Refresh
          </Button>
        </div>
        <div className="opsmetrics">
          {[
            {
              label: "Registered creators",
              value: s.accounts,
              info: "+" + s.signups + " in 7 days",
              Icon: Users,
            },
            {
              label: "Active creators",
              value: s.active,
              info: "Last 24 hours",
              Icon: Activity,
            },
            {
              label: "Control clicks",
              value: s.clicks,
              info: "Last 24 hours",
              Icon: MousePointer2,
            },
            {
              label: "Bookings",
              value: s.bookings,
              info: "All statuses · lifetime",
              Icon: CalendarDays,
            },
          ].map(({ label, value, info, Icon }) => (
            <section key={label}>
              <Icon size={19} />
              {label}
              <b>{value.toLocaleString()}</b>
              <small>{info}</small>
            </section>
          ))}
        </div>
        <section className="opspages">
          <div>
            <h2>Most viewed pages</h2>
            <small>All creators · 7 days</small>
          </div>
          {popular.length ? (
            popular.map((p) => (
              <div key={p.page}>
                <strong>{p.page}</strong> {p.views}
                <div>
                  <i
                    style={{ width: (p.views / popular[0].views) * 100 + "%" }}
                  />
                </div>
              </div>
            ))
          ) : (
            <p>Page views will appear as creators use their workspace.</p>
          )}
        </section>
        <section className="opslist">
          <div className="opstabs">
            {tabs.map((tab) => (
              <button
                key={tab}
                aria-pressed={tab === q.tab}
                onClick={() => change({ tab, date: "", kind: "All" })}
              >
                {tab}
              </button>
            ))}
          </div>
          <div className="opstools">
            {q.email ? (
              <Button variant="light" onClick={() => change({ email: "" })}>
                {q.email}
                <X />
              </Button>
            ) : (
              <input
                type="search"
                aria-label="Search creators"
                placeholder="Search name, handle or email"
                value={q.search}
                maxLength={100}
                onChange={(e) => change({ search: e.target.value })}
              />
            )}
            {events && (
              <select
                aria-label="Event type"
                value={q.kind}
                onChange={(e) => change({ kind: e.target.value })}
              >
                {["All", "Click", "Page", "Action"].map((k) => (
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
            {q.tab !== "Bookings" && (
              <Button variant="outline" onClick={() => setIps(!ips)}>
                {ips ? <EyeOff /> : <Eye />}
                {ips ? "Hide IPs" : "Show IPs"}
              </Button>
            )}
            {(q.date || q.search || q.email || q.kind !== "All") && (
              <Button
                variant="ghost"
                onClick={() => setQ({ ...initial, tab: q.tab })}
              >
                Clear filters
              </Button>
            )}
          </div>
          {error ? (
            <p role="alert">{error}</p>
          ) : (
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
                  rows.map((r) => {
                    const person = (
                      <button
                        className="opsuser"
                        onClick={() =>
                          change({
                            email: r.email,
                            search: "",
                            tab: "Activity",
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
                    const ip = ips ? (
                      <small>{r.ip || "IP unavailable"}</small>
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
                            <small>{r.page}</small>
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
                            person,
                            <>
                              <span>{r.kind}</span>
                              <small>{r.label}</small>
                            </>,
                            [r.page, r.area].filter(Boolean).join(" · ") || "—",
                            <>
                              {r.device}
                              {ip}
                            </>,
                            format(r.occurred),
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
                            <span>{r.status}</span>,
                          ];
                    return (
                      <tr key={r.email + (r.id || "")}>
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
          Activity and click counts cover up to 180 days. IPs are available for
          up to 30 days. Earlier registrations may have no recorded date. Page
          views include returning to a tab.
        </p>
      </div>
    </main>
  );
}
