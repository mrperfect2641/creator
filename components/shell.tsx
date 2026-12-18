import { useState, type ReactNode } from "react";
import {
  House,
  CalendarDays,
  MessageCircle,
  ChartNoAxesCombined,
  BriefcaseBusiness,
  Bot,
  CalendarClock,
  Wallet,
  GraduationCap,
  BookOpen,
  ChevronsUpDown,
  ChevronRight,
  Menu,
  LogOut,
  UserRound,
  Palette,
  ExternalLink,
  SlidersHorizontal,
  Settings2,
} from "lucide-react";
import {
  useApp,
  useWorkspace,
  linkFor,
  report,
  openGoogle,
  type View,
} from "@/lib/client";
import { Brand, Avatar, Pop, Item, Modal, Button } from "./ui";
import { toast } from "sonner";
import { siteFor } from "@/lib/site";
import { pendingCount, unreadCount } from "@/lib/model";
const groups = [
  [
    "Overview",
    [
      ["home", "Home", House],
      ["bookings", "Bookings", CalendarDays],
      ["messages", "Messages", MessageCircle],
      ["analytics", "Analytics", ChartNoAxesCombined],
    ],
  ],
  [
    "Main",
    [
      ["brands", "Brands & Work", BriefcaseBusiness],
      ["automation", "DM Automation", Bot],
      ["posts", "Scheduling Posts", CalendarClock],
    ],
  ],
  [
    "More",
    [
      ["wallet", "Wallet & Earnings", Wallet],
      ["learn", "Learn & Earn", GraduationCap],
    ],
  ],
] as const;
const scenarios = [
  ["setup", "First-time setup"],
  ["empty", "Empty bookings"],
  ["new", "New fan request"],
  ["conflict", "Two requests for one time"],
  ["advance", "30 minutes before a call"],
  ["soon", "Lobby open · 8 min"],
  ["live", "Call starting now"],
  ["late", "Fan waiting · 3 min late"],
  ["reset", "Restore sample account"],
];
export function Shell({ children }: { children: ReactNode }) {
  const w = useWorkspace(),
    p = w.profile!,
    { nav, view, mutate, go, guard, now } = useApp();
  const waiting = pendingCount(w.calls, now),
    unread = unreadCount(w.calls, now);
  const [menu, setMenu] = useState(false),
    [demo, setDemo] = useState(false),
    [logout, setLogout] = useState(false);
  function route(v: View) {
    setMenu(false);
    nav(v);
  }
  const sidebar = (
    <>
      <button onClick={() => route("home")}>
        <Brand />
      </button>
      <div className="side-scroll">
        <div className="nav-group">
          <h4>Your website</h4>
          <button
            className="website"
            onClick={() => route("customize")}
            title="Customize website"
          >
            <Avatar name={p.first} src={p.photo} size={26} />
            <span className="truncate">Customize website</span>
            <ChevronRight size={15} />
          </button>
          {(w.site?.published ?? w.ready) && (
            <a
              className="nav-item"
              href={siteFor(p.username)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink />
              View website
            </a>
          )}
        </div>
        {groups.map(([title, items]) => (
          <div className="nav-group" key={title}>
            <h4>{title}</h4>
            {items.map(([id, label, Icon]) => (
              <button
                key={id}
                className="nav-item"
                aria-current={
                  view === id ||
                  (id === "bookings" &&
                    ["history", "pricing", "availability"].includes(view))
                    ? "page"
                    : undefined
                }
                onClick={() => route(id)}
              >
                <Icon />
                {label}
                {id === "bookings" && waiting > 0 && (
                  <b className="nav-count">{waiting}</b>
                )}
                {id === "messages" && unread > 0 && (
                  <b className="nav-count">{unread}</b>
                )}
                {id === "brands" && w.ai && <b className="badge">2</b>}
              </button>
            ))}
            {title === "More" && (
              <a
                href="/doc"
                target="_blank"
                rel="noopener noreferrer"
                className="nav-item"
              >
                <BookOpen /> Creator guide <ExternalLink size={14} />
              </a>
            )}
          </div>
        ))}
      </div>
      <Pop
        align="start"
        trigger={
          <button className="account">
            <Avatar name={p.first} src={p.photo} size={35} />
            <span className="truncate">
              <strong>
                {p.first} {p.last}
              </strong>
              <small>@{p.username}</small>
              {w.google && (
                <small className="google-on">Google connected</small>
              )}
            </span>
            <ChevronsUpDown size={16} />
          </button>
        }
      >
        <Item onClick={() => route("profile")}>
          <UserRound />
          Edit profile
        </Item>
        {!w.demo && !w.google && (
          <Item onClick={() => openGoogle("link").catch(report)}>
            <ExternalLink />
            Connect Google
          </Item>
        )}
        <Item onClick={() => route("customize")}>
          <Palette />
          Customize website
        </Item>
        {(w.site?.published ?? w.ready) && (
          <Item
            onClick={() =>
              window.open(siteFor(p.username), "_blank", "noopener")
            }
          >
            <ExternalLink />
            View website
          </Item>
        )}
        {w.ready && (
          <Item
            onClick={() =>
              window.open(linkFor(p.username), "_blank", "noopener")
            }
          >
            <ExternalLink />
            View booking page
          </Item>
        )}
        {w.demo && (
          <Item
            onClick={() => {
              setMenu(false);
              setDemo(true);
            }}
          >
            <SlidersHorizontal />
            Demo scenarios
          </Item>
        )}
        <Item onClick={() => route("welcome")}>
          <House />
          Landing page
        </Item>
        <Item
          onClick={() => {
            setMenu(false);
            setLogout(true);
          }}
        >
          <LogOut />
          Sign out
        </Item>
      </Pop>
    </>
  );
  return (
    <div className="shell">
      <aside className="sidebar">{sidebar}</aside>
      <div className="mobile-bar">
        <Brand />
        <Button
          variant="icon"
          aria-label="Open navigation"
          onClick={() => setMenu(true)}
        >
          <Menu />
        </Button>
      </div>
      {menu && (
        <Modal
          title="Navigation"
          hide
          close={() => setMenu(false)}
          className="mobile-menu"
        >
          {sidebar}
        </Modal>
      )}
      <main className="main">{children}</main>
      {demo && (
        <Modal title="Demo scenarios" close={() => setDemo(false)}>
          <p className="muted mb-4">
            Changes apply to the shared example account. Setup, empty and
            restore replace its bookings.
          </p>
          {guard ? (
            <p>Save or discard your changes first.</p>
          ) : (
            scenarios.map(([scenario, label]) => (
              <button
                className="menu-item"
                key={scenario}
                onClick={async () => {
                  try {
                    await mutate("scenario", { scenario });
                    setDemo(false);
                    go("bookings");
                    toast.success(label);
                  } catch (e) {
                    report(e);
                  }
                }}
              >
                <Settings2 />
                {label}
                <ChevronRight className="ml-auto" />
              </button>
            ))
          )}
        </Modal>
      )}
      {logout && (
        <Modal title="Sign out?" close={() => setLogout(false)}>
          <p>
            {guard
              ? "Your unsaved changes will be lost."
              : "Your saved bookings will be here when you return."}
          </p>
          <div className="actions">
            <Button variant="outline" onClick={() => setLogout(false)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                try {
                  await mutate("logout");
                  go("welcome");
                } catch (e) {
                  report(e);
                }
              }}
            >
              Sign out
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
