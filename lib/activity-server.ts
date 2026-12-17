import type { PoolClient } from "pg";
import { address } from "./analytics-server";
import { areas, pages, controls } from "./activity";
import { z } from "zod";
import { digest } from "./auth";
import { chapters } from "@/app/doc/chapters";
import { guideEvents } from "./guide-events";

const event = z.object({
  page: z.enum(pages),
  label: z.enum(controls).optional(),
  area: z.enum(areas).optional(),
});
const actions: Record<string, string> = {
  register: "Registered with email",
  login: "Signed in with email",
  google: "Signed in with Google",
  googleSignup: "Registered with Google",
  link: "Connected Google",
  logout: "Signed out",
  profile: "Saved profile",
  site: "Updated website",
  config: "Updated booking settings",
  schedule: "Scheduled a call",
  accept: "Accepted request",
  decline: "Declined request",
  undo: "Undid decision",
  join: "Joined call",
  finish: "Ended call",
  cancel: "Cancelled call",
  cancelAll: "Cancelled upcoming calls",
  receipt: "Recorded payment",
  voidReceipt: "Voided receipt",
  star: "Changed message star",
  addEntry: "Added conversation entry",
  sendMail: "Sent email",
  removeEnquiry: "Removed enquiry",
  ai: "Changed automation settings",
};
export async function recordActivity(
  db: PoolClient,
  req: Request,
  email: string,
  action: string,
  input?: unknown,
) {
  if (email === "demo") return;
  const details = action === "activity" ? event.parse(input) : null;
  const label = details ? (details.label ?? "Viewed page") : actions[action];
  if (!label) return;
  const device = deviceName(req);
  const now = Date.now();
  if (details && !(await allowed(db, "activity:" + email, now))) return;
  await db.query(
    "INSERT INTO account_activity(email,occurred,kind,label,page,area,device,ip) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
    [
      email,
      now,
      details ? (details.label ? "Click" : "Page") : "Action",
      label,
      details?.page,
      details?.area,
      device,
      address(req),
    ],
  );
}
function deviceName(req: Request) {
  const ua = req.headers.get("user-agent") || "";
  return (
    (/mobile|android|iphone|ipad/i.test(ua) ? "Mobile" : "Desktop") +
    " · " +
    (/edg\//i.test(ua)
      ? "Edge"
      : /firefox|fxios/i.test(ua)
        ? "Firefox"
        : /chrome|crios/i.test(ua)
          ? "Chrome"
          : /safari/i.test(ua)
            ? "Safari"
            : "Other")
  );
}
async function allowed(db: PoolClient, key: string, now: number) {
  const result = await db.query(
    "INSERT INTO throttle VALUES($1,1,$2) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN throttle.expires<=$3 THEN 1 ELSE throttle.count+1 END,expires=CASE WHEN throttle.expires<=$3 THEN $2 ELSE throttle.expires END RETURNING count",
    [key, now + 60000, now],
  );
  return result.rows[0].count <= 120;
}
const guideInput = z.strictObject({
  action: z.literal("guide"),
  visit: z.uuid(),
  chapter: z.string().refine((id) => chapters.some((c) => c.id === id)),
  event: z.enum(guideEvents),
});
export async function recordGuide(
  db: PoolClient,
  req: Request,
  email: string | undefined,
  input: unknown,
) {
  const { chapter, visit, event } = guideInput.parse(input);
  if (email === "demo") return;
  const now = Date.now(),
    key = digest("guide:" + visit),
    ip = address(req);
  if (!(await allowed(db, "guide:" + (email || (ip ? digest(ip) : key)), now)))
    return;
  const args = [
    now,
    event === "Viewed chapter" ? "Page" : "Click",
    event,
    chapters.find((c) => c.id === chapter)!.title,
    deviceName(req),
  ];
  if (email)
    await db.query(
      "INSERT INTO account_activity(email,occurred,kind,label,page,area,device,ip) VALUES($1,$2,$3,$4,'Creator guide',$5,$6,$7)",
      [email, ...args, ip],
    );
  else
    await db.query(
      "INSERT INTO guide_guest_activity(visit,occurred,kind,label,area,device) VALUES($1,$2,$3,$4,$5,$6)",
      [key, ...args],
    );
}
