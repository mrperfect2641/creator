import pg from "pg";
import { readFileSync } from "node:fs";
export const testing =
  process.env.BOOKING_TEST === "1" && process.env.NODE_ENV !== "production";
export const origin = testing
  ? "http://127.0.0.1:3037"
  : (process.env.APP_URL ?? "");
export function databaseOptions() {
  const connectionString = testing
    ? process.env.TEST_DATABASE_URL
    : process.env.DATABASE_URL;
  if (!connectionString) throw Error("Database URL missing");
  const url = new URL(connectionString);
  if (
    testing &&
    (!url.pathname.endsWith("_test") ||
      url.hostname !== "127.0.0.1" ||
      url.pathname === new URL(process.env.DATABASE_URL).pathname)
  )
    throw Error("Use a dedicated loopback test database");
  const remote = !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (
    url.searchParams.has("sslmode") ||
    [...url.searchParams.keys()].some((k) => k.startsWith("ssl"))
  )
    throw Error("Use DATABASE_SSL and DATABASE_CA_FILE for TLS");
  const tls = !testing && process.env.DATABASE_SSL === "true";
  if (remote && !tls) throw Error("TLS required for remote databases");
  return {
    connectionString,
    ssl: tls
      ? {
          rejectUnauthorized: true,
          ...(process.env.DATABASE_CA_FILE
            ? { ca: readFileSync(process.env.DATABASE_CA_FILE, "utf8") }
            : {}),
        }
      : false,
    max: Number(process.env.DATABASE_POOL_SIZE || 10),
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 20000,
    statement_timeout: 10000,
    idle_in_transaction_session_timeout: 15000,
  };
}
export function createPool() {
  const pool = new pg.Pool(databaseOptions());
  pool.on("error", () => console.error("Idle database connection failed"));
  return pool;
}
export function validate() {
  const u = new URL(origin);
  if (
    u.origin !== origin ||
    (!testing &&
      process.env.NODE_ENV === "production" &&
      u.protocol !== "https:")
  )
    throw Error("APP_URL must be an HTTPS origin in production");
  if (!process.env.RESET_SECRET || process.env.RESET_SECRET.length < 48)
    throw Error("RESET_SECRET must be at least 48 random characters");
}
