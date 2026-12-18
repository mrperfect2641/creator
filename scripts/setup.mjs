import { writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const url =
  "postgresql://booking:" +
  randomBytes(32).toString("hex") +
  "@127.0.0.1:55432/booking";
const env = [
  "# Local defaults. Use HTTPS and live SMTP credentials for deployment.",
  "APP_URL=http://localhost:3000",
  "SITE_URL=",
  "ANALYTICS_IP_HEADER=",
  "RAZORPAY_KEY_ID=",
  "RAZORPAY_KEY_SECRET=",
  "RAZORPAY_WEBHOOK_SECRET=",
  "DATABASE_URL=" + url,
  "MASTER_ADMIN_USERNAME=admin",
  "MASTER_ADMIN_PASSWORD=" + randomBytes(32).toString("hex"),
  "RESET_SECRET=" + randomBytes(32).toString("hex"),
  'SMTP_HOST=""',
  'SMTP_PORT="465"',
  'SMTP_USERNAME=""',
  'SMTP_PASSWORD=""',
  'EMAIL_FROM=""',
  'GOOGLE_CLIENT_ID=""',
  'GOOGLE_CLIENT_SECRET=""',
];
writeFileSync(".env", env.join("\n") + "\n", { flag: "wx", mode: 0o600 });
console.log("Created .env with new local credentials.");
