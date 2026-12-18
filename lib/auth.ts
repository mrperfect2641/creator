import { createHash, randomBytes, randomUUID } from "node:crypto";
import { after, NextResponse } from "next/server";
import { createMailer, deliver, mailError } from "./mail.mjs";
import type { PoolClient, Pool } from "pg";
import { createPool, origin, emailOrigin } from "./database.mjs";
const globals = globalThis as typeof globalThis & { bookingPool?: Pool };
export const getPool = () => (globals.bookingPool ??= createPool());
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export async function session(
  db: PoolClient,
  previous: string,
  email: string,
  response: NextResponse,
) {
  const sid = randomBytes(32).toString("hex");
  const seconds = 30 * 86400;
  await db.query("DELETE FROM sessions WHERE id=$1", [previous]);
  await db.query("INSERT INTO sessions VALUES($1,$2,$3)", [
    digest(sid),
    email,
    Date.now() + seconds * 1000,
  ]);
  response.cookies.set("creator_session", sid, {
    httpOnly: true,
    secure: origin().startsWith("https:"),
    sameSite: "lax",
    path: "/",
    maxAge: seconds,
  });
  return response;
}
export async function welcome(db: PoolClient, email: string) {
  const id = randomUUID();
  await db.query(
    "INSERT INTO mail_queue(id,recipient,subject,body) VALUES($1,$2,$3,$4)",
    [
      id,
      email,
      "Welcome to Creators.app",
      "Welcome to Creators.app!\n\nYour account is ready. Set up your profile, choose your call prices and publish your availability.\n\nOpen your workspace: " +
        emailOrigin() +
        "\n\nIf you didn’t create this account, please contact support.",
    ],
  );
  return id;
}

// Schedule only committed messages. Keep SMTP latency out of reset responses.
export async function dispatchMail(ids: string[]) {
  if (!ids.length) return;
  const send = async () => {
    try {
      const mailer = createMailer();
      try {
        for (const id of ids) await deliver(getPool(), mailer, id);
      } finally {
        mailer.transport.close();
      }
    } catch (error) {
      console.error("Mail pending worker delivery", mailError(error));
    }
  };
  try {
    after(send);
  } catch {
    // Outside a Next request lifecycle, finish delivery before returning.
    await send();
  }
}
