import { useState } from "react";
import {
  ArrowUpRight,
  Users,
  MousePointer2,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  Globe2,
  CheckCircle2,
} from "lucide-react";
import type { Report } from "@/lib/admin-report";

type Overview = Report["overview"];
export type Drill = {
  tab: "Guide" | "Activity";
  page?: string;
  chapter?: string;
  date?: string;
  control?: string;
  kind?: string;
};
const metrics = {
  views: "Workspace views",
  clicks: "Workspace clicks",
  actions: "Saved actions",
  docs: "Guide views",
} as const;
type Metric = keyof typeof metrics;
function dayName(date: string) {
  return new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}
const number = (value: number) => value.toLocaleString("en-IN");
export function periodCopy(days: number, ago: number) {
  const today = days === 1 && !ago;
  const yesterday = !!ago;
  return {
    short: yesterday ? "Yesterday" : today ? "Today" : "Last " + days + " days",
    across: yesterday
      ? "Across yesterday"
      : today
        ? "Across today"
        : "Across the last " + days + " days",
    newer: yesterday
      ? "new yesterday"
      : today
        ? "new today"
        : "new in " + days + " days",
    compare: yesterday
      ? "vs the day before"
      : today
        ? "vs yesterday"
        : "vs previous " + days + " days",
    events: yesterday
      ? "Events yesterday"
      : today
        ? "Events today"
        : "Events in the last " + days + " days",
  };
}
const amount = (value: number, label: string) =>
  number(value) + " " + label + (value === 1 ? "" : "s");
