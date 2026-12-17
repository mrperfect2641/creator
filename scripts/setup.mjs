import { writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const url =
  "postgresql://booking:" +
  randomBytes(32).toString("hex") +
  "@127.0.0.1:55432/booking";
const env = [
  "# Local defaults. Use HTTPS and live SMTP credentials for deployment.",
  "APP_URL=http://localhost:3000",
  "DATABASE_URL=" + url,
  "DATABASE_SSL=false",
  "DATABASE_CA_FILE=",
  "DATABASE_POOL_SIZE=10",
  "PG_BIN=" +
    (process.platform === "win32"
      ? '"C:/Program Files/PostgreSQL/18/bin"'
      : ""),
  "RESET_SECRET=" + randomBytes(32).toString("hex"),
  "# Port 587 uses STARTTLS. Port 465 uses implicit TLS.",
  "SMTP_HOST=127.0.0.1",
  "SMTP_PORT=2526",
  "SMTP_SECURE=false",
  "SMTP_USER=",
  "SMTP_PASS=",
  'SMTP_FROM="Creators.app <noreply@example.test>"',
  "# Isolated browser tests only",
  "TEST_DATABASE_URL=" + url + "_test",
];
writeFileSync(".env", env.join("\n") + "\n", { flag: "wx", mode: 0o600 });
console.log("Created .env with new local credentials.");
