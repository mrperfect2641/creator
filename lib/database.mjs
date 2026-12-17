import pg from "pg";
export const testing =
  process.env.BOOKING_TEST === "1" && process.env.NODE_ENV !== "production";
export const origin = testing
  ? "http://127.0.0.1:3037"
  : (process.env.APP_URL ?? "");
function connectionUrl() {
  const configured = process.env.DATABASE_URL;
  if (!configured) throw Error("Database URL missing");
  if (!testing) return configured;
  const url = new URL(process.env.TEST_DATABASE_URL || configured);
  const name = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (!name.endsWith("_test") && !process.env.TEST_DATABASE_URL)
    url.pathname = "/" + name + "_test";
  if (
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    !url.pathname.endsWith("_test") ||
    url.pathname === new URL(configured).pathname
  )
    throw Error("Tests only use a dedicated loopback database");
  return url.toString();
}
export function databaseOptions() {
  const connectionString = connectionUrl();
  const url = new URL(connectionString);
  const remote = !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  const mode = url.searchParams.get("sslmode");
  if (remote && (!mode || mode === "disable"))
    throw Error("Add sslmode=require to the database URL");
  return {
    connectionString,
    max: 10,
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
