import { Home } from "./home";
import { WalletPage } from "./wallet";
import { Analytics } from "./analytics";
import { Messages } from "./messages";
import { useApp, useWorkspace, report } from "@/lib/client";
import { Button, Avatar, Empty } from "./ui";
import { ArrowUpRight, Bot, CalendarDays } from "lucide-react";

import { toast } from "sonner";
export function Extras() {
  const { nav, view, mutate } = useApp(),
    w = useWorkspace();
  if (view === "home") return <Home />;
  if (view === "wallet") return <WalletPage />;
  if (view === "analytics") return <Analytics />;
  if (view === "messages") return <Messages />;
  const titles: Record<string, string> = {
    brands: "Brands & Work",
    learn: "Learn & Earn",
    posts: "Scheduling Posts",
    automation: "DM Automation",
  };
  return (
    <>
      <header className="page-head">
        <div>
          <h1>{titles[view] || "Home"}</h1>
          <p>Your creator workspace</p>
        </div>
        <Button onClick={() => nav("bookings")}>
          Bookings <ArrowUpRight />
        </Button>
      </header>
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
