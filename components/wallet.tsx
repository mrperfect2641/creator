import { useMemo, useState } from "react";
import { subDays } from "date-fns";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Phone,
  Video,
  Search,
  Wallet,
  ReceiptText,
  Users,
  RotateCcw,
  Clock3,
  Check,
  Building2,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace, useApp, report } from "@/lib/client";
import { dateKey, local, money, stamp, type Call } from "@/lib/model";
import {
  balance,
  methods,
  paymentStates,
  totals,
  type WalletRow,
} from "@/lib/wallet";
import { Avatar, Modal, Button } from "./ui";
import "./wallet.css";

const display = (c: Call) => c.contact || c.name;
const email = (c: Call) => (c.handle.includes("@") ? c.handle : "@" + c.handle);
const quantity = (n: number, s: string) => n + " " + s + (n === 1 ? "" : "s");
function exportLedger(rows: WalletRow[], zone: string) {
  const data = [
    [
      "Booking ID",
      "Booked on",
      "Session (" + zone + ")",
      "Client",
      "Email or handle",
      "Company",
      "Service",
      "Minutes",
      "Call status",
      "Fee INR",
      "Payment status",
      "Received INR",
      "Refunded INR",
      "Net INR",
      "Payment history",
    ],
    ...rows.map(({ call: c, status, payment, paid, refunded, net }) => [
      c.id,
      stamp(c.created, zone, "yyyy-MM-dd"),
      stamp(c.start, zone, "yyyy-MM-dd HH:mm"),
      display(c),
      email(c),
      c.brand ? c.name : "",
      c.type,
      c.duration,
      status,
      c.price,
      payment,
      paid,
      refunded,
      net,
      c.receipts
        ?.map((e) =>
          [
            e.date,
            e.kind,
            e.amount,
            e.testPayment ? "Razorpay (test)" : e.method,
            e.payer,
            e.reference,
            e.voided ? "Void" : "",
          ].join(" "),
        )
        .join(" | ") ?? "",
    ]),
  ];
  const csv = data
    .map((line) =>
      line
        .map((value) => {
          let text = String(value);
          if (/^\s*[=+@-]/.test(text)) text = "'" + text;
          return '"' + text.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "wallet-" + dateKey(local(Date.now(), zone)) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function WalletPage() {
  const {
      calls,
      config: { zone },
    } = useWorkspace(),
    { now, nav } = useApp();
  const [days, setDays] = useState(0),
    [q, setQ] = useState(""),
    [service, setService] = useState(""),
    [filter, setFilter] = useState(""),
    [audience, setAudience] = useState(""),
    [page, setPage] = useState(0),
    [selected, setSelected] = useState(""),
    [sort, setSort] = useState("latest");
  const today = dateKey(local(now, zone));
  const since = days ? dateKey(subDays(local(now, zone), days - 1)) : "";
  const rows = useMemo(() => calls.map((c) => balance(c, now)), [calls, now]);
  const cohort = days
    ? rows.filter((r) => {
        const day = dateKey(local(r.call.start, zone));
        return day >= since && day <= today;
      })
    : rows;
  const summary = totals(cohort);
  const term = q.trim().toLowerCase();
  const list = cohort
    .filter(
      ({ call: c, status, payment, entries }) =>
        (!service || service === c.type) &&
        (!filter || filter === payment || filter === status) &&
        (!audience || audience === (c.brand ? "Brand" : "Fan")) &&
        (!term ||
          [
            c.id,
            c.name,
            c.contact,
            c.handle,
            ...entries.flatMap((e) => [e.payer, e.reference, e.method]),
          ].some((v) => v?.toLowerCase().includes(term))),
    )
    .sort((a, b) =>
      sort === "amount"
        ? b.net - a.net
        : sort === "session"
          ? b.call.start - a.call.start
          : b.call.created - a.call.created,
    );
  const pages = Math.max(1, Math.ceil(list.length / 8)),
    index = Math.min(page, pages - 1);
  const current = rows.find((r) => r.call.id === selected);
  const filtered = !!(term || service || filter || audience);
  function reset() {
    setQ("");
    setService("");
    setFilter("");
    setAudience("");
    setPage(0);
  }
  return (
    <div className="wal">
      <header className="page-head">
        <div>
          <h1>Wallet & Earnings</h1>
          <p>Track Razorpay payments, manual entries and refunds in INR.</p>
        </div>
        <div className="wal-actions">
          <select
            aria-label="Call date range"
            value={days}
            onChange={(e) => {
              setDays(+e.target.value);
              setPage(0);
            }}
          >
            <option value={0}>All time</option>
            {[7, 30, 90, 365].map((d) => (
              <option key={d} value={d}>
                Last {d} days
              </option>
            ))}
          </select>
          <Button
            disabled={!list.length}
            onClick={() => exportLedger(list, zone)}
          >
            <Download />
            Export CSV
          </Button>
        </div>
      </header>
      <div className="wal-top">
        <section className="wal-hero">
          <div className="wal-flex">
            <Wallet size={20} />
            Net received <span>Manual records</span>
          </div>
          <strong>{money(summary.net)}</strong>
          <p>
            {quantity(summary.transactions, "payment")} ·{" "}
            {quantity(summary.clients, "paying client")}
          </p>
          <div className="wal-money">
            <div>
              <small>
                <ArrowDownLeft />
                Payments
              </small>
              <b>{money(summary.paid)}</b>
            </div>
            <div>
              <small>
                <ArrowUpRight />
                Refunds
              </small>
              <b>{money(summary.refunded)}</b>
            </div>
          </div>
        </section>
        <section className="wal-box wal-mix">
          <h2>Completed call value</h2>
          <div className="wal-flex">
            <div
              className="wal-donut"
              style={{
                background: summary.value
                  ? "conic-gradient(#7145de " +
                    (summary.video / summary.value) * 100 +
                    "%,#18ad91 0)"
                  : "#eeeef4",
              }}
            >
              <div>
                <b>{summary.completed}</b>
                <small>Calls</small>
              </div>
            </div>
            <div className="wal-breakdown">
              <strong>{money(summary.value)}</strong>
              <div>
                <Video />
                Video<b>{money(summary.video)}</b>
              </div>
              <div>
                <Phone />
                Voice<b>{money(summary.voice)}</b>
              </div>
            </div>
          </div>
          <small>Based on booked prices, including unpaid sessions.</small>
        </section>
      </div>
      <section className="wal-box wal-stats">
        {(
          [
            ["Fully paid", summary.settled, Check],
            ["Uncollected", money(summary.due), Clock3],
            ["Refund due", money(summary.refundDue), RotateCcw],
            [
              "Clients",
              new Set(cohort.map((r) => r.call.handle.toLowerCase())).size,
              Users,
            ],
          ] as const
        ).map(([title, n, Icon]) => (
          <div key={title}>
            <span>
              <Icon />
              {title}
            </span>
            <b>{n}</b>
          </div>
        ))}
      </section>
      <section className="wal-box wal-ledger">
        <div className="wal-heading">
          <div>
            <h2>
              Payment history <span>{list.length}</span>
            </h2>
            <small>
              By call date · {zone} · Open a booking to record a payment or
              refund.
            </small>
          </div>
          <select
            value={sort}
            aria-label="Sort bookings"
            onChange={(e) => {
              setSort(e.target.value);
              setPage(0);
            }}
          >
            <option value="latest">Newest booking</option>
            <option value="session">Latest call</option>
            <option value="amount">Highest received</option>
          </select>
        </div>
        <div className="wal-filter">
          <label>
            <Search size={17} />
            <input
              type="search"
              aria-label="Search payments"
              placeholder="Search name, email, company or reference"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(0);
              }}
            />
          </label>
          <select
            aria-label="Payment or call status"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All statuses</option>
            <optgroup label="Payment">
              {paymentStates.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </optgroup>
            <optgroup label="Call">
              {[
                "Pending",
                "Confirmed",
                "Completed",
                "Cancelled",
                "Declined",
                "Expired",
                "Missed",
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </optgroup>
          </select>
          <select
            aria-label="Service"
            value={service}
            onChange={(e) => {
              setService(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All services</option>
            <option>Video</option>
            <option>Voice</option>
          </select>
          <select
            aria-label="Client type"
            value={audience}
            onChange={(e) => {
              setAudience(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All clients</option>
            <option>Brand</option>
            <option>Fan</option>
          </select>
        </div>
        {filtered && (
          <div className="wal-heading">
            <small>{money(totals(list).net)} net in matching bookings</small>
            <button onClick={reset}>Clear filters</button>
          </div>
        )}
        <div className="wal-grid wal-labels">
          <span>Client / Company</span>
          <span>Service</span>
          <span>Call date</span>
          <span>Payment</span>
          <span>Net / Fee</span>
          <span />
        </div>
        {list
          .slice(index * 8, index * 8 + 8)
          .map(({ call: c, payment, status, net, entries }) => (
            <button
              key={c.id}
              className="wal-grid wal-row"
              onClick={() => setSelected(c.id)}
            >
              <span className="wal-person">
                <Avatar name={display(c)} src={c.photo} size={36} />
                <span>
                  <b>{display(c)}</b>
                  <small>{email(c)}</small>
                  {[
                    ...new Set(
                      entries
                        .filter(
                          (e) => e.kind === "Payment" && e.payer !== display(c),
                        )
                        .map((e) => e.payer),
                    ),
                  ].map((name) => (
                    <small key={name}>Paid by {name}</small>
                  ))}
                  {c.brand && (
                    <small>
                      <Building2 size={12} /> {c.name}
                    </small>
                  )}
                </span>
              </span>
              <span className="wal-service">
                <b>
                  {c.type === "Video" ? <Video /> : <Phone />}
                  {c.type} call
                </b>
                <small>{c.duration} min</small>
              </span>
              <span className="wal-date">
                {stamp(c.start, zone, "d MMM yyyy")}
                <small>{stamp(c.start, zone, "h:mm a")}</small>
              </span>
              <span className="wal-state">
                <em data-state={payment}>{payment}</em>
                <small>{status}</small>
              </span>
              <span className="wal-amount">
                <b>{money(net)}</b>
                <small>of {money(c.price)}</small>
              </span>
              <ChevronRight size={15} />
            </button>
          ))}
        {!list.length ? (
          <div className="wal-empty">
            <ReceiptText />
            <h3>
              {filtered ? "No matching bookings" : "No bookings in this period"}
            </h3>
            <p>
              {filtered
                ? "Try another name or adjust your filters."
                : "Your booking details and recorded payments will appear here."}
            </p>
            <Button
              variant="outline"
              onClick={() =>
                filtered ? reset() : days ? setDays(0) : nav("bookings")
              }
            >
              {filtered
                ? "Clear search"
                : days
                  ? "Show all time"
                  : "Go to bookings"}
            </Button>
          </div>
        ) : (
          <div className="wal-footer">
            <small>
              {index * 8 + 1}–{Math.min(list.length, index * 8 + 8)} of{" "}
              {list.length}
            </small>
            <Button
              variant="outline"
              size="sm"
              aria-label="Previous bookings"
              disabled={!index}
              onClick={() => setPage(index - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="sm"
              aria-label="Next bookings"
              disabled={index + 1 >= pages}
              onClick={() => setPage(index + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        )}
      </section>
      <p className="wal-note">
        Razorpay payments appear automatically. For refunds, return funds
        through the original payment provider, then record the refund here. This
        wallet tracks payments and does not issue payouts.
      </p>
      {current && (
        <PaymentDetails
          key={current.call.id}
          row={current}
          zone={zone}
          close={() => setSelected("")}
        />
      )}
    </div>
  );
}

function PaymentDetails({
  row,
  zone,
  close,
}: {
  row: WalletRow;
  zone: string;
  close: () => void;
}) {
  const { call: c, net, payment, entries, status, cancelled } = row;
  const { busy, mutate, now } = useApp();
  const [mode, setMode] = useState<"Payment" | "Refund" | "Void">();
  const last = entries.at(-1);
  const [revision, setRevision] = useState("");
  function begin(next: typeof mode) {
    setRevision((c.receipts ?? []).map((e) => e.voided ?? e.id).join(","));
    setMode(next);
  }
  const max = mode === "Payment" ? c.price - net : net;
  const today = dateKey(local(now, zone));
  const title =
    mode === "Void"
      ? "Void last entry"
      : mode
        ? "Record " + mode.toLowerCase()
        : "Payment details";
  return (
    <Modal title={title} close={close} locked={busy} className="wal-modal">
      <div className="wal-person">
        <Avatar name={display(c)} src={c.photo} />
        <span>
          <b>{display(c)}</b>
          <small>{email(c)}</small>
          {c.brand && <small>Company · {c.name}</small>}
        </span>
      </div>
      <div className="wal-summary">
        <div>
          <small>Net received</small>
          <strong>{money(net)}</strong>
          <em data-state={payment}>{payment}</em>
        </div>
        <div>
          <small>Booking fee</small>
          <strong>{money(c.price)}</strong>
          <small>{status}</small>
        </div>
      </div>
      {mode ? (
        <form
          className="wal-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            try {
              if (mode === "Void")
                await mutate("voidReceipt", {
                  id: c.id,
                  revision,
                  entryId: last?.id,
                });
              else
                await mutate("receipt", {
                  id: c.id,
                  revision,
                  entry: {
                    ...values,
                    amount: Number(values.amount),
                    kind: mode,
                  },
                });
              setMode(undefined);
              toast.success(
                mode === "Void" ? "Entry voided" : mode + " recorded",
              );
            } catch (err) {
              report(err);
            }
          }}
        >
          {mode === "Void" ? (
            <p>
              Void the latest entry ({last?.kind} · {money(last?.amount ?? 0)})?
              Use this to correct a mistake. The original stays visible in the
              history.
            </p>
          ) : (
            <>
              <p>
                Only log money already{" "}
                {mode === "Payment" ? "received" : "returned"} outside the app.
                This does not initiate a transfer.
              </p>
              <div className="wal-pair">
                <label>
                  Amount (₹)
                  <input
                    name="amount"
                    type="number"
                    required
                    min={1}
                    max={max}
                    defaultValue={max}
                  />
                </label>
                <label>
                  Date
                  <input
                    name="date"
                    type="date"
                    required
                    defaultValue={today}
                    max={today}
                  />
                </label>
              </div>
              <label>
                {mode === "Payment" ? "Paid by" : "Refunded to"}
                <input
                  name="payer"
                  required
                  maxLength={80}
                  defaultValue={last?.payer || display(c)}
                />
              </label>
              <label>
                Method
                <select
                  name="method"
                  required
                  defaultValue={
                    last?.method === "Razorpay" ? "Other" : last?.method || ""
                  }
                >
                  <option value="" disabled>
                    Choose method
                  </option>
                  {methods.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label>
                Reference (optional)
                <input
                  name="reference"
                  maxLength={80}
                  placeholder="Receipt number or transaction ID"
                />
              </label>
            </>
          )}
          <div className="actions">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setMode(undefined)}
            >
              Back
            </Button>
            <Button type="submit" busy={busy}>
              {mode === "Void" ? "Confirm void" : "Save " + mode.toLowerCase()}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className="wal-info">
            <div>
              <small>Service</small>
              {c.type} call · {c.duration} minutes
            </div>
            <div>
              <small>Call time · {zone}</small>
              {stamp(c.start, zone, "d MMM yyyy, h:mm a")}
            </div>
            <div>
              <small>Booked on</small>
              {stamp(c.created, zone, "d MMM yyyy, h:mm a")}
            </div>
            <div>
              <small>Booking ID</small>
              {c.id}
            </div>
          </div>
          <h3>Payment records</h3>
          {!c.receipts?.length && <p>No external payments recorded.</p>}
          {c.receipts
            ?.slice()
            .reverse()
            .map((e) => (
              <div className="wal-entry" key={e.id}>
                <div>
                  <b>
                    {e.kind} · {e.method}
                    {e.testPayment ? " (test)" : ""}
                    {e.voided ? " · Voided" : ""}
                  </b>
                  <small>
                    {e.date} · {e.payer}
                  </small>
                  {e.reference && <small>Ref · {e.reference}</small>}
                </div>
                <b
                  style={{ textDecoration: e.voided ? "line-through" : "none" }}
                >
                  {e.kind === "Refund" ? "−" : "+"}
                  {money(e.amount)}
                </b>
              </div>
            ))}
          {last && last.method !== "Razorpay" && (
            <button className="wal-void" onClick={() => begin("Void")}>
              Void last entry
            </button>
          )}
          <div className="actions">
            {net > 0 && (
              <Button variant="outline" onClick={() => begin("Refund")}>
                Record refund
              </Button>
            )}
            {!cancelled && net < c.price && (
              <Button onClick={() => begin("Payment")}>Record payment</Button>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
