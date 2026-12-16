import { useApp, useWorkspace, report } from "@/lib/client";
import { state, stamp, money, time } from "@/lib/model";
import { Button, Avatar, Empty } from "./ui";
import { ArrowUpRight, Bot, CalendarDays } from "lucide-react";

import { toast } from "sonner";
export function Extras() {
  const { nav, view, now, mutate } = useApp(),
    w = useWorkspace(),
    p = w.profile!,
    zone = w.config.zone;

  const done = w.calls.filter((c) => state(c, now) === "Completed");
  const pending = w.calls.filter((c) => state(c, now) === "Pending");
  const upcoming = w.calls
    .filter((c) => state(c, now) === "Confirmed")
    .sort((a, b) => a.start - b.start);
  const revenue = done.reduce((s, c) => s + c.price, 0);
  const titles: Record<string, string> = {
    home:
      "Good " +
      (new Date().getHours() < 12
        ? "morning"
        : new Date().getHours() < 17
          ? "afternoon"
          : "evening") +
      ", " +
      p.first,
    messages: "Messages",
    analytics: "Analytics",
    brands: "Brands & Work",
    wallet: "Wallet & Earnings",
    learn: "Learn & Earn",
    posts: "Scheduling Posts",
    automation: "DM Automation",
  };
  return (
    <>
      <header className="page-head">
        <div>
          <h1>{titles[view] || "Home"}</h1>
          <p>
            {view === "home"
              ? "Here’s what’s happening on your page today."
              : "Your creator workspace"}
          </p>
        </div>
        <Button onClick={() => nav("bookings")}>
          Bookings <ArrowUpRight />
        </Button>
      </header>
      {["home", "analytics", "wallet"].includes(view) && (
        <>
          <div className="stats">
            {[
              ["Earned from calls", money(revenue)],
              ["Completed calls", done.length],
              ["Needs your response", pending.length],
              ["Upcoming calls", upcoming.length],
            ].map(([k, v]) => (
              <div key={k} className="stat">
                <span>{k}</span>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <section className="panel">
            <h2>{view === "home" ? "Up next" : "Completed sessions"}</h2>
            {(view === "home" ? upcoming : done).map((c) => (
              <div key={c.id} className="line">
                <Avatar name={c.name} src={c.photo} />
                <div className="grow">
                  <strong>{c.name}</strong>
                  <p>
                    {stamp(c.start, zone)} · {time(c.start, zone)}
                  </p>
                </div>
                {money(c.price)}
              </div>
            ))}
            {!(view === "home" ? upcoming : done).length && (
              <Empty
                title="No calls here yet"
                note="Your sessions will appear here."
              />
            )}
          </section>
        </>
      )}
      {view === "messages" && (
        <section className="panel">
          <h2>Booking messages</h2>
          {w.calls
            .filter((c) => c.message)
            .slice(0, 10)
            .map((c) => (
              <div key={c.id} className="line">
                <Avatar name={c.name} src={c.photo} />
                <div>
                  <strong>{c.name}</strong>
                  <p>{c.message}</p>
                  {c.reply && <p>You · {c.reply}</p>}
                </div>
              </div>
            ))}
          {!w.calls.length && (
            <Empty
              title="No messages"
              note="Fan messages will appear with booking requests."
            />
          )}
        </section>
      )}
      {view === "brands" && (
        <section className="panel">
          <h2>Brand calls</h2>
          <p className="muted my-3">
            Let your AI agent collect budgets and timelines for brand
            collaborations. Demo only.
          </p>
          <Button
            variant="outline"
            onClick={() =>
              mutate("ai")
                .then(() => toast.success("Preference saved"))
                .catch(report)
            }
          >
            <Bot />
            {w.ai ? "Turn off" : "Enable"} AI agent
          </Button>
          {w.ai &&
            w.demo &&
            ["Zomato", "Lenskart"].map((name, i) => (
              <div className="line" key={name}>
                <Avatar name={name} />
                <div>
                  <strong>{name}</strong>
                  <p>
                    {i
                      ? "Product review · Campaign next month"
                      : "Fitness campaign · Budget discussion"}
                  </p>
                </div>
              </div>
            ))}
        </section>
      )}
      {view === "learn" && (
        <div className="panel">
          {[
            [
              "Set your availability",
              "Choose the hours fans can request and block dates when you’re away.",
            ],
            [
              "Set your rates",
              "Choose your duration and price for each call type.",
            ],
            [
              "Get booked",
              "Share your public link. Review each paid request before it expires.",
            ],
          ].map(([t, n]) => (
            <details key={t} className="py-4 border-b">
              <summary className="cursor-pointer">{t}</summary>
              <p className="muted mt-3">{n}</p>
            </details>
          ))}
        </div>
      )}
      {["posts", "automation"].includes(view) && (
        <section className="panel">
          <Empty
            title="Connect a social account"
            note="Social integrations are unavailable in this local workspace."
          >
            <Button variant="outline" onClick={() => nav("home")}>
              <CalendarDays />
              Back to home
            </Button>
          </Empty>
        </section>
      )}
    </>
  );
}
