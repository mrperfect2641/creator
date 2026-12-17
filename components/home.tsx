import { useEffect, useState } from "react";
import { addDays } from "date-fns";
import {
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Copy,
  Globe2,
  Link2,
  MessageCircle,
  SlidersHorizontal,
  Wallet,
  CalendarCheck,
  Video,
  Phone,
  Inbox,
  ExternalLink,
} from "lucide-react";
import { useApp, useWorkspace, api, copyLink } from "@/lib/client";
import {
  stamp,
  time,
  local,
  dateKey,
  deadline,
  remaining,
  state,
  money,
  minute,
} from "@/lib/model";
import { balance, totals } from "@/lib/wallet";
import { bookingFor, siteFor } from "@/lib/site";
import { Avatar, Button } from "./ui";
import { useBookingDialogs } from "./bookings";
import { Trend, dailyRows, type Report } from "./analytics";
import "./home.css";

const plural = (n: number, item: string) =>
  n + " " + item + (n === 1 ? "" : "s");
export function Home() {
  const w = useWorkspace(),
    { now, nav } = useApp(),
    { act, dialogs, upcoming, setDialog } = useBookingDialogs();
  const p = w.profile!,
    zone = w.config.zone,
    here = local(now, zone),
    today = dateKey(here),
    hour = here.getHours();
  const [day, setDay] = useState("");
  const published = w.site?.published ?? w.ready;
  const rows = w.calls.map((c) => balance(c, now));
  const totalsNow = totals(rows);
  const requests = rows
    .filter((r) => r.status === "Pending")
    .map((r) => r.call)
    .sort((a, b) => deadline(a) - deadline(b));
  const week = Array.from({ length: 7 }, (_, i) => addDays(here, i));
  const selected = week.find((d) => dateKey(d) === day);
  const schedule = upcoming.filter(
    (c) => !selected || dateKey(local(c.start, zone)) === day,
  );
  const todayCount = upcoming.filter(
    (c) => dateKey(local(c.start, zone)) === today,
  ).length;
  const [enquiries, setEnquiries] = useState(false);
  const messages = w.calls
    .filter((c) => c.message)
    .sort((a, b) => b.created - a.created);
  const mail = w.enquiries ?? [];
  const inbox = "/?view=customize&tab=inbox";
  const soon = requests[0];
  const name = p.username;
  return (
    <div className="dash">
      <header className="page-head">
        <div>
          <h1>
            Good {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"},{" "}
            {p.first}
          </h1>
          <p>
            {stamp(now, zone, "EEEE, d MMMM yyyy")} · {zone}
          </p>
        </div>
        <div className="dash-tools">
          {w.ready ? (
            <>
              <Button variant="outline" onClick={() => copyLink(name)}>
                <Link2 />
                Copy booking link
              </Button>
              <Button onClick={() => setDialog("schedule")}>
                <CalendarPlus />
                Schedule brand call
              </Button>
            </>
          ) : (
            <Button onClick={() => nav("availability")}>
              Set up bookings <ArrowRight />
            </Button>
          )}
        </div>
      </header>
      <div className="dash-metrics">
        {(
          [
            [
              "Needs your response",
              requests.length,
              soon
                ? "Next expires in " + remaining(deadline(soon) - now)
                : "All caught up",
              Clock3,
              () => (soon ? act("detail", soon) : nav("bookings")),
            ],
            [
              "Upcoming calls",
              upcoming.length,
              todayCount
                ? plural(todayCount, "call") + " today"
                : "No calls left today",
              CalendarDays,
              () => nav("bookings"),
            ],
            [
              "Completed calls",
              totalsNow.completed,
              money(totalsNow.value) + " in call value",
              CalendarCheck,
              () => nav(w.ready ? "history" : "bookings"),
            ],
            [
              "Net received",
              money(totalsNow.net),
              plural(totalsNow.clients, "paying client") + " · All time",
              Wallet,
              () => nav("wallet"),
            ],
          ] as const
        ).map(([label, value, hint, Icon, open]) => (
          <button className="dash-panel dash-stat" key={label} onClick={open}>
            <span>
              <i>
                <Icon size={17} />
              </i>
              {label}
              <ArrowUpRight size={15} />
            </span>
            <strong>{value}</strong>
            <small>{hint}</small>
          </button>
        ))}
      </div>
      <div className="dash-layout">
        <section className="dash-panel dash-agenda">
          <div className="dash-heading">
            <h2>Up next</h2>
            <button onClick={() => nav("bookings")}>
              All bookings <ArrowUpRight />
            </button>
          </div>
          <div className="dash-week">
            {week.map((d, i) => {
              const key = dateKey(d),
                count = upcoming.filter(
                  (c) => dateKey(local(c.start, zone)) === key,
                ).length;
              return (
                <button
                  aria-label={
                    stamp(+d, zone, "EEEE, d MMMM") +
                    " · " +
                    plural(count, "call")
                  }
                  aria-pressed={day === key}
                  key={key}
                  data-today={!i}
                  onClick={() => setDay(key === day ? "" : key)}
                >
                  {stamp(+d, zone, "EEE")}
                  <b>{d.getDate()}</b>
                  <i data-active={!!count} />
                </button>
              );
            })}
          </div>
          {selected && (
            <div className="dash-heading">
              <small>
                {plural(schedule.length, "call")} · {stamp(+selected, zone)}
              </small>
              <button onClick={() => setDay("")}>Show all</button>
            </div>
          )}
          {schedule.slice(0, 3).map((c) => {
            const canJoin = c.start - now <= 10 * minute;
            return (
              <button
                key={c.id}
                className="dash-line"
                onClick={() => act(canJoin ? "lobby" : "detail", c)}
              >
                <span className="dash-time">
                  <b>{time(c.start, zone)}</b>
                  <small>
                    {dateKey(local(c.start, zone)) === today
                      ? "Today"
                      : stamp(c.start, zone, "EEE, d MMM")}
                  </small>
                </span>
                <Avatar name={c.name} src={c.photo} size={36} />
                <span className="dash-grow">
                  <b>{c.name}</b>
                  <small>
                    {c.type} · {c.duration} min · {money(c.price)}
                  </small>
                </span>
                {canJoin ? (
                  <span className="dash-join">
                    {c.joined ? "Rejoin" : "Join call"}
                  </span>
                ) : (
                  <ChevronRight />
                )}
              </button>
            );
          })}
          {schedule.length > 3 && (
            <button className="dash-link" onClick={() => nav("bookings")}>
              See {schedule.length - 3} more
            </button>
          )}
          {!schedule.length && (
            <div className="dash-blank">
              <CalendarDays />
              <b>
                {selected
                  ? "No calls on this day"
                  : w.ready
                    ? "Your schedule is open"
                    : "Open your calendar for bookings"}
              </b>
              <button
                onClick={() => (selected ? setDay("") : nav("availability"))}
              >
                {selected
                  ? "See upcoming calls"
                  : w.ready
                    ? "Manage availability"
                    : "Set up availability"}{" "}
                <ArrowRight />
              </button>
            </div>
          )}
        </section>
        <section className="dash-panel">
          <div className="dash-heading">
            <h2>
              Booking requests <em>{requests.length}</em>
            </h2>
            <button onClick={() => nav("bookings")}>
              View all <ArrowUpRight />
            </button>
          </div>
          {requests.slice(0, 3).map((c) => (
            <button
              className="dash-line"
              key={c.id}
              onClick={() => act("detail", c)}
            >
              <Avatar name={c.name} src={c.photo} size={36} />
              <span className="dash-grow">
                <b>{c.name}</b>
                <small>
                  {stamp(c.start, zone, "d MMM, h:mm a")} · {c.type}
                </small>
                <small className="dash-expire">
                  Expires in {remaining(deadline(c) - now)}
                </small>
              </span>
              <span className="dash-price">
                {money(c.price)}
                <small>Review →</small>
              </span>
            </button>
          ))}
          {!requests.length && (
            <div className="dash-blank">
              <CheckCircle2 />
              <b>You’re all caught up</b>
              <small>New requests will appear here, ordered by deadline.</small>
            </div>
          )}
        </section>
        <Traffic key={name + zone + today} />
        <section className="dash-panel dash-funds">
          <div className="dash-heading">
            <h2>Wallet & Earnings</h2>
            <button onClick={() => nav("wallet")}>
              Open wallet <ArrowUpRight />
            </button>
          </div>
          <small>Recorded payments less refunds · All time</small>
          <strong>{money(totalsNow.net)}</strong>
          <div>
            <span>Completed call value</span>
            <b>{money(totalsNow.value)}</b>
          </div>
          <div>
            <span>Uncollected on completed calls</span>
            <b>{money(totalsNow.due)}</b>
          </div>
          <div>
            <span>Refunds due</span>
            <b>{money(totalsNow.refundDue)}</b>
          </div>
        </section>
        <section className="dash-panel">
          <div className="dash-heading">
            <h2>Recent messages</h2>
            {enquiries ? (
              <a href={inbox}>
                Open inbox <ArrowUpRight />
              </a>
            ) : (
              <button onClick={() => nav("messages")}>
                Messages <ArrowUpRight />
              </button>
            )}
          </div>
          <div className="dash-tabs">
            <button
              aria-pressed={!enquiries}
              onClick={() => setEnquiries(false)}
            >
              Booking messages
            </button>
            <button aria-pressed={enquiries} onClick={() => setEnquiries(true)}>
              Enquiries · {mail.length}
            </button>
          </div>
          {enquiries
            ? mail.slice(0, 3).map((m) => (
                <a key={m.id} href={inbox} className="dash-line">
                  <Inbox size={18} />
                  <span className="dash-grow">
                    <b>{m.email}</b>
                    <small>{m.message}</small>
                  </span>
                  <small>{stamp(m.created, zone, "d MMM")}</small>
                </a>
              ))
            : messages.slice(0, 3).map((c) => (
                <a
                  key={c.id}
                  className="dash-line"
                  href={"/?view=messages&thread=" + encodeURIComponent(c.id)}
                >
                  <Avatar name={c.name} src={c.photo} size={34} />
                  <span className="dash-grow">
                    <b>{c.name}</b>
                    <small>{c.message}</small>
                  </span>
                  <small>{stamp(c.created, zone, "d MMM")}</small>
                </a>
              ))}
          {!(enquiries ? mail : messages).length && (
            <div className="dash-blank">
              <MessageCircle />
              <b>
                {enquiries
                  ? "No website enquiries yet"
                  : "No booking messages yet"}
              </b>
              <small>
                {enquiries
                  ? "Visitors can contact you through your published site."
                  : "Messages sent with call requests will appear here."}
              </small>
            </div>
          )}
        </section>
        <section className="dash-panel">
          <div className="dash-heading">
            <h2>Your website</h2>
            <button onClick={() => nav("customize")}>
              Customize <ArrowUpRight />
            </button>
          </div>
          {[
            {
              title: "Creator website",
              live: published,
              path: siteFor(name),
              Icon: Globe2,
            },
            {
              title: "Booking page",
              live: w.ready,
              path: bookingFor(name),
              Icon: CalendarDays,
            },
          ].map(({ title, live, path, Icon }, i) => (
            <div className="dash-line" key={title}>
              <Icon size={18} />
              <span className="dash-grow">
                <b>{title}</b>
                <small>
                  {live
                    ? "Published · " + path
                    : i
                      ? "Setup needed"
                      : "Private"}
                </small>
              </span>
              {live ? (
                <>
                  <button
                    aria-label={"Copy " + title}
                    onClick={() => copyLink(name, !i)}
                  >
                    <Copy size={16} />
                  </button>
                  <a
                    aria-label={"Open " + title}
                    href={path}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink size={16} />
                  </a>
                </>
              ) : (
                <button
                  className="dash-link"
                  onClick={() => nav(i ? "availability" : "customize")}
                >
                  {i ? "Set up" : "Edit"}
                </button>
              )}
            </div>
          ))}
          {w.ready && (
            <>
              <div className="dash-heading dash-services">
                <h3>Active services</h3>
                <button onClick={() => nav("availability")}>
                  <SlidersHorizontal />
                  Availability
                </button>
              </div>
              {w.config.services
                .filter((s) => s.enabled)
                .map((s) => (
                  <button
                    key={s.type}
                    className="dash-line"
                    onClick={() => nav("pricing")}
                  >
                    {s.type === "Voice" ? <Phone /> : <Video />}
                    <span className="dash-grow">
                      {s.type} call · {s.duration} min
                    </span>
                    <b>{money(s.price)}</b>
                    <ChevronRight />
                  </button>
                ))}
            </>
          )}
        </section>
      </div>
      {dialogs}
    </div>
  );
}

type Summary = Pick<Report, "current" | "days" | "zone" | "from" | "daily">;
function Traffic() {
  const nav = useApp((s) => s.nav);
  const [data, setData] = useState<Summary>(),
    [error, setError] = useState(false),
    [retry, setRetry] = useState(0);
  const [metric, setMetric] = useState<"visitors" | "clicks" | "requests">(
    "visitors",
  );
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const next = await api<Summary>("analytics", {
          days: 7,
          summary: true,
        });
        if (active) {
          setData(next);
          setError(false);
        }
      } catch {
        if (active) setError(true);
      }
    }
    void refresh();
    const update = () => {
      if (!document.hidden) void refresh();
    };
    const timer = setInterval(update, 60000);
    window.addEventListener("focus", update);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [retry]);
  return (
    <section className="dash-panel dash-traffic">
      <div className="dash-heading">
        <h2>Last 7 days</h2>
        <button onClick={() => nav("analytics")}>
          Analytics <ArrowUpRight />
        </button>
      </div>
      {error ? (
        <div className="dash-blank">
          <b>Traffic unavailable</b>
          <button onClick={() => setRetry(retry + 1)}>Retry</button>
        </div>
      ) : data ? (
        <>
          <div className="dash-series">
            {(
              [
                ["visitors", "Landing visitors"],
                ["clicks", "Booking clicks"],
                ["requests", "Requests"],
              ] as const
            ).map(([key, label]) => (
              <button
                aria-pressed={metric === key}
                key={key}
                onClick={() => setMetric(key)}
              >
                <small>{label}</small>
                <b>{data.current?.[key] ?? 0}</b>
              </button>
            ))}
          </div>
          <Trend key={metric} rows={dailyRows(data)} metric={metric} />
        </>
      ) : (
        <div className="dash-blank" role="status">
          Loading traffic…
        </div>
      )}
    </section>
  );
}
