import { useState, useEffect, useRef } from "react";
import { DayPicker, type DateRange } from "react-day-picker";
import { parseISO } from "date-fns";
import * as Popover from "@radix-ui/react-popover";
import {
  ArrowLeft,
  Globe2,
  Plus,
  X,
  Check,
  ChevronDown,
  Info,
  AlertTriangle,
  Phone,
  Video,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { useApp, useWorkspace, report, type View } from "@/lib/client";
import {
  days,
  zones,
  clock,
  problem,
  invalid,
  dateKey,
  local,
  stamp,
  state,
  defaultRules,
  type Config,
  type Interval,
} from "@/lib/model";
import { Button, Modal, Pop, FieldError } from "./ui";
import { BookingLink } from "./bookings";

type Update = (patch: Partial<Config>) => void;
function TimeSelect({
  value,
  change,
  label,
  taken = [],
  finish = false,
}: {
  value: number;
  change: (n: number) => void;
  label: string;
  taken?: Interval[];
  finish?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const options = Array.from(
    { length: 48 },
    (_, i) => (i + (finish ? 1 : 0)) * 30,
  );
  const used = (m: number) =>
    m !== value &&
    taken.some(([a, b]) => (finish ? a < m && m <= b : a <= m && m < b));
  function revealSelected() {
    const node = list.current?.querySelector<HTMLElement>("[data-selected]");
    if (!node || !list.current) return;
    list.current.scrollTop =
      node.offsetTop - list.current.clientHeight / 2 + node.clientHeight / 2;
    node.focus({ preventScroll: true });
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className="time-trigger" aria-label={label}>
        {value === 1440 ? "Midnight" : clock(value)}
        <ChevronDown size={14} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="time-menu"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          role="listbox"
          aria-label={label}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            requestAnimationFrame(revealSelected);
          }}
        >
          <div className="time-options" ref={list}>
            {options.map((m) => {
              const busy = used(m);
              const selected = m === value;
              return (
                <button
                  key={m}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  data-selected={selected || undefined}
                  disabled={busy}
                  className={selected ? "is-selected" : busy ? "is-used" : ""}
                  onClick={() => {
                    change(m);
                    setOpen(false);
                  }}
                >
                  <span>{m === 1440 ? "Midnight" : clock(m)}</span>
                  {selected ? (
                    <Check size={16} />
                  ) : (
                    busy && <em>In use</em>
                  )}
                </button>
              );
            })}
          </div>
          <p>Times already in your hours are greyed out.</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
function Week({ cfg, update }: { cfg: Config; update: Update }) {
  const ai = useApp((s) => s.w?.ai);
  const [copy, setCopy] = useState(-1),
    [dest, setDest] = useState<number[]>([]),
    [edit, setEdit] = useState(""),
    [previous, setPrevious] = useState<Record<number, Interval[]>>({});
  function change(i: number, slots: Interval[]) {
    update({ week: cfg.week.map((s, j) => (j === i ? slots : s)) });
  }
  function add(i: number) {
    const slots = cfg.week[i];
    const last = Math.max(0, ...slots.map((s) => s[1]));
    let start = last + 60;
    if (start >= 1440)
      start =
        Array.from({ length: 48 }, (_, j) => j * 30).find((t) =>
          slots.every(([a, b]) => t + 30 <= a || t >= b),
        ) ?? -1;
    if (start < 0) return toast.error("No free time left on this day.");
    const end = Math.min(
      start + 120,
      1440,
      ...slots.filter(([a]) => a > start).map(([a]) => a),
    );
    setEdit(i + ":" + slots.length);
    change(i, [...slots, [start, end]]);
  }
  return (
    <section className="panel weekly">
      <h2>Weekly hours</h2>
      <p>
        Set when you’re free. Fans and brands book from these hours — you
        approve every request.{" "}
        {ai && "Brand calls follow your AI agent’s hours while it’s on."}
      </p>
      {cfg.week.map((slots, i) => (
        <div className="day" key={i}>
          <div className="day-row">
            <label className={"check " + (!slots.length ? "muted" : "")}>
              <input
                type="checkbox"
                checked={!!slots.length}
                onChange={() => {
                  if (slots.length) setPrevious({ ...previous, [i]: slots });
                  change(i, slots.length ? [] : previous[i] || [[600, 1080]]);
                }}
              />
              {days[i]}
            </label>
            <div className="ranges">
              {!slots.length && <span className="muted">Unavailable</span>}
              {slots.map(([a, b], j) => {
                const key = i + ":" + j;
                const set = (val: Interval) =>
                  change(
                    i,
                    slots.map((s, k) => (k === j ? val : s)),
                  );
                return edit === key ? (
                  <div className="edit-slot" key={j}>
                    <TimeSelect
                      label={days[i] + " start"}
                      value={a}
                      taken={slots.filter((_, k) => k !== j)}
                      change={(n) => set([n, b])}
                    />
                    –
                    <TimeSelect
                      label={days[i] + " end"}
                      value={b}
                      taken={slots.filter((_, k) => k !== j)}
                      finish
                      change={(n) => set([a, n])}
                    />
                    <Button
                      variant="icon"
                      aria-label="Keep slot"
                      onClick={() => setEdit("")}
                    >
                      <Check />
                    </Button>
                    <Button
                      variant="icon"
                      aria-label="Delete slot"
                      onClick={() => {
                        change(
                          i,
                          slots.filter((_, k) => k !== j),
                        );
                        setEdit("");
                      }}
                    >
                      <X />
                    </Button>
                  </div>
                ) : (
                  <button key={j} className="slot" onClick={() => setEdit(key)}>
                    {clock(a)} – {b === 1440 ? "Midnight" : clock(b)}
                  </button>
                );
              })}
              {!!slots.length && slots.length < 12 && (
                <button
                  className="add-slot"
                  aria-label={"Add hours for " + days[i]}
                  onClick={() => add(i)}
                >
                  <Plus size={15} />
                </button>
              )}
            </div>
            <Pop
              open={copy === i}
              onOpenChange={(o) => {
                setCopy(o ? i : -1);
                setDest([]);
              }}
              trigger={
                <button
                  className="copy-day"
                  disabled={!slots.length}
                  aria-label={"Copy " + days[i]}
                >
                  Copy
                </button>
              }
            >
              <div className="copy-box">
                <h3>Copy {days[i]}’s hours to</h3>
                <p>
                  {slots
                    .map(([a, b]) => clock(a) + " – " + clock(b))
                    .join(", ")}
                </p>
                {days.map((day, j) => {
                  const same =
                    JSON.stringify(slots) === JSON.stringify(cfg.week[j]);
                  return (
                    i !== j && (
                      <label key={j} className="check">
                        <input
                          type="checkbox"
                          disabled={same}
                          checked={dest.includes(j)}
                          onChange={(e) =>
                            setDest(
                              e.target.checked
                                ? [...dest, j]
                                : dest.filter((v) => v !== j),
                            )
                          }
                        />
                        {day}
                        <small className="ml-auto">
                          {same
                            ? "Same hours"
                            : !cfg.week[j].length
                              ? "Turns it on"
                              : ""}
                        </small>
                      </label>
                    )
                  );
                })}
                <p>Replaces the hours on the days you pick.</p>
                <div className="actions">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCopy(-1)}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    disabled={!dest.length}
                    onClick={() => {
                      update({
                        week: cfg.week.map((s, j) =>
                          dest.includes(j) ? slots : s,
                        ),
                      });
                      setCopy(-1);
                      toast.success("Hours copied. Save to apply changes.");
                    }}
                  >
                    Copy to{" "}
                    {dest.length === 1 ? days[dest[0]] : dest.length + " days"}
                  </Button>
                </div>
              </div>
            </Pop>
          </div>
          <FieldError>{problem(slots)}</FieldError>
        </div>
      ))}
      <div className="info flex gap-2 mt-5">
        <Info size={15} />
        <span>
          Changes to your hours only apply to new bookings — calls already
          booked won’t change. Every request needs your approval, and unanswered
          requests expire after 48h or 2h before the call.
        </span>
      </div>
    </section>
  );
}
function Block({
  cfg,
  close,
  update,
}: {
  cfg: Config;
  close: () => void;
  update: Update;
}) {
  const { now } = useApp(),
    w = useWorkspace();
  const [range, setRange] = useState<DateRange>(),
    [note, setNote] = useState("");
  const from = range?.from ? dateKey(range.from) : "",
    to = range?.to ? dateKey(range.to) : from;
  const calls = w.calls.filter((c) => {
    const d = dateKey(local(c.start, cfg.zone));
    return state(c, now) === "Confirmed" && d >= from && d <= to;
  });
  const overlap = cfg.blocked.some((b) => from <= b.to && to >= b.from);
  return (
    <Modal
      title="Add unavailable days"
      close={close}
      className="calendar-modal"
      scrollHint
    >
      <p className="muted">
        Pick the days you’re unavailable. No one can book you on these days.
      </p>
      <DayPicker
        mode="range"
        startMonth={parseISO(dateKey(local(now, cfg.zone)))}
        selected={range}
        onSelect={setRange}
        disabled={{ before: parseISO(dateKey(local(now, cfg.zone))) }}
      />
      {from && (
        <div className="info">
          {range?.from?.toLocaleDateString("en-GB", {
            month: "short",
            day: "numeric",
          })}
          {to !== from
            ? " – " +
              range?.to?.toLocaleDateString("en-GB", {
                month: "short",
                day: "numeric",
              })
            : ""}{" "}
          · {1 + (Date.parse(to) - Date.parse(from)) / 86400000} day(s)
          unavailable
        </div>
      )}
      <label className="field my-3">
        Note for yourself (optional)
        <input
          value={note}
          maxLength={100}
          placeholder="Traveling"
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      {calls.length > 0 && (
        <div className="notice">
          <strong>
            <AlertTriangle size={15} />
            {calls.length} booked call(s) fall on these days
          </strong>
          {calls.map((c) => (
            <p key={c.id}>
              {c.name} · {stamp(c.start, cfg.zone, "MMM d, h:mm a")}
            </p>
          ))}
          These calls stay booked. You can cancel them from Upcoming.
        </div>
      )}
      <FieldError>
        {overlap
          ? "These dates are already blocked. Choose a different range."
          : ""}
      </FieldError>
      <div className="actions">
        <Button variant="outline" onClick={close}>
          Cancel
        </Button>
        <Button
          disabled={!from || overlap}
          onClick={() => {
            update({ blocked: [...cfg.blocked, { from, to, note }] });
            close();
          }}
        >
          Add unavailable days
        </Button>
      </div>
    </Modal>
  );
}
function Rules({ cfg, update }: { cfg: Config; update: Update }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rail">
      <section className="panel">
        <h3>Unavailable days</h3>
        <p>
          No one can book you on these days. Your AI agent can still take brand
          calls if it’s on.
        </p>
        {cfg.blocked.map((b, i) => (
          <div key={b.from} className="block-row">
            <div>
              <strong>
                {stamp(
                  +parseISO(b.from),
                  Intl.DateTimeFormat().resolvedOptions().timeZone,
                  "MMM d, yyyy",
                )}
                {b.to !== b.from
                  ? " – " +
                    parseISO(b.to).toLocaleDateString("en-GB", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : ""}
              </strong>
              <small>{b.note || "Unavailable all day"}</small>
            </div>
            <Button
              variant="icon"
              aria-label="Remove unavailable dates"
              onClick={() =>
                update({ blocked: cfg.blocked.filter((_, j) => i !== j) })
              }
            >
              <X />
            </Button>
          </div>
        ))}
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setOpen(true)}
        >
          <Plus />
          Add unavailable days
        </Button>
      </section>
      {open && <Block cfg={cfg} update={update} close={() => setOpen(false)} />}
      <section className="panel rules">
        <h3>Booking rules</h3>
        <p>Recommended settings — most creators keep these.</p>
        {(
          [
            [
              "buffer",
              "Break between calls",
              [0, 5, 10, 15, 30, 45, 60],
              "min",
            ],
            [
              "notice",
              "Notice before a booking",
              [2, 4, 6, 12, 24, 48, 72],
              "hours",
            ],
            ["horizon", "Book up to", [7, 14, 30, 60, 90], "days ahead"],
          ] as const
        ).map(([key, label, options, unit]) => (
          <label key={key}>
            {label}
            <select
              value={cfg[key]}
              onChange={(e) => update({ [key]: +e.target.value })}
            >
              {options.map((n) => (
                <option value={n} key={n}>
                  {n} {unit}
                </option>
              ))}
            </select>
          </label>
        ))}
        <Button variant="text" onClick={() => update(defaultRules)}>
          Reset to recommended
        </Button>
      </section>
      <section className="panel">
        <h3>Barter collaborations</h3>
        <p>Let brands offer a product exchange instead of a paid call.</p>
        <label className="check">
          <input
            type="checkbox"
            checked={cfg.barter}
            onChange={() => update({ barter: !cfg.barter })}
          />
          Accept barter requests
        </label>
        <small>
          For creators with under 10,000 Instagram followers. You approve each
          offer.
        </small>
      </section>
    </div>
  );
}
function Pricing({ cfg, update }: { cfg: Config; update: Update }) {
  return (
    <section className="panel">
      <h2>Call pricing</h2>
      <p>
        Choose the calls you offer. New prices apply to future requests only.
      </p>
      {cfg.services.map((service, i) => {
        const edit = (patch: Partial<typeof service>) =>
          update({
            services: cfg.services.map((s, j) =>
              i === j ? { ...service, ...patch } : s,
            ),
          });
        return (
          <div key={i} className="service">
            <label className="check">
              <input
                type="checkbox"
                checked={service.enabled}
                onChange={() => edit({ enabled: !service.enabled })}
              />
              {service.type === "Video" ? (
                <Video size={18} />
              ) : (
                <Phone size={17} />
              )}
              {service.type} call
            </label>
            <label className="field">
              Duration
              <select
                value={service.duration}
                onChange={(e) => edit({ duration: +e.target.value })}
              >
                {[15, 30, 45, 60, 90].map((n) => (
                  <option value={n} key={n}>
                    {n} min
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Price (₹)
              <input
                type="number"
                min="1"
                value={service.price || ""}
                onChange={(e) => edit({ price: +e.target.value })}
              />
            </label>
          </div>
        );
      })}
    </section>
  );
}
export function Settings() {
  const w = useWorkspace(),
    { view, nav, go, mutate } = useApp();
  const [original, setOriginal] = useState(w.config),
    [cfg, setCfg] = useState(w.config),
    [saving, setSaving] = useState(false),
    [leave, setLeave] = useState<View | null>(null);
  const dirty = JSON.stringify(original) !== JSON.stringify(cfg),
    pricing = view === "pricing";
  const title = pricing ? "pricing" : "availability",
    switching = leave === "pricing" || leave === "availability";
  const update: Update = (patch) => setCfg((c) => ({ ...c, ...patch }));
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    useApp.setState({ guard: setLeave });
    window.addEventListener("beforeunload", warn);
    return () => {
      useApp.setState({ guard: null });
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty]);
  const issue = invalid(cfg);
  async function save(dest?: View) {
    if (issue) {
      toast.error(issue);
      setLeave(null);
      return;
    }
    setSaving(true);
    try {
      const [data] = await Promise.all([
        mutate("config", { config: cfg, original }),
        new Promise((r) => setTimeout(r, 420)),
      ]);
      setOriginal(data.config);
      setCfg(data.config);
      setLeave(null);
      toast.success(
        (pricing ? "Pricing" : "Availability") +
          " saved · Your booked calls stay as they are.",
      );
      if (dest) go(dest);
      else if (!w.ready) go(pricing ? "bookings" : "pricing");
    } catch (e) {
      report(e);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="settings">
      <Button variant="text" onClick={() => nav("bookings")}>
        <ArrowLeft />
        Bookings
      </Button>
      <header className="page-head">
        <div>
          <h1>Availability & pricing</h1>
          <p>Set when people can book you and what your calls cost.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="zone">
            <Globe2 size={15} />
            <select
              aria-label="Timezone"
              value={cfg.zone}
              onChange={(e) => update({ zone: e.target.value })}
            >
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z.replace("_", " ")}
                  {z === "Asia/Kolkata" ? " (IST)" : ""}
                </option>
              ))}
            </select>
          </label>
          <Button
            disabled={saving || !!issue || (!dirty && w.ready)}
            onClick={() => save()}
          >
            {saving ? "Saving…" : "Save " + title}
          </Button>
        </div>
      </header>
      <div className="tabs">
        {(["availability", "pricing"] as const).map((v) => (
          <button key={v} aria-pressed={v === view} onClick={() => nav(v)}>
            {v === "pricing" ? "Pricing" : "Availability"}
          </button>
        ))}
      </div>
      <FieldError>{issue}</FieldError>
      <fieldset disabled={saving} className="settings-grid">
        {pricing ? (
          <Pricing cfg={cfg} update={update} />
        ) : (
          <Week cfg={cfg} update={update} />
        )}
        <Rules cfg={cfg} update={update} />
      </fieldset>
      {pricing && (
        <div className="actions">
          <Button onClick={() => (dirty ? save("bookings") : nav("bookings"))}>
            {dirty ? "Save and finish" : "Go to bookings"} <ArrowRight />
          </Button>
        </div>
      )}
      {w.ready && <BookingLink compact />}
      {leave && (
        <Modal
          title={"Save changes to " + title + "?"}
          close={() => setLeave(null)}
        >
          <p className="muted">
            You changed your {pricing ? "rates" : "weekly hours"}.{" "}
            {switching
              ? "Save before switching to " +
                leave +
                " or your changes will be lost."
              : "If you leave now, those changes won’t be saved."}
          </p>
          <div className="actions">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setCfg(original);
                setLeave(null);
                go(leave);
              }}
            >
              Discard
            </Button>
            <Button
              busy={saving}
              className="flex-1"
              onClick={() => save(leave)}
            >
              {switching ? "Save " + title : "Save and leave"}
            </Button>
          </div>
          <Button
            variant="ghost"
            className="w-full mt-2"
            onClick={() => setLeave(null)}
          >
            {switching ? "Stay on " + title : "Keep editing"}
          </Button>
        </Modal>
      )}
    </div>
  );
}
