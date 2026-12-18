import { TZDate } from "@date-fns/tz";
import { addDays, format } from "date-fns";
import { z } from "zod";
export const minute = 60000,
  hour = 60 * minute;
export function emailIssue(value: unknown) {
  if (typeof value !== "string" || !value.trim())
    return "Enter an email address.";
  const email = value.trim();
  const at = email.indexOf("@");
  if (at <= 0 || email.lastIndexOf("@") !== at || !email.slice(at + 1))
    return "Enter a complete email address, including @ and a domain such as .com or .in.";
  if (!email.slice(at + 1).includes("."))
    return "Add a domain ending such as .com or .in. For example, name@gmail.com.";
  if (email.length > 150 || !z.regexes.email.test(email))
    return "Enter a valid email address, like name@company.com or name@studio.in.";
  return "";
}
export const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const zones = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Australia/Sydney",
  "Europe/London",
  "Europe/Paris",
  "America/New_York",
  "America/Los_Angeles",
  "UTC",
];
const interval = z.tuple([
  z.number().int().min(0).max(1439),
  z.number().int().min(1).max(1440),
]);
export type Interval = z.infer<typeof interval>;
export const websiteFonts = [
  "Geist",
  "Figtree",
  "DM Sans",
  "Urbanist",
] as const;
export function fontFamily(name: string) {
  return name === "Georgia" || name === "Arial"
    ? name
    : name + " Variable, sans-serif";
}
export const profileSchema = z.object({
  first: z.string().trim().min(1).max(40),
  last: z.string().trim().min(1).max(40),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_][a-z0-9_.]{2,29}$/),
  photo: z
    .string()
    .max(550000)
    .regex(/^(\/person\d\.jpg|data:image\/jpeg;base64,[A-Za-z0-9+/=]+)$/),
  color: z.string().regex(/^#[a-f0-9]{6}$/i),
  font: z.enum([...websiteFonts, "Inter", "Georgia", "Manrope", "Arial"]),
});
export type Profile = z.infer<typeof profileSchema>;
export const configSchema = z.object({
  zone: z.enum(zones),
  week: z.array(z.array(interval).max(12)).length(7),
  blocked: z
    .array(
      z.object({
        from: z.iso.date(),
        to: z.iso.date(),
        note: z.string().max(100),
      }),
    )
    .max(100),
  buffer: z.number().int().min(0).max(120),
  notice: z.number().int().min(0).max(168),
  horizon: z.number().int().min(1).max(365),
  barter: z.boolean(),
  services: z
    .array(
      z.object({
        type: z.enum(["Video", "Voice"]),
        duration: z.number().int().min(5).max(180),
        price: z.number().int().min(1).max(1000000),
        enabled: z.boolean(),
      }),
    )
    .min(1)
    .max(10),
});
export type Config = z.infer<typeof configSchema>;
export type Call = {
  id: string;
  name: string;
  handle: string;
  photo?: string;
  brand?: boolean;
  contact?: string;
  receipts?: import("./wallet").Receipt[];
  repeat?: number;
  start: number;
  created: number;
  type: "Voice" | "Video";
  duration: number;
  price: number;
  message: string;
  starred?: boolean;
  read?: boolean;
  entries?: {
    kind: "note" | "reply";
    text: string;
    at: number;
    subject?: string;
  }[];
  status:
    | "Pending"
    | "Confirmed"
    | "Cancelled"
    | "Declined"
    | "Completed"
    | "Expired"
    | "Missed";
  reason?: string;
  reply?: string;
  rebook?: boolean;
  declinedAt?: number;
  joined?: boolean;
};
export type Workspace = {
  enquiries?: { id: string; email: string; message: string; created: number }[];
  site?: import("./site").Site;
  siteRevision?: string;
  profile: Profile | null;
  config: Config;
  calls: Call[];
  ready: boolean;
  ai: boolean;
  version: number;
  demo: boolean;
  google?: boolean;
};
export const defaultRules = { buffer: 15, notice: 24, horizon: 30 };
export function defaults(): Config {
  return {
    ...defaultRules,
    zone: zones[0],
    week: [
      [
        [600, 780],
        [900, 1080],
      ],
      [
        [600, 780],
        [840, 1080],
      ],
      [[600, 1080]],
      [
        [600, 780],
        [840, 1080],
      ],
      [[600, 960]],
      [[660, 840]],
      [],
    ],
    blocked: [],
    barter: false,
    services: [
      { type: "Video", duration: 30, price: 1500, enabled: true },
      { type: "Voice", duration: 15, price: 800, enabled: true },
    ],
  };
}
export const emptyProfile: Profile = {
  first: "",
  last: "",
  username: "",
  photo: "",
  color: "#6337e8",
  font: "Geist",
};
export const money = (n: number) => "₹" + n.toLocaleString("en-IN");
export const dateKey = (d: Date) => format(d, "yyyy-MM-dd");
export const local = (t: number, zone: string) => new TZDate(t, zone);
export const stamp = (t: number, zone: string, pattern = "EEE, MMM d") =>
  format(local(t, zone), pattern);
export const time = (t: number, zone: string) => stamp(t, zone, "h:mm a");
export const at = (day: string, m: number, zone: string) => {
  const [y, mo, d] = day.split("-").map(Number);
  return +new TZDate(y, mo - 1, d, Math.floor(m / 60), m % 60, 0, zone);
};
export const clock = (m: number) =>
  format(new Date(2026, 0, 1, 0, m), "h:mm a");
export const end = (c: Call) => c.start + c.duration * minute;
export const deadline = (c: Call) =>
  Math.min(c.created + 48 * hour, c.start - 2 * hour);
