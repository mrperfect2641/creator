import { balance } from "@/lib/wallet";
import { useEffect, useState, useMemo } from "react";
import { addDays, startOfWeek } from "date-fns";
import { dateKey, local, slots } from "@/lib/model";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  ArrowLeft,
  BriefcaseBusiness,
  Globe,
  MessageSquareText,
  ArrowUpRight,
  CalendarDays,
  CalendarCheck,
  Video,
  Mic,
  Radio,
  Clock3,
  ChevronRight,
  SlidersHorizontal,
  Copy,
  Phone,
  Ellipsis,
  Wallet,
  Check,
  AlertCircle,
  X,
  Sparkles,
  TrendingUp,
  Link2,
} from "lucide-react";
import {
  deadline,
  remaining,
  time,
  money,
  end,
  hour,
  minute,
  stamp,
  state,
  conflict,
  emailIssue,
  type Call,
} from "@/lib/model";
import { useApp, useWorkspace, copyLink, linkFor, report } from "@/lib/client";
import { siteFor } from "@/lib/site";
import {
  Button,
  Modal,
  Pop,
  Item,
  Avatar,
  Empty,
  FieldError,
  Select,
} from "./ui";

export function BookingLink({ compact = false }: { compact?: boolean }) {
  const w = useWorkspace(),
    p = w.profile!;
  return (
    <div className={compact ? "compact-link" : "panel share"}>
      {compact ? (
        <Link2 size={17} />
      ) : (
        <>
          <h3>Your booking link</h3>
          <p>
            Share your link with fans and brands so they can request a call.
          </p>
        </>
      )}
      <div className="share-link">
        <span className="truncate">
          {compact && <small className="block">Your booking page</small>}
          {location.host}
          {linkFor(p.username)}
        </span>
        <Button variant="ghost" size="sm" onClick={() => copyLink(p.username)}>
          <Copy />
          Copy
        </Button>
      </div>
      <Button asChild size="sm" variant={compact ? "default" : "text"}>
        <a target="_blank" rel="noreferrer" href={linkFor(p.username)}>
          {compact ? "Open" : "Preview booking page"}
          <ArrowUpRight />
        </a>
      </Button>
      {!compact && (w.site?.published ?? w.ready) && (
        <div className="mt-4 border-t pt-4">
          <h3>Your website</h3>
          <div className="share-link">
            <span className="truncate">
              {location.host}
              {siteFor(p.username)}
            </span>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Copy website link"
              onClick={() => copyLink(p.username, true)}
            >
              <Copy /> Copy
            </Button>
          </div>
          <Button asChild size="sm" variant="text">
            <a target="_blank" rel="noreferrer" href={siteFor(p.username)}>
              Preview website <ArrowUpRight />
            </a>
          </Button>
        </div>
      )}
    </div>
  );
}
function Setup() {
  const { nav, mutate } = useApp(),
    w = useWorkspace();
  return (
    <>
      <header className="page-head">
        <div>
          <h1>Bookings</h1>
          <p>Get booked for 1:1 calls by fans and brands.</p>
        </div>
      </header>
      <section className="setup-hero">
        <div>
          <h4>Bookings · 1:1 calls</h4>
          <h1>
            Get paid for your time,
            <br />
            and let brands come to you
          </h1>
          <p>
            Fans book paid video or voice calls with you. Brands book calls to
            talk collabs. You set the hours and prices — and approve every
            request.
          </p>
          <Button variant="light" size="lg" onClick={() => nav("availability")}>
            Set up bookings <ArrowUpRight />
          </Button>
          <small>
            Takes about 3 minutes. Nothing goes live until you share your link.
          </small>
        </div>
        <div className="sample-wrap" aria-hidden>
          <div className="sample">
            <div className="flex items-center gap-3">
              <Avatar name="Priya" src="/person4.jpg" />
              <div>
                <strong>Priya Sharma</strong>
                <small>Video · 30 min · Thu, 4 PM</small>
              </div>
              <strong>₹1,500</strong>
            </div>
            <div className="flex gap-3 mt-4">
              <span>Decline</span>
              <span>Accept</span>
            </div>
          </div>
          <span className="bubble">
            <Sparkles size={14} /> Nike wants a collab call
          </span>
        </div>
      </section>
      <section className="panel mt-6">
        <div className="flex justify-between">
          <h4>Get started · 2 steps</h4>
          <small>{w.ai ? 1 : 0} of 2 done</small>
        </div>
        <div className="grid md:grid-cols-2 gap-6 mt-5">
          <div>
            <h3>1. Set your hours & prices</h3>
            <p className="muted my-3">
              Pick when people can book you and what each call costs.
            </p>
            <Button onClick={() => nav("availability")}>
              <CalendarDays />
              Set hours & prices
            </Button>
          </div>
          <div>
            <h3>
              2. Let AI take brand calls <small>Optional</small>
            </h3>
            <p className="muted my-3">
              Collect a budget and timeline before a collaboration.
            </p>
            <Button
              variant="outline"
              onClick={() =>
                mutate("ai")
                  .then(() => toast.success("Demo preference saved"))
                  .catch(report)
              }
            >
              {w.ai && <Check />}
              {w.ai ? "Enabled" : "Enable"} · Demo
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
function Stats() {
  const { calls, demo } = useWorkspace(),
    now = useApp((s) => s.now);
  const total = calls.filter((c) =>
    ["Completed", "Confirmed"].includes(state(c, now)),
  );
  return (
    <div className="stats">
      {[
        "Total live streams",
        "Total video calls",
        "Total audio calls",
        "Total bookings",
      ].map((title, i) => {
        const Icon = [Radio, Video, Mic, CalendarCheck][i];
        const group = total.filter(
          (c) =>
            i === 3 ||
            (i === 1 && c.type === "Video") ||
            (i === 2 && c.type === "Voice"),
        );
        const count = i === 0 && demo ? 12 : group.length;
        const recent =
          i === 0 && demo
            ? 2
            : group.filter(
                (c) => c.created >= now - 7 * 24 * hour && c.created <= now,
              ).length;
        return (
          <div className="stat" key={title}>
            <div className="stat-label">
              <span>
                <Icon />
              </span>
              {title}
            </div>
            <strong>{count.toLocaleString()}</strong>
            <div className="trends">
              <b>
                <TrendingUp size={14} />+{recent}
              </b>{" "}
              in the last 7 days
            </div>
          </div>
        );
      })}
    </div>
  );
}
type Act = (kind: string, c: Call) => void;
function When({ c }: { c: Call }) {
  const { zone } = useWorkspace().config;
  return (
    <>
      {stamp(c.start, zone)} <span className="sep">·</span>{" "}
      {time(c.start, zone)} – {time(end(c), zone)}
    </>
  );
}
function Kind({ c }: { c: Call }) {
  return (
    <span className="inline-flex gap-1.5 items-center">
      {c.type === "Video" ? <Video size={14} /> : <Phone size={13} />}
      {c.type} · {c.duration} min
    </span>
  );
}
function Request({ c, act }: { c: Call; act: Act }) {
  const w = useWorkspace(),
    now = useApp((s) => s.now);
  const full = conflict(c.start, c.duration, w.calls, w.config.buffer, now);
  const clash = w.calls.filter(
    (o) =>
      state(o, now) === "Pending" &&
      o.id !== c.id &&
      o.start < end(c) &&
      end(o) > c.start,
  ).length;
  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -12 }}
      className="request"
    >
      <div className="request-top">
        <Avatar name={c.name} src={c.photo} size={43} />
        <div className="grow min-w-0">
          <div className="person-name">
            <strong>{c.name}</strong>
            <Kind c={c} />
          </div>
          <p className="truncate">
            {c.handle.includes("@") ? "" : "@"}
            {c.handle} ·{" "}
            {c.brand
              ? c.contact
                ? "Brand call · " + c.contact
                : "Brand call"
              : c.repeat
                ? "Booked " + c.repeat + " calls before"
                : "First-time booking"}
          </p>
        </div>
        <div className="amount">
          <strong>{money(c.price)}</strong>
          <span className="pill amber">
            <Clock3 />
            Respond in {remaining(deadline(c) - now)}
          </span>
        </div>
      </div>
      <div className="when">
        <CalendarDays />
        <When c={c} />
      </div>
      {(full || clash > 0) && (
        <div className="warning-inline">
          <AlertCircle size={13} />
          {full
            ? "This time is already booked. Offer another time."
            : clash +
              " other request for this time. The first one you accept gets the slot."}
        </div>
      )}
      {c.message && (
        <p className="request-quote truncate" title={c.message}>
          “{c.message}”
        </p>
      )}
      <div className="request-foot">
        <Button variant="text" onClick={() => act("detail", c)}>
          View details
          <ChevronRight />
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => act("decline", c)}>
            Decline
          </Button>
          <Button disabled={full} onClick={() => act("accept", c)}>
            Accept
          </Button>
        </div>
      </div>
    </motion.article>
  );
}
function Upcoming({ c, act }: { c: Call; act: Act }) {
  const { zone } = useWorkspace().config,
    now = useApp((s) => s.now),
    left = c.start - now;
  const today = stamp(c.start, zone) === stamp(now, zone);
  return (
    <div className="up-row">
      <div className={"date-tile " + (today ? "today" : "")}>
        <small>{today ? "Today" : stamp(c.start, zone, "MMM")}</small>
        {stamp(c.start, zone, "d")}
      </div>
      <div className="grow min-w-0">
        <div className="person-name">
          <strong>{c.name}</strong>
          {left <= 10 * minute && (
            <span className={"pill " + (left <= 0 ? "red" : "green")}>
              {left <= 0 ? "● Live" : "In " + remaining(left)}
            </span>
          )}
        </div>
        <p>
          {time(c.start, zone)} · {c.type} · {c.duration} min · {money(c.price)}
        </p>
      </div>
      {left <= 10 * minute ? (
        <Button
          className="join-mini"
          variant={left <= 0 ? "danger" : "default"}
          size="sm"
          onClick={() => act("lobby", c)}
        >
          <Video />
          {left <= 0 ? "Join now" : "Join"}
        </Button>
      ) : (
        <Button size="sm" variant="outline" onClick={() => act("detail", c)}>
          Details
        </Button>
      )}
      <Pop
        trigger={
          <button className="more" aria-label={"More for " + c.name}>
            <Ellipsis size={18} />
          </button>
        }
      >
        <Item onClick={() => act("detail", c)}>View details</Item>
        {left > 0 && <Item onClick={() => act("cancel", c)}>Cancel call</Item>}
      </Pop>
    </div>
  );
}
function CallSummary() {
  const {
    calls,
    config: { zone },
  } = useWorkspace();
  const now = useApp((s) => s.now);
  const pending = calls.filter((c) => state(c, now) === "Pending");
  const brands = pending.filter((c) => c.brand).length;
  const today = local(now, zone);
  const nextWeek = +addDays(startOfWeek(today, { weekStartsOn: 1 }), 7);
  const upcoming = calls
    .filter((c) => state(c, now) === "Confirmed" && c.start < nextWeek)
    .sort((a, b) => a.start - b.start);
  const earnings = calls
    .filter(
      (c) =>
        state(c, now) === "Completed" &&
        stamp(c.start, zone, "yyyy-MM") === stamp(now, zone, "yyyy-MM"),
    )
    .reduce((n, c) => n + c.price, 0);
  return (
    <section className="call-summary" aria-label="Booking summary">
      <div>
        <small>Needs your response</small>
        <strong>{pending.length}</strong>
        <small>
          Fans {pending.length - brands} · Brands {brands}
        </small>
      </div>
      <div>
        <small>Upcoming this week</small>
        <strong>{upcoming.length}</strong>
        <small>
          {upcoming.length
            ? "Next " + stamp(upcoming[0].start, zone, "EEE h:mm a")
            : "No calls left"}
        </small>
      </div>
      <div>
        <small>Earned from calls · {stamp(now, zone, "MMM")}</small>
        <strong>{money(earnings)}</strong>
      </div>
    </section>
  );
}
function NextCall({ c, act }: { c: Call; act: Act }) {
  const { zone } = useWorkspace().config,
    now = useApp((s) => s.now);
  const left = c.start - now,
    live = left <= 0,
    open = left <= 10 * minute;
  return (
    <section className="next-card">
      <div className="flex justify-between items-center">
        <span className="next-tag">
          <i />
          {live ? "Live now" : "Next call"}
        </span>
        <span>
          {live
            ? "Started " + remaining(-left) + " ago"
            : "In " + remaining(left)}
        </span>
      </div>
      <div className="flex items-center gap-3 my-5">
        <Avatar name={c.name} src={c.photo} size={46} />
        <div>
          <h2>{c.name}</h2>
          <p>
            {stamp(c.start, zone) === stamp(now, zone)
              ? "Today"
              : stamp(c.start, zone)}{" "}
            · {time(c.start, zone)}
          </p>
        </div>
      </div>
      <div className="next-meta">
        <Kind c={c} />
        <span>{money(c.price)}</span>
      </div>
      <Button
        variant={live ? "danger" : "light"}
        className="w-full"
        disabled={!open}
        onClick={() => act("lobby", c)}
      >
        <Video />
        {live
          ? "Join now"
          : open
            ? "Join call"
            : "Opens " + stamp(c.start - 10 * minute, zone, "MMM d, h:mm a")}
      </Button>
      <small>
        {live
          ? c.name.split(" ")[0] + " is waiting for you."
          : open
            ? "Check your camera and mic in the lobby."
            : "You can join 10 minutes before the call."}
      </small>
    </section>
  );
}
function Decline({ c, close }: { c: Call; close: () => void }) {
  const { mutate, busy } = useApp();
  const [reason, setReason] = useState("I’m not available then"),
    [reply, setReply] = useState(""),
    [rebook, setRebook] = useState(true);
  const first = c.name.split(" ")[0];
  const external = balance(c, Date.now()).net;
  async function submit() {
    try {
      const updated = await mutate("decline", {
        id: c.id,
        reason,
        reply,
        rebook,
      });
      const declinedAt = updated.calls.find(
        (row) => row.id === c.id,
      )?.declinedAt;
      const toastId = "refund-" + c.id;
      if (!c.receipts?.length)
        setTimeout(() => {
          const active = useApp.getState().w;
          if (
            active?.profile?.username === updated.profile?.username &&
            declinedAt &&
            active?.calls.some(
              (row) =>
                row.id === c.id &&
                row.status === "Declined" &&
                row.declinedAt === declinedAt,
            )
          ) {
            toast.dismiss(toastId);
            toast.success(
              "Request declined · " +
                first +
                " refunded " +
                money(c.price) +
                " (demo)",
            );
          }
        }, 10000);
      close();
      toast.success(
        c.receipts?.length
          ? external
            ? "Request declined · Refund " +
              money(external) +
              " externally and log it in Wallet."
            : "Request declined"
          : "Request declined · " + money(c.price) + " demo refund pending",
        {
          id: toastId,
          duration: 10000,
          action: {
            label: "Undo",
            onClick: () => {
              mutate("undo", { id: c.id })
                .then(() => toast.success("Request restored"))
                .catch(report);
            },
          },
        },
      );
    } catch (e) {
      report(e);
    }
  }
  return (
    <Modal
      title={"Decline " + first + "’s request?"}
      close={close}
      className="wide"
    >
      <p className="muted">
        <When c={c} /> · {c.type} · {money(c.price)}
      </p>
      <h3 className="mt-5 mb-2">Reason</h3>
      <div className="flex gap-2 flex-wrap">
        {[
          "I’m not available then",
          "Not something I offer",
          "Fully booked this week",
          "Other",
        ].map((r) => (
          <button
            className="chip"
            aria-pressed={r === reason}
            key={r}
            onClick={() => setReason(r)}
          >
            {r}
          </button>
        ))}
      </div>
      <label className="field mt-5">
        Message to {first} (optional)
        <small>A short, personal note goes a long way.</small>
        <textarea
          rows={3}
          maxLength={180}
          placeholder={
            "Sorry " +
            first +
            ", I’m traveling that day. Would love to chat another time!"
          }
          value={reply}
          onChange={(e) => setReply(e.target.value)}
        />
        <small className="text-right">{reply.length} / 180</small>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={rebook}
          onChange={(e) => setRebook(e.target.checked)}
        />
        Send my booking link so {first} can pick another time
      </label>
      <p className="info mt-4">
        {c.receipts?.length ? (
          external ? (
            "Refund " +
            money(external) +
            " outside the app and record it in Wallet."
          ) : (
            "No external refund due."
          )
        ) : (
          <>
            Demo refund · {money(c.price)} will be returned automatically after
            10 seconds.
          </>
        )}{" "}
        {rebook ? "Your link is included in the reply." : ""}
      </p>
      <div className="actions">
        <Button variant="outline" onClick={close}>
          Cancel
        </Button>
        <Button variant="danger" busy={busy} onClick={submit}>
          Decline request
        </Button>
      </div>
    </Modal>
  );
}
function Details({ c, act, close }: { c: Call; act: Act; close: () => void }) {
  const { config, calls } = useWorkspace(),
    now = useApp((s) => s.now),
    s = state(c, now);
  const ledger = balance(c, now);
  const zone = config.zone;
  const opens = c.start - 10 * minute;
  const positive = s === "Confirmed" || s === "Completed";
  const CallIcon = c.type === "Video" ? Video : Phone;
  return (
    <Modal className="call-modal" title="Call details" hide close={close}>
      <div className="flex items-center gap-3.5 pr-7">
        <Avatar name={c.name} src={c.photo} size={54} />
        <div className="min-w-0">
          <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1">
            <h2>{c.name}</h2>
            <span
              className={`pill rounded-full ${positive ? "green" : s === "Pending" ? "amber" : "red"}`}
            >
              {positive && <Check strokeWidth={3} />}
              {s === "Pending"
                ? "Respond in " + remaining(deadline(c) - now)
                : s}
            </span>
          </div>
          <p className="muted text-[13px]">
            {c.handle.includes("@") ? "" : "@"}
            {c.handle}
          </p>
          <p className="call-history">
            {c.brand ? <BriefcaseBusiness /> : <Sparkles />}
            {c.brand
              ? c.contact
                ? "Brand call · " + c.contact
                : "Brand call"
              : c.repeat
                ? `Booked ${c.repeat} ${c.repeat === 1 ? "call" : "calls"} before`
                : "First-time booking"}
          </p>
        </div>
      </div>
      <div className="call-overview">
        <div className="call-schedule">
          <div className="call-date">
            <span>{stamp(c.start, zone, "MMM")}</span>
            {stamp(c.start, zone, "d")}
          </div>
          <div>
            <p>{stamp(c.start, zone, "EEEE, MMMM d, yyyy")}</p>
            <strong>
              {time(c.start, zone)} – {time(end(c), zone)}
            </strong>
            <p className="flex items-center gap-1.5 muted">
              <Globe size={13} />
              {zone}
            </p>
          </div>
        </div>
        <div className="call-facts">
          <div>
            <CallIcon />
            <div>
              <small>Call type</small>
              <strong>
                {c.type} call · {c.duration} min
              </strong>
            </div>
          </div>
          <div>
            <Wallet />
            <div>
              {c.receipts?.length ? (
                <>
                  <small>
                    {c.receipts[0].testPayment
                      ? "Razorpay (test)"
                      : c.receipts[0].method === "Razorpay"
                        ? "Razorpay"
                        : "Recorded"}{" "}
                    · {ledger.payment}
                  </small>
                  <strong>
                    {money(ledger.net)} of {money(c.price)}
                  </strong>
                </>
              ) : (
                <>
                  <small>Payment · Demo</small>
                  <strong>
                    {money(c.price)}{" "}
                    {["Expired", "Cancelled", "Declined", "Missed"].includes(s)
                      ? c.declinedAt && now - c.declinedAt < 10000
                        ? "refund pending"
                        : "refunded"
                      : "paid"}
                  </strong>
                </>
              )}
            </div>
          </div>
        </div>
        {s === "Pending" && (
          <p className="muted px-4 pb-4 text-xs">
            {c.receipts?.length
              ? "Handle external refunds manually in Wallet."
              : "Demo payment held until you accept. Refunded automatically if you decline."}
          </p>
        )}
      </div>
      {c.message && (
        <div className="call-message">
          <h3 className="flex gap-2 items-center">
            <MessageSquareText size={16} className="shrink-0" />
            Message from {c.name.split(" ")[0]}
          </h3>
          <blockquote>{c.message}</blockquote>
        </div>
      )}
      {c.reason && (
        <>
          <h3>Decline reason</h3>
          <p>{c.reason}</p>
          {(c.reply || c.rebook) && (
            <blockquote>
              {c.reply} {c.rebook && "Booking link included"}
            </blockquote>
          )}
        </>
      )}
      <div className="actions mt-auto">
        {s === "Pending" ? (
          <>
            <Button variant="outline" onClick={() => act("decline", c)}>
              Decline
            </Button>
            <Button
              disabled={conflict(
                c.start,
                c.duration,
                calls,
                config.buffer,
                now,
              )}
              onClick={() => act("accept", c)}
            >
              Accept
            </Button>
          </>
        ) : (
          s === "Confirmed" && (
            <>
              {now < opens && (
                <span className="lobby-hint">
                  <Clock3 size={14} />
                  Lobby opens{" "}
                  {stamp(opens, zone, "yyyyMMdd") !==
                    stamp(c.start, zone, "yyyyMMdd") &&
                    stamp(opens, zone, "MMM d ")}
                  at {time(opens, zone)}
                </span>
              )}
              {c.start > now && (
                <Button variant="outline" onClick={() => act("cancel", c)}>
                  Cancel call
                </Button>
              )}
              <Button disabled={now < opens} onClick={() => act("lobby", c)}>
                Open lobby
              </Button>
            </>
          )
        )}
      </div>
    </Modal>
  );
}
export function useBookingDialogs() {
  const w = useWorkspace(),
    { now, mutate, busy } = useApp();
  const [dialog, setDialog] = useState(""),
    [id, setId] = useState("");
  const close = () => setDialog("");
  const upcoming = w.calls
    .filter((c) => state(c, now) === "Confirmed")
    .sort((a, b) => a.start - b.start);
  const c = w.calls.find((c) => c.id === id);
  const cancel =
    dialog === "cancelAll"
      ? upcoming.filter((x) => x.start > now)
      : c
        ? [c]
        : [];
  const refund = cancel.reduce((s, x) => s + balance(x, now).net, 0);
  const act: Act = async (kind, c) => {
    if (kind === "accept") {
      try {
        await mutate("accept", { id: c.id });
        close();
        toast.success("Call with " + c.name + " confirmed");
      } catch (e) {
        report(e);
      }
      return;
    }
    setId(c.id);
    setDialog(kind);
  };
  return {
    act,
    setDialog,
    upcoming,
    dialogs: (
      <>
        {" "}
        {dialog === "schedule" && <Schedule close={close} />}
        {c && dialog === "detail" && <Details c={c} act={act} close={close} />}
        {c && dialog === "decline" && <Decline c={c} close={close} />}
        {c && dialog === "lobby" && <Lobby c={c} close={close} />}
        {["cancelAll", "cancel"].includes(dialog) && (
          <Modal
            className="cancel-dialog"
            title={
              dialog === "cancelAll"
                ? "Cancel all upcoming calls?"
                : "Cancel this call?"
            }
            close={close}
          >
            <div className="cancel-warning">
              <AlertCircle size={18} />
              <p>
                <strong>This cannot be undone.</strong>
                {cancel.length === 1
                  ? "This call"
                  : cancel.length + " calls"}{" "}
                will be removed from Upcoming.{" "}
                {refund
                  ? "Refund " +
                    money(refund) +
                    " externally and log it in Wallet."
                  : "Only demo payments are refunded automatically."}
              </p>
            </div>
            <ul className="cancel-list">
              {cancel.map((x) => {
                const today =
                  stamp(x.start, w.config.zone) === stamp(now, w.config.zone);
                return (
                  <li key={x.id} className="cancel-call">
                    <div className={"date-tile " + (today ? "today" : "")}>
                      <small>
                        {today ? "Today" : stamp(x.start, w.config.zone, "MMM")}
                      </small>
                      {stamp(x.start, w.config.zone, "d")}
                    </div>
                    <div className="min-w-0">
                      <strong>{x.name}</strong>
                      <p>
                        {time(x.start, w.config.zone)} –{" "}
                        {time(end(x), w.config.zone)} · {x.type} · {x.duration}{" "}
                        min · {money(x.price)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="actions">
              <Button
                variant="danger"
                busy={busy}
                onClick={() =>
                  mutate(dialog, { id, version: w.version })
                    .then(() => {
                      close();
                      toast.success(
                        refund
                          ? "Cancelled · External refund due in Wallet"
                          : "Cancelled · Demo refund complete",
                      );
                    })
                    .catch(report)
                }
              >
                Confirm cancellation
              </Button>
              <Button variant="outline" onClick={close}>
                Go back
              </Button>
            </div>
          </Modal>
        )}
      </>
    ),
  };
}

export function Bookings() {
  const w = useWorkspace(),
    { now, view, nav } = useApp();
  const { act, setDialog, upcoming, dialogs } = useBookingDialogs();
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All");
  const [group, setGroup] = useState("All");
  const pending = w.calls
    .filter(
      (c) =>
        state(c, now) === "Pending" &&
        (group === "All" || (group === "Brands" ? c.brand : !c.brand)),
    )
    .sort((a, b) => deadline(a) - deadline(b));
  const past = w.calls
    .filter(
      (c) =>
        !["Confirmed", "Pending"].includes(state(c, now)) &&
        c.name.toLowerCase().includes(query.toLowerCase()) &&
        (filter === "All" || filter === state(c, now)),
    )
    .sort((a, b) => b.start - a.start);
  if (!w.ready) return <Setup />;
  return (
    <>
      {view === "history" ? (
        <>
          <Button variant="text" onClick={() => nav("bookings")}>
            <ArrowLeft /> Bookings
          </Button>
          <header className="page-head mt-4">
            <h1>Past calls</h1>
            <div className="flex gap-2">
              <input
                aria-label="Search calls"
                placeholder="Search by name"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <Select
                label="Filter calls"
                value={filter}
                onChange={setFilter}
                options={[
                  "All",
                  "Completed",
                  "Missed",
                  "Cancelled",
                  "Declined",
                  "Expired",
                ].map((v) => ({ value: v, label: v }))}
              />
            </div>
          </header>
          <section className="panel">
            {past.map((x) => (
              <button
                className="line w-full text-left"
                key={x.id}
                onClick={() => act("detail", x)}
              >
                <Avatar name={x.name} src={x.photo} />
                <div className="grow">
                  <strong>{x.name}</strong>
                  <p>
                    {stamp(x.start, w.config.zone)} · {x.type} · {x.duration}{" "}
                    min
                  </p>
                </div>
                <div className="text-right">
                  <strong>{money(x.price)}</strong>
                  <p>{state(x, now)}</p>
                </div>
                <ChevronRight size={16} />
              </button>
            ))}
            {!past.length && (
              <Empty
                title="No calls found"
                note="Completed, declined and cancelled calls appear here."
              />
            )}
          </section>
        </>
      ) : (
        <>
          <header className="page-head">
            <div>
              <h1>Bookings</h1>
              <p>
                Manage 1:1 call requests from fans and brands, and your upcoming
                calls.
              </p>
            </div>
            <div className="booking-tools">
              <Button variant="outline" onClick={() => nav("availability")}>
                <SlidersHorizontal />
                Manage availability & pricing
              </Button>
              <Button onClick={() => setDialog("schedule")}>
                <Phone />
                Schedule a brand call
              </Button>
            </div>
          </header>
          <Stats />
          <div className="dashboard-grid">
            <div className="queues">
              <div className="section-head">
                <div className="tabs">
                  {["All", "Fans", "Brands"].map((g) => (
                    <button
                      key={g}
                      aria-pressed={group === g}
                      onClick={() => setGroup(g)}
                    >
                      {g}
                    </button>
                  ))}
                </div>
                <Button variant="text" onClick={() => nav("history")}>
                  Past calls <ChevronRight />
                </Button>
              </div>
              <div className="section-head response-head">
                <h4>
                  Needs your response <b>{pending.length}</b>
                </h4>
                <p className="expiry">
                  Requests expire after 48h or 2h before the call.
                </p>
              </div>
              <AnimatePresence initial={false}>
                {pending.map((x) => (
                  <Request key={x.id} act={act} c={x} />
                ))}
              </AnimatePresence>
              {!pending.length && (
                <Empty
                  title="You’re all caught up"
                  note="New requests will appear here when fans book a call."
                />
              )}
              <div className="section-head upcoming-label">
                <h4>
                  Upcoming <b>{upcoming.length}</b>
                </h4>
              </div>
              <div className="upcoming">
                {upcoming.map((x) => (
                  <Upcoming key={x.id} c={x} act={act} />
                ))}
                {!upcoming.length && (
                  <Empty
                    title="No upcoming calls"
                    note="Accepted requests will appear here."
                  />
                )}
              </div>
              {upcoming.some((x) => x.start > now) && (
                <Button
                  variant="danger"
                  size="sm"
                  className="cancel-all"
                  onClick={() => setDialog("cancelAll")}
                >
                  Cancel all upcoming calls
                </Button>
              )}
            </div>
            <div className="rail">
              {w.calls.some((c) => c.status === "Declined") && <CallSummary />}
              {upcoming[0] && <NextCall c={upcoming[0]} act={act} />}
              {w.ai && w.demo && (
                <button className="ai-card" onClick={() => nav("brands")}>
                  <Sparkles size={19} />
                  <span>
                    Your AI agent spoke with 2 brands{" "}
                    <small>Zomato and Lenskart · View all</small>
                  </span>
                  <ChevronRight size={16} />
                </button>
              )}
              <BookingLink />
            </div>
          </div>
        </>
      )}
      {dialogs}
    </>
  );
}
function Lobby({ c, close }: { c: Call; close: () => void }) {
  const { now, mutate } = useApp(),
    [joined, setJoined] = useState(false),
    [mic, setMic] = useState(false),
    [cam, setCam] = useState(false);
  return (
    <Modal
      title={joined ? "In call" : "Call lobby"}
      close={close}
      className="wide"
    >
      <div className="lobby">
        <Avatar name={c.name} src={c.photo} size={84} />
        <h2>{c.name}</h2>
        <Kind c={c} />
        <p>
          {c.start > now
            ? "Starts in " + remaining(c.start - now)
            : joined
              ? "In progress"
              : "Waiting for you"}
        </p>
        <div className="flex gap-2">
          <Button variant="light" onClick={() => setMic(!mic)}>
            <Mic />
            {mic ? "Mic on" : "Muted"}
          </Button>
          {c.type === "Video" && (
            <Button variant="light" onClick={() => setCam(!cam)}>
              <Video />
              {cam ? "Camera on" : "Camera off"}
            </Button>
          )}
        </div>
      </div>
      <p className="muted mt-3">
        Simulated session. No audio or video is captured.
      </p>
      <div className="actions">
        <Button variant="outline" onClick={close}>
          Leave
        </Button>
        {joined ? (
          <Button
            variant="danger"
            disabled={c.start > now}
            onClick={() =>
              mutate("finish", { id: c.id }).then(close).catch(report)
            }
          >
            End call
          </Button>
        ) : (
          <Button
            onClick={() =>
              mutate("join", { id: c.id })
                .then(() => setJoined(true))
                .catch(report)
            }
          >
            Join call
          </Button>
        )}
      </div>
    </Modal>
  );
}
export function Reminder() {
  const w = useWorkspace(),
    { now, view } = useApp();
  const [hidden, setHidden] = useState<Record<string, number>>({}),
    [lobby, setLobby] = useState<Call | null>(null);
  const c = w.calls
    .filter((c) => state(c, now) === "Confirmed" && !c.joined)
    .sort((a, b) => a.start - b.start)[0];
  const diff = c ? c.start - now : Infinity,
    phase = diff <= 0 ? "live" : diff <= 10 * minute ? "soon" : "advance";
  const key = c?.id + ":" + c?.start + phase;
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSeen(true), 4000);
    return () => clearTimeout(t);
  }, []);
  const hide = (time = Infinity) => {
    sessionStorage.setItem(key, String(time));
    setHidden({ ...hidden, [key]: time });
  };
  const show =
    seen &&
    c &&
    !lobby &&
    diff <= 30 * minute &&
    (hidden[key] ?? Number(sessionStorage.getItem(key))) < now;
  return (
    <>
      {lobby && <Lobby c={lobby} close={() => setLobby(null)} />}
      <AnimatePresence>
        {show && (
          <motion.div
            key={key}
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: 15 }}
            className={"reminder " + (view === "home" ? "" : "reminder-bottom")}
            role="status"
          >
            <button
              className="close"
              aria-label="Dismiss reminder"
              onClick={() => hide()}
            >
              <X size={15} />
            </button>
            <div className="flex gap-3 items-center">
              <Avatar name={c.name} src={c.photo} size={36} />
              <div>
                <h4 className={diff <= 0 ? "error" : ""}>
                  {diff <= 0 ? "● Live now" : "Starts in " + remaining(diff)}
                </h4>
                <strong>
                  {diff <= 0
                    ? c.name.split(" ")[0] +
                      " is waiting — your call has started"
                    : "Your call with " +
                      c.name.split(" ")[0] +
                      " is coming up"}
                </strong>
                <p className="muted">
                  {c.type} · {c.duration} min
                </p>
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => hide(diff <= 0 ? Infinity : now + 5 * minute)}
              >
                {diff <= 0 ? "Dismiss" : "Remind me in 5 min"}
              </Button>
              {phase === "advance" ? (
                <Button size="sm" onClick={() => hide()}>
                  Got it
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant={diff <= 0 ? "danger" : "default"}
                  onClick={() => {
                    hide();
                    setLobby(c);
                  }}
                >
                  <Video />
                  {diff <= 0 ? "Join now" : "Open lobby"}
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
function Schedule({ close }: { close: () => void }) {
  const { config, calls } = useWorkspace(),
    { mutate, busy } = useApp();
  const [index, setIndex] = useState(
    config.services.findIndex((s) => s.enabled),
  );
  const [emailError, setEmailError] = useState("");
  const [start, setStart] = useState<number | "">("");
  const { type, duration, price } = config.services[index],
    { zone } = config;
  const choices = useMemo(() => {
    const now = Date.now();
    return Array.from({ length: config.horizon + 1 }, (_, i) =>
      dateKey(addDays(local(now, zone), i)),
    ).flatMap((d) => slots(d, config, duration, calls, now));
  }, [config, calls, zone, duration]);
  useEffect(() => {
    setStart((current) =>
      typeof current === "number" && choices.includes(current)
        ? current
        : (choices[0] ?? ""),
    );
  }, [choices]);
  return (
    <Modal title="Schedule a brand call" close={close}>
      <p className="muted mb-5">
        Add an agreed time directly to Upcoming. All times are in {zone}. No
        invitation is sent.
      </p>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          const issue = emailIssue(fields.get("email"));
          setEmailError(issue);
          if (issue) return;
          try {
            await mutate("schedule", {
              name: fields.get("name"),
              contact: fields.get("contact"),
              handle: String(fields.get("email") ?? "").trim(),
              message: fields.get("message"),
              start: Number(fields.get("start")),
              type,
              duration,
              price,
              service: index,
            });
            close();
            toast.success("Brand call scheduled");
          } catch (err) {
            report(err);
          }
        }}
      >
        <label className="field">
          Brand name
          <input required minLength={2} maxLength={70} name="name" />
        </label>
        <label className="field">
          Contact name (optional)
          <input name="contact" maxLength={70} />
        </label>
        <label className="field">
          Contact email
          <input
            type="email"
            required
            name="email"
            autoComplete="email"
            aria-invalid={emailError ? true : undefined}
            onChange={() => setEmailError("")}
            onInvalid={(e) => {
              e.preventDefault();
              setEmailError(emailIssue(e.currentTarget.value));
            }}
          />
          <FieldError>{emailError}</FieldError>
        </label>
        <label className="field">
          Call type
          <Select
            label="Call type"
            value={index}
            onChange={setIndex}
            options={config.services.flatMap((s, i) =>
              s.enabled
                ? [
                    {
                      value: i,
                      label:
                        s.type +
                        " · " +
                        s.duration +
                        " min · " +
                        money(s.price),
                    },
                  ]
                : [],
            )}
          />
        </label>
        <label className="field">
          Available times
          <input type="hidden" name="start" value={start} />
          <Select
            label="Available times"
            value={start}
            onChange={setStart}
            disabled={!choices.length}
            options={
              choices.length
                ? choices.map((t) => ({
                    value: t,
                    label: stamp(t, zone, "EEE, MMM d · h:mm a"),
                  }))
                : [{ value: "" as const, label: "No times available" }]
            }
          />
        </label>
        <label className="field">
          Call notes (optional)
          <textarea rows={2} maxLength={300} name="message" />
        </label>
        <Button type="submit" disabled={!choices.length} busy={busy}>
          Schedule call
        </Button>
      </form>
    </Modal>
  );
}
