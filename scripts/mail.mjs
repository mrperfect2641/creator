import { setTimeout as sleep } from "node:timers/promises";
import { createPool, validate } from "../lib/database.mjs";
import { createMailer, deliver, mailError } from "../lib/mail.mjs";
const verify = process.argv.includes("--verify");
if (verify) process.env.NODE_ENV = "production";
validate();
const mailer = createMailer();
const pool = createPool();
async function sweep() {
  for (const table of ["sessions", "admin_sessions", "throttle", "resets"])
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
  await pool.query(
    "DELETE FROM razorpay_orders WHERE payment IS NULL AND created < now() - interval '7 days'",
  );
}
let stop = false;
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    stop = true;
  });

try {
  if (verify) {
    const {
      rows: [stats],
    } = await pool.query(
      `SELECT count(*) FILTER (WHERE due<=now() AND attempts<6) AS due, count(*) FILTER (WHERE attempts=0 AND due<now()-interval '1 minute') AS stalled, count(*) FILTER (WHERE attempts>=6) AS exhausted FROM mail_queue`,
    );
    await mailer.transport.verify();
    console.log("Database and SMTP connected", stats);
    if (Number(stats.stalled) || Number(stats.exhausted))
      console.warn("Check mail:worker status and delivery logs.");
  } else {
    let nextSweep = 0;
    while (!stop) {
      if (Date.now() > nextSweep) {
        nextSweep = Date.now() + 60000;
        try {
          await sweep();
        } catch (error) {
          console.error("Cleanup failed", mailError(error));
        }
      }
      try {
        if (!(await deliver(pool, mailer))) await sleep(1000);
      } catch (error) {
        console.error("Mail queue unavailable", mailError(error));
        await sleep(5000);
      }
    }
  }
} catch (error) {
  console.error("Database or SMTP unavailable", mailError(error));
  process.exitCode = 1;
} finally {
  mailer.transport.close();
  await pool.end();
}
