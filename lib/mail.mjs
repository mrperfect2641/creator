import { createHmac } from "node:crypto";
import nodemailer from "nodemailer";
import { testing, publicOrigin } from "./database.mjs";
export function mailError(error) {
  return (
    [error?.code, error?.responseCode].filter(Boolean).join(" ") ||
    "Check mail configuration"
  );
}
export function createMailer() {
  const host = testing ? "127.0.0.1" : process.env.SMTP_HOST;
  const port = testing ? 2527 : Number(process.env.SMTP_PORT);
  const local = host === "127.0.0.1" && process.env.NODE_ENV !== "production";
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

  return { transport, from, mailOrigin };
}

// Both the web app and the retry worker claim jobs using the same lease.
/** @param {string | null} id */
export async function deliver(
  pool,
  { transport, from, mailOrigin },
  id = null,
) {
  const {
    rows: [job],
  } = await pool.query(
    `UPDATE mail_queue SET due=now()+interval '2 minutes', attempts=attempts+1 WHERE id=(SELECT id FROM mail_queue WHERE due<=now() AND attempts<6 AND ($1::uuid IS NULL OR id=$1) ORDER BY due LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`,
    [id],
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
  } catch (error) {
    console.error(
      "Mail delivery failed",
      job.id,
      "attempt",
      job.attempts,
      mailError(error),
    );
    await pool.query(
      "UPDATE mail_queue SET due=now()+($2 * interval '1 second') WHERE id=$1",
      [job.id, 10 * 2 ** (job.attempts - 1)],
    );
    return true;
  }
  await pool.query("DELETE FROM mail_queue WHERE id=$1", [job.id]);
  return true;
}