function delta(value: number, previous: number) {
  const diff = value - previous;
  return diff === 0
    ? "No change"
    : (diff > 0 ? "+" : "−") + number(Math.abs(diff));
}
export function OverviewPanel({
  report,
  drill,
}: {
  report: Overview;
  drill: (next: Drill) => void;
}) {
  const {
    summary: s,
    totals: t,
    before,
    daily,
    days,
    ago,
    top,
    guide,
    email,
  } = report;
  const [metric, select] = useState<Metric>("views"),
    [hover, setHover] = useState<number | null>(null),
    [ranking, setRanking] = useState("guide");
  const upper = Math.max(1, ...daily.map((d) => d[metric]));
  const active = hover === null ? null : daily[hover];
  const docs = ranking === "guide",
    clicks = ranking === "clicks";
  const list = docs ? guide : clicks ? report.controls : top;
  const key = docs ? "docs" : clicks ? "clicks" : "views";
  const kind =
    metric === "clicks" ? "Click" : metric === "actions" ? "Action" : "Page";
  const period = periodCopy(days, ago);
  return (
    <>
      <div className="opsmetrics">
        {[
          email
            ? {
                label: "Days active",
                value: daily.filter((d) => d.active).length,
                info: period.across,
                Icon: Users,
              }
            : {
                label: "Registered creators",
                value: s.accounts,
                info: number(s.signups) + " " + period.newer,
                Icon: Users,
              },
          {
            label: email ? "Workspace clicks" : "Active creators",
            value: email ? t.clicks : t.active,
            info: amount(t.views, "workspace view"),
            Icon: MousePointer2,
          },
          {
            label: "Guide views",
            value: t.docs,
            info: email
              ? amount(guide.length, "chapter") + " viewed"
              : amount(t.readers, "creator") +
                " · " +
                amount(t.guests, "guest session"),
            Icon: BookOpen,
          },
          {
            label: "New bookings",
            value: s.newBookings,
            info: amount(s.bookings, "total booking"),
            Icon: CalendarDays,
          },
        ].map(({ label, value, info, Icon }) => (
          <section key={label}>
            <Icon size={20} />
            {label}
            <b>{number(value)}</b>
            <small>{info}</small>
          </section>
        ))}
      </div>
      <div className="op-panels">
        <section className="op-trend">
          <div className="op-between">
            <h2>
              <ChartNoAxesCombined size={19} />
              Daily activity
            </h2>
            <select
              aria-label="Trend metric"
              value={metric}
              onChange={(e) => select(e.target.value as Metric)}
            >
              {Object.entries(metrics).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="op-total">
            <b>{number(t[metric])}</b>
            <small>
              {delta(t[metric], before[metric])} {period.compare}
            </small>
          </div>
          <div className="op-graph" onMouseLeave={() => setHover(null)}>
            <span className="op-high">{number(upper)}</span>
            <span className="op-low">0</span>
            {daily.map((d, i) => (
              <button
                key={d.day}
                aria-label={
                  dayName(d.day) + ", " + d[metric] + " " + metrics[metric]
                }
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onMouseEnter={() => setHover(i)}
                onClick={() =>
                  drill({
                    tab: metric === "docs" ? "Guide" : "Activity",
                    date: d.day,
                    kind,
                    page:
                      metric === "docs" || metric === "actions"
                        ? ""
                        : "workspace",
                  })
                }
              >
                <i style={{ height: (d[metric] / upper) * 100 + "%" }} />
              </button>
            ))}
            {active && (
              <strong
                style={{
                  left:
                    Math.min(
                      82,
                      Math.max(18, (((hover ?? 0) + 0.5) / days) * 100),
                    ) + "%",
                }}
              >
                {dayName(active.day)} · {number(active[metric])}
              </strong>
            )}
            {!t[metric] && (
              <p>No {metrics[metric].toLowerCase()} recorded yet</p>
            )}
          </div>
          <div className="op-axis">
            {daily.map((d, i) =>
              i === 0 || i === days - 1 || i === Math.floor(days / 2) ? (
                <small key={i}>{dayName(d.day)}</small>
              ) : null,
            )}
          </div>
          <div className="op-stats">
            <button
              onClick={() =>
                drill({ tab: "Activity", kind: "Click", page: "workspace" })
              }
            >
              <b>{number(t.clicks)}</b>{" "}
              {t.clicks === 1 ? "workspace click" : "workspace clicks"}
            </button>
            <button onClick={() => drill({ tab: "Activity", kind: "Action" })}>
              <b>{number(t.actions)}</b>{" "}
              {t.actions === 1 ? "saved action" : "saved actions"}
            </button>
          </div>
        </section>
        <section className="op-rank">
          <div className="op-between">
            <h2>
              {docs ? <BookOpen size={18} /> : <Globe2 size={18} />}
              {docs
                ? "Guide readership"
                : clicks
                  ? "Top controls"
                  : "Workspace traffic"}
            </h2>
            <select
              aria-label="Rank by"
              value={ranking}
              onChange={(e) => setRanking(e.target.value)}
            >
              <option value="guide">Chapters</option>
              <option value="pages">Pages</option>
              <option value="clicks">Clicks</option>
            </select>
          </div>
          <small>
            {docs ? "Chapter views" : clicks ? "Control clicks" : "Page views"}{" "}
            · {period.short}
          </small>
          <div className="op-ranking">
            {list.length ? (
              list.slice(0, 4).map((r) => {
                const count = r[key];
                return (
                  <button
                    key={r.section}
                    onClick={() =>
                      drill(
                        docs
                          ? { tab: "Guide", chapter: r.section }
                          : clicks
                            ? {
                                tab: "Activity",
                                page: "workspace",
                                control: r.section,
                                kind: "Click",
                              }
                            : { tab: "Activity", page: r.section },
                      )
                    }
                  >
                    <span>{r.section}</span>
                    <b>{number(count)}</b>
                    <i>
                      <em
                        style={{ width: (count / list[0][key]) * 100 + "%" }}
                      />
                    </i>
                  </button>
                );
              })
            ) : (
              <p>
                {docs
                  ? "Chapter rankings appear when someone opens the creator guide."
                  : clicks
                    ? "No workspace clicks in this period."
                    : "No workspace pages viewed in this period."}
              </p>
            )}
          </div>
          <div className="op-stats">
            {docs ? (
              <>
                <div>
                  <b>{t.searches}</b> search opens
                </div>
                <div>
                  <b>{t.opens}</b> app opens
                </div>
              </>
            ) : (
              <div>
                <b>{list.length}</b>{" "}
                {clicks ? "Controls clicked" : "Pages visited"}
              </div>
            )}
            <button
              className="op-toggle"
              onClick={() =>
                drill(
                  docs
                    ? { tab: "Guide" }
                    : {
                        tab: "Activity",
                        page: "workspace",
                        kind: clicks ? "Click" : "Page",
                      },
                )
              }
            >
              View events <ArrowUpRight size={14} />
            </button>
          </div>
        </section>
      </div>
      <section className="op-status">
        <h2>
          <CheckCircle2 size={18} />
          Booking status <small>All dates</small>
        </h2>
        <div>
          <i />
          {s.pending} awaiting response
        </div>
        <div>
          <i />
          {s.upcoming} confirmed & active
        </div>
        <div>
          <i />
          {s.completed} completed
        </div>
        <div>
          <strong>₹{number(s.value)}</strong> completed call value
        </div>
      </section>
    </>
  );
}
