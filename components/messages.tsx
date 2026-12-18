import { useRef, useState, useMemo } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  Search,
  Star,
  Send,
  MessageCircle,
  X,
  Clock3,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace, useApp, report, linkFor } from "@/lib/client";
import { siteFor } from "@/lib/site";
import {
  type Call,
  stamp,
  state,
  time,
  money,
  deadline,
  remaining,
} from "@/lib/model";
import { Avatar, Button, Empty, Modal } from "./ui";
import { useBookingDialogs } from "./bookings";
import "./messages.css";

function timeline(c: Call) {
  const items: {
    kind: "guest" | "reply" | "note" | "decline";
    text: string;
    at: number;
  }[] = [];
  if (c.message) items.push({ kind: "guest", text: c.message, at: c.created });
  if (c.reply)
    items.push({
      kind: "decline",
      text: c.reply,
      at: c.declinedAt ?? c.created,
    });
  return items.concat(c.entries ?? []).sort((a, b) => a.at - b.at);
}
const emailAddress = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function letters(
  c: Call,
  zone: string,
  sign: string,
  link: string,
  website?: string,
) {
  const first = c.name.split(" ")[0] || c.name;
  const when =
    stamp(c.start, zone, "EEE, MMM d") + " at " + time(c.start, zone);
  return [
    {
      id: "thanks",
      label: "Thank you",
      subject: "Thanks for your booking request",
      body:
        "Hi " +
        first +
        ",\n\nThanks for reaching out. I have your " +
        c.type.toLowerCase() +
        " call request for " +
        when +
        " and I’ll confirm it shortly.\n\n" +
        sign,
    },
    {
      id: "confirmed",
      label: "Call confirmed",
      subject: "Your call is confirmed",
      body:
        "Hi " +
        first +
        ",\n\nYour " +
        c.duration +
        "-minute " +
        c.type.toLowerCase() +
        " call is confirmed for " +
        when +
        " (" +
        zone +
        ").\n\nSee you then,\n" +
        sign,
    },
    {
      id: "reminder",
      label: "Reminder",
      subject: "Reminder for your upcoming call",
      body:
        "Hi " +
        first +
        ",\n\nThis is a reminder about our " +
        c.type.toLowerCase() +
        " call on " +
        when +
        " (" +
        zone +
        ").\n\n" +
        sign,
    },
    {
      id: "reschedule",
      label: "Reschedule",
      subject: "Can we find another time?",
      body:
        "Hi " +
        first +
        ",\n\nI can’t make " +
        when +
        ". Please pick another time here:\n" +
        link +
        "\n\n" +
        sign,
    },
    {
      id: "follow",
      label: "Follow up",
      subject: "Thanks for the call",
      body:
        "Hi " +
        first +
        ",\n\nThank you for taking the time to talk. You can book again here:\n" +
        link +
        "\n\n" +
        sign,
    },
    {
      id: "link",
      label: "Booking link",
      subject: "Book a time with me",
      body:
        "Hi " +
        first +
        ",\n\nYou can book a time with me here:\n" +
        link +
        "\n\n" +
        sign,
    },
    ...(website
      ? [
          {
            id: "website",
            label: "Website link",
            subject: "My creator website",
            body:
              "Hi " +
              first +
              ",\n\nYou can find my creator page here:\n" +
              website +
              "\n\n" +
              sign,
          },
        ]
      : []),
  ];
}
function Status({ status }: { status: Call["status"] }) {
  return (
    <span
      className={
        "pill " +
        (status === "Confirmed"
          ? "green"
          : status === "Pending"
            ? "amber"
            : status === "Completed"
              ? "msg-done"
              : "red")
      }
    >
      {status}
    </span>
  );
}
export function Messages() {
  const {
      calls,
      config: { zone },
      profile,
      site,
      ready,
    } = useWorkspace(),
    { now, nav, mutate, busy } = useApp();
  const { act, dialogs } = useBookingDialogs();
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All"),
    [selected, setSelected] = useState(
      () => new URLSearchParams(location.search).get("thread") ?? "",
    );
  const [drafts, setDrafts] = useState<Record<string, string>>({}),
    [subjects, setSubjects] = useState<Record<string, string>>({}),
    [chosen, setChosen] = useState<Record<string, string>>({}),
    [sentOpen, setSentOpen] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const sentByHandle = useMemo(() => {
    const map = new Map<
      string,
      { subject?: string; text: string; at: number }[]
    >();
    for (const call of calls) {
      const sent = map.get(call.handle) ?? [];
      for (const entry of call.entries ?? [])
        if (entry.kind === "reply") sent.push(entry);
      sent.sort((a, b) => b.at - a.at);
      map.set(call.handle, sent);
    }
    return map;
  }, [calls]);
  const threads = useMemo(
    () =>
      calls
        .map((c) => ({ c, items: timeline(c) }))
        .filter((t) => t.items.length)
        .sort((a, b) => b.items.at(-1)!.at - a.items.at(-1)!.at),
    [calls],
  );
  const needle = query.trim().toLowerCase();
  const list = threads.filter(
    ({ c, items }) =>
      (filter === "All" ||
        (filter === "Starred" ? c.starred : state(c, now) === "Pending")) &&
      (!needle ||
        [c.name, c.handle, ...items.map((x) => x.text)].some((t) =>
          t.toLowerCase().includes(needle),
        )),
  );
  const current = list.find((t) => t.c.id === selected) ?? list[0],
    c = current?.c;
  const active = !!c && c.id === selected;
  const status = c && state(c, now);
  const draft = (c && drafts[c.id]) ?? "";
  const subject = (c && subjects[c.id]) ?? "";
  const update = (text: string) =>
    c && setDrafts((prev) => ({ ...prev, [c.id]: text }));
  const sign = [profile?.first, profile?.last].filter(Boolean).join(" ");
  const templates =
    c &&
    letters(
      c,
      zone,
      sign || "Creators.app",
      location.origin + linkFor(profile?.username || ""),
      profile && (site?.published ?? ready)
        ? location.origin + siteFor(profile.username)
        : undefined,
    );
  const template = templates?.find((item) => item.id === chosen[c.id]);
  const canEmail = !!c && emailAddress.test(c.handle);
  const sent = (c && sentByHandle.get(c.handle)) || [];
  async function submit() {
    if (!c || !draft.trim() || busy) return;
    try {
      await mutate("sendMail", {
        id: c.id,
        text: draft,
        subject:
          subject.trim() ||
          template?.subject ||
          "Message from " + (sign || "Creators.app"),
      });
      toast.success(
        canEmail
          ? "Email queued for " + c.handle
          : "Saved here. This booking has no email address.",
      );
      update("");
      setSubjects((prev) => ({ ...prev, [c.id]: "" }));
      setChosen((prev) => ({ ...prev, [c.id]: "" }));
    } catch (e) {
      report(e);
    }
  }
  function applyTemplate(id: string) {
    const letter = templates?.find((item) => item.id === id);
    if (!c || !letter) return;
    update(letter.body);
    setSubjects((prev) => ({ ...prev, [c.id]: letter.subject }));
    setChosen((prev) => ({ ...prev, [c.id]: id }));
    editor.current?.focus();
  }
  const date = (t: number) =>
    stamp(t, zone, "yyyyMMdd") === stamp(now, zone, "yyyyMMdd")
      ? time(t, zone)
      : stamp(t, zone, "MMM d");
  const pending = threads.filter((t) => state(t.c, now) === "Pending").length;
  return (
    <>
      <header className="page-head msg-head">
        <div>
          <h1>Messages</h1>
          <p>
            {threads.length} booking{" "}
            {threads.length === 1 ? "conversation" : "conversations"} ·{" "}
            {pending} pending
          </p>
        </div>
        <Button onClick={() => nav("bookings")}>
          Bookings <ArrowUpRight />
        </Button>
      </header>
      {!threads.length ? (
        <Empty
          title="No messages yet"
          note="Messages from fans and brands will appear here when they book a call."
        />
      ) : (
        <section className="inbox" data-open={active}>
          <div className="msg-list">
            <div className="msg-tools">
              <div className="msg-search">
                <Search size={17} />
                <input
                  aria-label="Search messages"
                  placeholder="Search people or messages"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSelected("");
                  }}
                />
                {query && (
                  <button
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              <div className="msg-filters">
                {["All", "Pending", "Starred"].map((f) => (
                  <button
                    key={f}
                    aria-pressed={filter === f}
                    onClick={() => {
                      setSelected("");
                      setFilter(f);
                    }}
                  >
                    {f === "Starred" && <Star size={13} />}
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="msg-scroll">
              {list.map(({ c: item, items }) => {
                const last = items.at(-1)!;
                return (
                  <button
                    className="msg-row"
                    key={item.id}
                    aria-current={item === c}
                    onClick={() => {
                      setSelected(item.id);
                      setSentOpen(false);
                    }}
                  >
                    <Avatar name={item.name} src={item.photo} size={40} />
                    <div className="min-w-0 grow">
                      <div className="flex items-center gap-2">
                        <strong className="truncate">{item.name}</strong>
                        {item.starred && (
                          <Star className="msg-star" size={14} />
                        )}
                        <small className="ml-auto whitespace-nowrap">
                          {date(last.at)}
                        </small>
                      </div>
                      <p className="truncate">
                        {last.kind === "note"
                          ? "Note: "
                          : last.kind !== "guest"
                            ? "You: "
                            : ""}
                        {last.text}
                      </p>
                      <div className="flex gap-2 items-center">
                        <Status status={state(item, now)} />
                        <small>
                          {item.type} · {item.duration} min
                        </small>
                      </div>
                    </div>
                  </button>
                );
              })}
              {!list.length && (
                <Empty
                  title={
                    needle
                      ? "No matches"
                      : filter === "Starred"
                        ? "No starred conversations"
                        : "No pending requests"
                  }
                  note={
                    needle
                      ? "Try another name or phrase."
                      : filter === "Starred"
                        ? "Use the star beside a name to save it here."
                        : "You’re all caught up."
                  }
                >
                  <Button
                    variant="outline"
                    onClick={() => {
                      setQuery("");
                      setFilter("All");
                    }}
                  >
                    Show all
                  </Button>
                </Empty>
              )}
            </div>
          </div>
          {c ? (
            <div className="msg-thread">
              <div className="msg-person">
                <Button
                  className="msg-back"
                  variant="icon"
                  aria-label="Back to messages"
                  onClick={() => setSelected("")}
                >
                  <ArrowLeft />
                </Button>
                <Avatar name={c.name} src={c.photo} size={42} />
                <div className="min-w-0 grow">
                  <h2>{c.name}</h2>
                  <p>
                    {c.handle.includes("@") ? "" : "@"}
                    {c.handle}
                    {c.brand
                      ? " · Brand"
                      : c.repeat
                        ? " · Returning fan"
                        : " · First booking"}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSentOpen(true)}
                >
                  Emails sent
                </Button>
                <Button
                  variant="icon"
                  aria-pressed={!!c.starred}
                  aria-label={
                    c.starred ? "Unstar conversation" : "Star conversation"
                  }
                  title={c.starred ? "Unstar" : "Star"}
                  disabled={busy}
                  onClick={() =>
                    mutate("star", { id: c.id, starred: !c.starred }).catch(
                      report,
                    )
                  }
                >
                  <Star className={c.starred ? "msg-star" : ""} />
                </Button>
              </div>
              <button
                className="msg-booking"
                onClick={() => {
                  const open = () => act("detail", c);
                  if (c.read === true) return open();
                  mutate("read", { id: c.id }).then(open).catch(report);
                }}
              >
                <CalendarDays size={21} />
                <div className="grow">
                  <div className="flex flex-wrap gap-2 items-center">
                    <strong>
                      {stamp(c.start, zone, "EEE, MMM d, yyyy")} ·{" "}
                      {time(c.start, zone)}
                    </strong>
                    <Status status={status} />
                  </div>
                  <p>
                    {c.type} call · {c.duration} min · {money(c.price)} · {zone}
                  </p>
                  {status === "Pending" && (
                    <small className="flex items-center gap-1">
                      <Clock3 size={12} />
                      Respond in {remaining(deadline(c) - now)}
                    </small>
                  )}
                </div>
                <span>
                  {status === "Pending" ? "Review request" : "Call details"}
                  <ChevronRight size={15} />
                </span>
              </button>
              <form
                className="mail"
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
              >
                <div className="mail-to">
                  <span>To</span>
                  <strong>{c.handle}</strong>
                </div>
                {templates && (
                  <div className="mail-templates" aria-label="Email templates">
                    {templates.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={template?.id === item.id}
                        onClick={() => applyTemplate(item.id)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
                <label className="mail-subject">
                  <span>Subject</span>
                  <input
                    value={subject}
                    maxLength={120}
                    placeholder="Subject"
                    aria-label="Email subject"
                    disabled={busy}
                    onChange={(e) =>
                      setSubjects((prev) => ({
                        ...prev,
                        [c.id]: e.target.value,
                      }))
                    }
                  />
                </label>
                {c.message && <p className="mail-request">{c.message}</p>}
                <textarea
                  ref={editor}
                  maxLength={1000}
                  disabled={busy}
                  value={draft}
                  aria-label="Email message"
                  placeholder={
                    "Write an email to " + c.name.split(" ")[0] + "…"
                  }
                  onChange={(e) => update(e.target.value)}
                />
                <div className="mail-send">
                  <p>
                    {canEmail ? (
                      <>
                        Send an email to <strong>{c.handle}</strong>
                      </>
                    ) : (
                      "This booking has no email address"
                    )}
                    {draft.length >= 900 && " · " + draft.length + "/1000"}
                  </p>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={busy || !draft.trim() || draft.length > 1000}
                  >
                    <Send />
                    Send
                  </Button>
                </div>
              </form>
            </div>
          ) : (
            <div className="msg-placeholder">
              <MessageCircle />
              Select a conversation
            </div>
          )}
        </section>
      )}
      {sentOpen && c && (
        <Modal
          title={
            sent.length + (sent.length === 1 ? " email sent" : " emails sent")
          }
          close={() => setSentOpen(false)}
          className="sent-modal"
        >
          <p className="muted">
            To {c.name} · {c.handle}
          </p>
          {sent.length ? (
            <ul className="sent-mail">
              {sent.map((item, i) => (
                <li key={item.at + "-" + i}>
                  <div>
                    <strong>
                      {item.subject ||
                        item.text.split("\n").find((line) => line.trim()) ||
                        "Email"}
                    </strong>
                    <small>
                      {stamp(item.at, zone, "MMM d, yyyy · h:mm a")}
                    </small>
                  </div>
                  <p>{item.text}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">
              No emails sent to {c.name.split(" ")[0]} yet.
            </p>
          )}
        </Modal>
      )}
      {dialogs}
    </>
  );
}
