import { createHmac } from "node:crypto";
import nodemailer from "nodemailer";
import { setTimeout as sleep } from "node:timers/promises";
import {
  createPool,
  validate,
  testing,
  publicOrigin,
} from "../lib/database.mjs";
const verify = process.argv.includes("--verify");
if (verify) process.env.NODE_ENV = "production";
validate();
const host = testing ? "127.0.0.1" : process.env.SMTP_HOST;
const port = testing ? 2527 : Number(process.env.SMTP_PORT);
const local =
  host === "127.0.0.1" && process.env.NODE_ENV !== "production" && !verify;
const mailOrigin = publicOrigin(process.env, !local);
const from = testing
  ? "test@example.test"
  : process.env.EMAIL_FROM || process.env.SMTP_FROM;
const user = process.env.SMTP_USERNAME;
const pass = process.env.SMTP_PASSWORD;
if (
  !host ||
  !port ||
  !from ||
  (!local &&
    (!user || !pass || from.includes("example.test") || host === "127.0.0.1"))
)
  throw Error("Configure live SMTP credentials and a verified sender");
const transport = nodemailer.createTransport({
  host,
  port,
  secure: !local && port === 465,
  requireTLS: !local,
  ignoreTLS: local,
  auth: local ? undefined : { user, pass },
  connectionTimeout: 8000,
  greetingTimeout: 8000,
  socketTimeout: 15000,
  disableFileAccess: true,
  disableUrlAccess: true,
});
const pool = createPool();
async function deliver() {
  const {
    rows: [job],
  } = await pool.query(
    `UPDATE mail_queue SET due=now()+interval '2 minutes', attempts=attempts+1 WHERE id=(SELECT id FROM mail_queue WHERE due<=now() AND attempts<6 ORDER BY due LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`,
  );
  if (!job) return false;
  let text = job.body;
  if (job.reset_id) {
    const result = await pool.query(
      "SELECT 1 FROM resets WHERE id=$1 AND expires>$2",
      [job.reset_id, Date.now()],
    );
    if (!result.rowCount) {
      await pool.query("DELETE FROM mail_queue WHERE id=$1", [job.id]);
      return true;
    }
    const signature = createHmac("sha256", process.env.RESET_SECRET)
      .update(job.reset_id)
      .digest("hex");
    // Older queue entries may contain the URL of a development server.
    const link =
      mailOrigin + "/?view=welcome#reset=" + job.reset_id + "." + signature;
    text =
      "Choose a new password for your Creators.app account using this single-use link. It expires 15 minutes after your request.\n\n" +
      link +
      "\n\nIf you didn’t request a reset, you can ignore this email.";
  }
  try {
    await transport.sendMail({
      from,
      to: job.recipient,
      subject: job.subject,
      text,
      textEncoding: "base64",
      messageId: "<" + job.id + "@" + new URL(mailOrigin).hostname + ">",
    });
    await pool.query("DELETE FROM mail_queue WHERE id=$1", [job.id]);
  } catch {
    console.error("Mail delivery failed", job.id, "attempt", job.attempts);
    await pool.query(
      "UPDATE mail_queue SET due=now()+($2 * interval '1 second') WHERE id=$1",
      [job.id, 10 * 2 ** (job.attempts - 1)],
    );
  }
  return true;
}
let stop = false;
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    stop = true;
  });
try {
  await pool.query("SELECT id FROM mail_queue LIMIT 0");
  await transport.verify();
  console.log("Database and SMTP connected");
  if (!verify) {
    let nextSweep = 0;
    while (!stop) {
      if (Date.now() > nextSweep) {
        for (const table of [
          "sessions",
          "admin_sessions",
          "throttle",
          "resets",
        ])
          await pool.query("DELETE FROM " + table + " WHERE expires<=$1", [
            Date.now(),
          ]);
        await pool.query(
          "UPDATE creator_events SET ip=NULL WHERE ip IS NOT NULL AND occurred<$1",
          [Date.now() - 30 * 86400000],
        );
        await pool.query("DELETE FROM creator_events WHERE occurred<$1", [
          Date.now() - 180 * 86400000,
        ]);
        await pool.query(
          "UPDATE account_activity SET ip=NULL WHERE ip IS NOT NULL AND occurred<$1",
          [Date.now() - 30 * 86400000],
        );
        await pool.query("DELETE FROM account_activity WHERE occurred<$1", [
          Date.now() - 180 * 86400000,
        ]);
        await pool.query("DELETE FROM guide_guest_activity WHERE occurred<$1", [
          Date.now() - 180 * 86400000,
        ]);
        nextSweep = Date.now() + 60000;
      }
      if (!(await deliver())) await sleep(1000);
    }
  }
} catch {
  console.error(
    "Database or SMTP unavailable. Check configuration and service logs.",
  );
  process.exitCode = 1;
} finally {
  transport.close();
  await pool.end();
}