export function remaining(ms: number) {
  let m = Math.max(0, Math.ceil(ms / minute));
  return m >= 60
    ? Math.floor(m / 60) + "h" + (m % 60 ? " " + (m % 60) + "m" : "")
    : m + " min";
}
export function state(c: Call, now: number): Call["status"] {
  if (c.status === "Pending" && now >= deadline(c)) return "Expired";
  if (c.status === "Confirmed" && now >= end(c))
    return c.joined ? "Completed" : "Missed";
  return c.status;
}
export function pendingCount(calls: Call[], now: number) {
  return calls.filter((c) => state(c, now) === "Pending").length;
}
export function unreadCount(calls: Call[], now: number) {
  return calls.filter(
    (c) =>
      !!c.message?.trim() &&
      (c.read === false || (c.read == null && state(c, now) === "Pending")),
  ).length;
}
export function problem(slots: Interval[]) {
  const sorted = [...slots].sort((a, b) => a[0] - b[0]);
  if (sorted.some(([a, b]) => b <= a))
    return "End time must be after start time.";
  if (sorted.some(([a], i) => i > 0 && a < sorted[i - 1][1]))
    return "These hours overlap. Adjust one of the slots.";
  return "";
}
export function invalid(cfg: Config) {
  const bad = cfg.week.findIndex((s) => problem(s));
  if (bad >= 0) return days[bad] + ": " + problem(cfg.week[bad]);
  if (!cfg.services.some((s) => s.enabled))
    return "Enable at least one call type.";
  if (cfg.blocked.some((b) => b.to < b.from))
    return "Choose a valid date range.";
  if (
    cfg.services.some(
      (s) => !s.price || s.price > 1000000 || !Number.isInteger(s.price),
    )
  )
    return "Use a whole price from ₹1 to ₹10,00,000.";
  if (cfg.horizon * 24 <= cfg.notice)
    return "Choose a booking window longer than the notice period.";
  return "";
}
export function conflict(
  start: number,
  duration: number,
  calls: Call[],
  buffer: number,
  now: number,
) {
  return calls.some(
    (c) =>
      state(c, now) === "Confirmed" &&
      start < end(c) + buffer * minute &&
      start + (duration + buffer) * minute > c.start,
  );
}
// Work in local wall-clock minutes until each candidate can be mapped to a real instant.
export function slots(
  day: string,
  cfg: Config,
  duration: number,
  calls: Call[],
  now: number,
) {
  const zone = cfg.zone;
  if (
    day < dateKey(local(now, zone)) ||
    day > dateKey(addDays(local(now, zone), cfg.horizon)) ||
    cfg.blocked.some((b) => b.from <= day && day <= b.to)
  )
    return [];
  const ranges = cfg.week[(local(at(day, 720, zone), zone).getDay() + 6) % 7];
  const result = new Set<number>();
  for (const [a, b] of ranges) {
    for (let m = a; m + duration <= b; m += duration + cfg.buffer) {
      const t = at(day, m, zone);
      if (
        t <= now + 2 * hour ||
        t < now + cfg.notice * hour ||
        t + duration * minute > at(day, b, zone) ||
        conflict(t, duration, calls, cfg.buffer, now)
      )
        continue;
      result.add(t);
    }
  }
  return [...result].sort((a, b) => a - b);
}
export function newWorkspace(demo = false): Workspace {
  return {
    profile: demo
      ? {
          ...emptyProfile,
          first: "Aanya",
          last: "Kapoor",
          username: "aanya",
          photo: "/person1.jpg",
        }
      : null,
    config: defaults(),
    calls: [],
    ai: demo,
    ready: demo,
    version: 1,
    demo,
  };
}
export function samples(now: number, minutes = 8): Call[] {
  const t = Math.floor(now / minute) * minute;
  const future = (n: number, m: number) =>
    at(dateKey(addDays(local(t, zones[0]), n)), m, zones[0]);
  const make = (
    id: string,
    name: string,
    pic: number,
    start: number,
    status: Call["status"],
    message: string,
    voice = false,
  ): Call => ({
    id,
    name,
    handle: name.toLowerCase().replace(" ", "."),
    photo: "/person" + pic + ".jpg",
    start,
    created: Math.min(t, start) - 25 * hour,
    type: voice ? "Voice" : "Video",
    duration: voice ? 15 : 30,
    price: voice ? 800 : 1500,
    message,
    status,
  });
  return [
    {
      ...make(
        "priya",
        "Priya Sharma",
        4,
        future(5, 960),
        "Pending",
        "Excited to chat about my wellness routine — I’d love tips on building a morning habit!",
      ),
      handle: "priya.wellness",
    },
    {
      ...make(
        "rohan",
        "Rohan Mehta",
        2,
        future(6, 660),
        "Pending",
        "Quick fitness Q&A, following up on your last reel.",
        true,
      ),
      created: t - 8 * hour,
      repeat: 2,
      handle: "rohan.lifts",
    },
    make(
      "kabir",
      "Kabir Singh",
      3,
      t + minutes * minute,
      "Confirmed",
      "Let’s plan my training routine for this month.",
    ),
    make(
      "ananya",
      "Ananya Rao",
      5,
      future(2, 900),
      "Confirmed",
      "Looking for feedback on my weekly plan.",
      true,
    ),
    make(
      "meera",
      "Meera Iyer",
      7,
      future(4, 720),
      "Confirmed",
      "How can I stay consistent while traveling?",
    ),
    ...Array.from({ length: 24 }, (_, i) =>
      make(
        "past" + i,
        ["Maya Roy", "Aryan Shah", "Diya Kapoor"][i % 3],
        [8, 9, 0][i % 3],
        future(-i - 1, 660),
        "Completed",
        "Thanks for the session!",
        i % 3 === 1,
      ),
    ),
  ];
}
