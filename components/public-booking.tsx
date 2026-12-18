"use client";
import { useVisit, visitorId } from "@/lib/traffic";
import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { DayPicker, type DayProps } from "react-day-picker";
import { addDays, parseISO } from "date-fns";
import {
  Video,
  Phone,
  Globe2,
  ArrowLeft,
  Check,
  ArrowRight,
} from "lucide-react";
import { motion } from "motion/react";
import { api } from "@/lib/client";
import {
  openCheckout,
  verifyCheckout,
  type Order,
  type Proof,
} from "@/lib/checkout";
import { siteFor } from "@/lib/site";
import {
  at,
  dateKey,
  fontFamily,
  local,
  slots,
  time,
  money,
  stamp,
  emailIssue,
  type Config,
  type Workspace,
} from "@/lib/model";
import { Avatar, Button, Empty, FieldError } from "./ui";
const unavailableHint: {
  current:
    ((hint: { x: number; y: number; below: boolean } | null) => void) | null;
} = { current: null };
function unavailable(date: Date, cfg: Config) {
  const key = dateKey(date);
  if (cfg.blocked.some((b) => b.from <= key && key <= b.to)) return true;
  const index = (local(at(key, 720, cfg.zone), cfg.zone).getDay() + 6) % 7;
  return cfg.week[index].length === 0;
}
function CalendarDay({ day: _day, modifiers, ...props }: DayProps) {
  return (
    <td
      {...props}
      onMouseEnter={(event) => {
        if (!modifiers.blocked || modifiers.hidden) return;
        const box = event.currentTarget.getBoundingClientRect();
        unavailableHint.current?.({
          x: box.left + box.width / 2,
          y: box.top < 72 ? box.bottom : box.top,
          below: box.top < 72,
        });
      }}
      onMouseLeave={() => {
        if (modifiers.blocked) unavailableHint.current?.(null);
      }}
    />
  );
}
function PublicBar() {
  const [site, setSite] = useState("");
  useEffect(() => setSite(location.origin), []);
  return (
    <header className="public-bar">
      <a className="brand" href={site || "/"}>
        <img src="/icon.svg" alt="" width={30} height={30} />
        <span>Creators.app</span>
      </a>
      <a
        className="made-by"
        href="https://anuragyadav2641.netlify.app/"
        target="_blank"
        rel="noreferrer"
      >
        Developed by: Anurag Yadav
      </a>
    </header>
  );
}
const schema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(70),
  contact: z.string().trim().max(70).optional(),
  handle: z.string().superRefine((value, ctx) => {
    const issue = emailIssue(value);
    if (issue) ctx.addIssue(issue);
  }),
  message: z.string().max(300),
});
export default function PublicBooking({ username }: { username: string }) {
  const [brand, setBrand] = useState(false);
  const [proof, setProof] = useState<Proof>();
  const [refund, setRefund] = useState(false);
  const [w, setW] = useState<
      Workspace & {
        hasSite?: boolean;
        checkout: "test" | "live" | "disabled" | "demo";
      }
    >(),
    [error, setError] = useState(""),
    [index, setIndex] = useState(0),
    [day, setDay] = useState<Date>(),
    [start, setStart] = useState(0),
    [done, setDone] = useState(false),
    [dateHint, setDateHint] = useState<{
      x: number;
      y: number;
      below: boolean;
    } | null>(null);
  useVisit(w?.profile?.username, "form");
  unavailableHint.current = setDateHint;
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });
  useEffect(() => {
    api<NonNullable<typeof w>>("public", { username })
      .then((data) => {
        setW(data);
        const requested = new URLSearchParams(location.search).get("service");
        const match = data.config.services.findIndex(
          (s) => s.enabled && s.type.toLowerCase() === requested,
        );
        setIndex(
          match < 0 ? data.config.services.findIndex((s) => s.enabled) : match,
        );
      })
      .catch((e) => setError(e.message));
  }, [username]);
  const options = useMemo(() => {
    if (!w) return [];
    const cfg = w.config,
      now = Date.now(),
      today = parseISO(dateKey(local(now, cfg.zone)));
    return Array.from({ length: cfg.horizon + 1 }, (_, i) => {
      const date = addDays(today, i);
      return {
        date,
        times: slots(
          dateKey(date),
          cfg,
          cfg.services[index].duration,
          w.calls,
          now,
        ),
      };
    });
  }, [w, index]);
  if (!w)
    return (
      <div className="loading">
        <PublicBar />
        {error || <span className="loader" />}
      </div>
    );
  const p = w.profile!,
    cfg = w.config,
    zone = cfg.zone,
    service = cfg.services[index];
  const active =
    options.find((o) => day && dateKey(day) === dateKey(o.date)) ||
    options.find((o) => o.times.length);
  const accent = { backgroundColor: p.color, color: "white" };
  return (
    <div
      className="public-page"
      style={{
        fontFamily: fontFamily(p.font),
      }}
    >
      <PublicBar />
      <motion.main
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="public-box"
      >
        <section>
          {w.hasSite && (
            <a
              className="inline-flex items-center gap-1 text-xs mb-5 hover:underline"
              href={siteFor(p.username)}
            >
              <ArrowLeft size={14} />
              View creator website
            </a>
          )}
          <Avatar name={p.first} src={p.photo} size={74} />
          <h2 className="mt-4">
            {p.first} {p.last}
          </h2>
          <p className="muted">@{p.username}</p>
          <h1>Book a 1:1 call</h1>
          <p className="muted">
            Choose a time and send a request. {p.first} will confirm your
            session.
          </p>
          {cfg.services.map(
            (s, i) =>
              s.enabled && (
                <button
                  disabled={done || isSubmitting || !!proof}
                  key={s.type}
                  className="service-choice"
                  aria-pressed={i === index}
                  style={i === index ? { borderColor: p.color } : {}}
                  onClick={() => {
                    setIndex(i);
                    setStart(0);
                    setDay(undefined);
                    setError("");
                  }}
                >
                  {s.type === "Video" ? <Video /> : <Phone />}
                  <div className="grow">
                    <strong>{s.type} call</strong>
                    <p>{s.duration} minutes</p>
                  </div>
                  {money(s.price)}
                </button>
              ),
          )}
          <small className="flex gap-2 items-center mt-4">
            <Globe2 size={15} />
            {zone}
          </small>
        </section>
        <section>
          {refund ? (
            <div className="success" role="status">
              <h2>Payment received · Refund due</h2>
              <p>
                The time or service changed during checkout. Your call was not
                booked. The creator has been notified to arrange a refund of{" "}
                {money(service.price)}.
              </p>
              <p>Razorpay reference · {proof?.razorpay_payment_id}</p>
            </div>
          ) : done ? (
            <div className="success">
              <span style={accent}>
                <Check />
              </span>
              <h2>Request sent</h2>
              <p>
                {stamp(start, zone, "EEEE, MMM d · h:mm a")} · {zone}
              </p>
              <p>
                Your {service.type.toLowerCase()} call is waiting for approval.{" "}
                {proof ? (
                  <>
                    {money(service.price)} paid via Razorpay
                    {w.checkout === "test" ? " (test)" : ""}.<br />
                    Reference · {proof.razorpay_payment_id}
                  </>
                ) : (
                  "Demo payment only."
                )}
              </p>
              <div className="success-actions">
                <Button variant="outline" onClick={() => location.reload()}>
                  Request another time
                </Button>
                {w.hasSite && (
                  <Button variant="outline" asChild>
                    <a href={siteFor(p.username)}>View profile</a>
                  </Button>
                )}
              </div>
            </div>
          ) : start ? (
            <>
              <Button
                variant="text"
                disabled={isSubmitting || !!proof}
                onClick={() => {
                  setStart(0);
                  setError("");
                }}
              >
                <ArrowLeft />
                Choose another time
              </Button>
              <h2 className="my-4">
                {stamp(start, zone, "EEE, MMM d · h:mm a")}
              </h2>
              <form
                className="stack"
                onSubmit={handleSubmit(async (data) => {
                  try {
                    setError("");
                    let payment = proof;
                    if (!payment) {
                      const order = await api<Order>("request", {
                        visitor: visitorId(username),
                        username,
                        brand,
                        ...data,
                        start,
                        service: index,
                        price: service.price,
                        duration: service.duration,
                        type: service.type,
                      });
                      if (w.checkout !== "demo") {
                        if (
                          !order.orderId ||
                          !order.key ||
                          order.amount !== service.price * 100
                        )
                          throw Error(
                            "The checkout details changed. Refresh and select your service again.",
                          );
                        payment = await openCheckout(
                          order,
                          `${service.type} call · ${service.duration} min with @${username} · ${stamp(start, zone, "d MMM, h:mm a")} (${zone})`,
                          p.color,
                          data.name,
                          data.handle,
                        );
                        setProof(payment);
                      }
                    }
                    if (payment)
                      setRefund(
                        (await verifyCheckout(payment)) === "refund_due",
                      );
                    setDone(true);
                  } catch (e) {
                    setError((e as Error).message);
                  }
                })}
              >
                <fieldset
                  className="stack min-w-0"
                  disabled={isSubmitting || !!proof}
                >
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={brand}
                      onChange={(e) => setBrand(e.target.checked)}
                    />
                    I’m booking for a brand
                  </label>
                  <label className="field">
                    {brand ? "Brand name" : "Full name"}
                    <input
                      autoComplete={brand ? "organization" : "name"}
                      {...register("name")}
                    />
                    <FieldError>{errors.name?.message}</FieldError>
                  </label>
                  {brand && (
                    <label className="field">
                      Contact name (optional)
                      <input
                        autoComplete="name"
                        maxLength={70}
                        {...register("contact")}
                      />
                    </label>
                  )}
                  <label className="field">
                    Email
                    <input
                      type="email"
                      autoComplete="email"
                      {...register("handle")}
                    />
                    <FieldError>{errors.handle?.message}</FieldError>
                  </label>
                  <label className="field">
                    Message (optional)
                    <textarea
                      rows={3}
                      maxLength={300}
                      {...register("message")}
                    />
                  </label>
                </fieldset>
                <div className="info">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-base font-semibold text-neutral-900">
                    <span className="flex items-center gap-2">
                      {service.type === "Video" ? (
                        <Video size={17} />
                      ) : (
                        <Phone size={17} />
                      )}
                      {service.type} call · {service.duration} min
                    </span>
                    <span>{money(service.price)}</span>
                  </div>
                  {proof
                    ? "Check your payment status below. You won’t be charged again."
                    : w.checkout === "disabled"
                      ? "Online payments are unavailable. Please contact the creator."
                      : w.checkout === "demo"
                        ? "Demo payment only."
                        : w.checkout === "test"
                          ? "Request call opens Razorpay in test mode. No money will be charged."
                          : "Request call opens Razorpay. Pay the amount shown to send your request for approval."}{" "}
                  The creator can see your name, email and message.
                </div>
                <FieldError>{error}</FieldError>
                <Button
                  type="submit"
                  style={accent}
                  busy={isSubmitting}
                  disabled={w.checkout === "disabled" || isSubmitting}
                >
                  {proof ? "Check payment status" : "Request call"}
                  <ArrowRight />
                </Button>
              </form>
            </>
          ) : active ? (
            <>
              <h2>Choose a date</h2>
              <DayPicker
                mode="single"
                required
                startMonth={options[0].date}
                endMonth={options[options.length - 1].date}
                defaultMonth={active.date}
                disabled={[
                  { before: options[0].date },
                  ...options.filter((o) => !o.times.length).map((o) => o.date),
                  (date) => unavailable(date, cfg),
                ]}
                modifiers={{
                  blocked: (date) => unavailable(date, cfg),
                }}
                modifiersClassNames={{ blocked: "rdp-blocked" }}
                components={{ Day: CalendarDay }}
                selected={active.date}
                onSelect={setDay}
              />
              {dateHint &&
                createPortal(
                  <div
                    className={"date-toast" + (dateHint.below ? " below" : "")}
                    style={{ left: dateHint.x, top: dateHint.y }}
                    role="status"
                  >
                    {p.username} is not available on this date
                  </div>,
                  document.body,
                )}
              <h3>Available times</h3>
              <div className="time-grid">
                {active.times.map((t) => (
                  <Button key={t} variant="outline" onClick={() => setStart(t)}>
                    {time(t, zone)}
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <Empty
              title="No times available"
              note="Try a different call type or check back later."
            />
          )}
        </section>
      </motion.main>
    </div>
  );
}
