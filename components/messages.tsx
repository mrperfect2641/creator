import { useRef, useState, useEffect, useMemo } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  Search,
  Star,
  LockKeyhole,
  Send,
  Link2,
  MessageCircle,
  X,
  Clock3,
  Mail,
} from "lucide-react";
import { useWorkspace, useApp, report, linkFor } from "@/lib/client";
import {
  type Call,
  stamp,
  state,
  time,
  money,
  deadline,
  remaining,
} from "@/lib/model";
import { Avatar, Button, Empty } from "./ui";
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
    } = useWorkspace(),
    { now, nav, mutate, busy } = useApp();
  const { act, dialogs } = useBookingDialogs();
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All"),
    [selected, setSelected] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({}),
    [notes, setNotes] = useState<Record<string, boolean>>({});
  const editor = useRef<HTMLTextAreaElement>(null),
    log = useRef<HTMLDivElement>(null);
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
  const note = !!notes[c?.id],
    key = c?.id + (note ? ":note" : ":reply"),
    draft = drafts[key] ?? "";
  const update = (text: string) =>
    setDrafts((prev) => ({ ...prev, [key]: text }));
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [c?.id, current?.items.length, active]);
  async function submit() {
    if (!draft.trim() || busy) return;
    try {
      await mutate("addEntry", {
        id: c.id,
        kind: note ? "note" : "reply",
        text: draft,
      });
      update("");
    } catch (e) {
      report(e);
    }
  }
  function insert(text: string) {
    update((draft.trim() ? draft.trim() + " " : "") + text);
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
                    onClick={() => setSelected(item.id)}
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
              <button className="msg-booking" onClick={() => act("detail", c)}>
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
              <div
                ref={log}
                className="msg-log"
                role="log"
                aria-label="Booking conversation"
              >
                {current.items.map(({ text, kind, at }, i) => (
                  <div key={c.id + i + kind} className={"msg-entry " + kind}>
                    <small>
                      {kind === "guest" ? (
                        c.name
                      ) : kind === "note" ? (
                        <>
                          <LockKeyhole size={12} />
                          Private note
                        </>
                      ) : kind === "decline" ? (
                        "You · Decline reply"
                      ) : (
                        "You · Demo reply"
                      )}{" "}
                      · {stamp(at, zone, "MMM d, h:mm a")}
                    </small>
                    <p>{text}</p>
                  </div>
                ))}
              </div>
              <div
                className={"msg-compose" + (note ? " writing-note" : "")}
                onFocus={() => setSelected(c.id)}
              >
                <div className="msg-options">
                  <button
                    aria-pressed={!note}
                    onClick={() => setNotes({ ...notes, [c.id]: false })}
                  >
                    <MessageCircle size={14} />
                    Reply
                  </button>
                  <button
                    aria-pressed={note}
                    onClick={() => setNotes({ ...notes, [c.id]: true })}
                  >
                    <LockKeyhole size={13} />
                    Private note
                  </button>
                  {!note && (
                    <>
                      <button
                        onClick={() =>
                          insert(
                            "Hi " +
                              c.name.split(" ")[0] +
                              ", thanks for reaching out!",
                          )
                        }
                      >
                        Quick thanks
                      </button>
                      <button
                        onClick={() =>
                          insert(location.origin + linkFor(profile!.username))
                        }
                      >
                        <Link2 size={14} />
                        Booking link
                      </button>
                    </>
                  )}
                </div>
                <textarea
                  ref={editor}
                  rows={2}
                  maxLength={1000}
                  disabled={busy}
                  value={draft}
                  aria-label={note ? "Private note" : "Reply text"}
                  placeholder={
                    note
                      ? "Add a reminder for yourself…"
                      : "Reply to " + c.name.split(" ")[0] + "…"
                  }
                  onChange={(e) => update(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      submit();
                    }
                  }}
                />
                <div className="msg-send">
                  <small>
                    {note
                      ? "Visible only in this workspace"
                      : "Demo only · No external delivery"}
                    {draft.length >= 900 && " · " + draft.length + "/1000"}
                  </small>
                  {!note && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.handle) && (
                    <a
                      title="Open email draft"
                      aria-label="Open email draft"
                      href={
                        "mailto:" +
                        encodeURIComponent(c.handle).replace("%40", "@") +
                        "?body=" +
                        encodeURIComponent(draft)
                      }
                    >
                      <Mail size={18} />
                    </a>
                  )}
                  <Button
                    size="sm"
                    disabled={busy || !draft.trim() || draft.length > 1000}
                    onClick={submit}
                  >
                    {note ? (
                      "Save note"
                    ) : (
                      <>
                        <Send />
                        Send demo
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="msg-placeholder">
              <MessageCircle />
              Select a conversation
            </div>
          )}
        </section>
      )}
      {dialogs}
    </>
  );
}
