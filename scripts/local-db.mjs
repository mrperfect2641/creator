import { existsSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import pg from "pg";
const root = resolve(".data"),
  dir = join(root, "postgres"),
  admin = join(root, "pg-admin");
const bin = process.env.PG_BIN || "";
const run = (name, args) =>
  execFileSync(bin ? join(bin, name) : name, args, {
    stdio: "inherit",
    windowsHide: true,
  });
if (process.argv[2] === "stop") {
  run("pg_ctl", ["-D", dir, "stop", "-m", "fast"]);
  process.exit();
}
const url = new URL(process.env.DATABASE_URL);
if (
  url.hostname !== "127.0.0.1" ||
  url.username !== "booking" ||
  url.pathname !== "/booking" ||
  !/^\w{40,}$/.test(url.password) ||
  url.port !== "55432"
)
  throw Error("Use local-db only with the generated local settings.");
mkdirSync(root, { recursive: true });
if (!existsSync(join(dir, "PG_VERSION"))) {
  if (!existsSync(admin))
    writeFileSync(admin, randomBytes(32).toString("hex"), { mode: 0o600 });
  run("initdb", [
    "-D",
    dir,
    "-U",
    "booking_admin",
    "-A",
    "scram-sha-256",
    "--pwfile",
    admin,
    "-E",
    "UTF8",
    "--locale=C",
  ]);
}
if (!existsSync(join(dir, "postmaster.pid")))
  run("pg_ctl", [
    "-D",
    dir,
    "-l",
    join(root, "postgres.log"),
    "-o",
    "-p 55432 -h 127.0.0.1",
    "-w",
    "start",
  ]);
const client = new pg.Client({
  host: url.hostname,
  port: 55432,
  user: "booking_admin",
  database: "postgres",
  password: readFileSync(admin, "utf8").trim(),
});
await client.connect();
try {
  if (
    !(await client.query("SELECT 1 FROM pg_roles WHERE rolname='booking'"))
      .rowCount
  )
    await client.query(
      "CREATE ROLE booking LOGIN PASSWORD '" + url.password + "'",
    );
  for (const name of ["booking", "booking_test"]) {
    if (
      !(
        await client.query("SELECT 1 FROM pg_database WHERE datname=$1", [name])
      ).rowCount
    )
      await client.query("CREATE DATABASE " + name + " OWNER booking");
  }
  console.log("Project databases ready on loopback port 55432.");
} finally {
  await client.end();
}
