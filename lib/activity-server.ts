import type { PoolClient } from "pg";
import { address } from "./analytics-server";
import { areas, pages, controls } from "./activity";
import { z } from "zod";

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
  const ua = req.headers.get("user-agent") || "";
  const device =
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
            : "Other");
  const now = Date.now();
  if (details) {
    const result = await db.query(
      "INSERT INTO throttle VALUES($1,1,$2) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN throttle.expires<=$3 THEN 1 ELSE throttle.count+1 END,expires=CASE WHEN throttle.expires<=$3 THEN $2 ELSE throttle.expires END RETURNING count",
      ["activity:" + email, now + 60000, now],
    );
    if (result.rows[0].count > 120) return;
  }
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
