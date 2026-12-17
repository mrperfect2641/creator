import pg from "pg";
export const testing =
  process.env.BOOKING_TEST === "1" && process.env.NODE_ENV !== "production";
export function publicOrigin(env = process.env, requirePublic = false) {
  const value =
    env.SITE_URL?.trim() || env.site_url?.trim() || env.APP_URL?.trim();
  let url;
  try {
    url = new URL(value);
  } catch {
    throw Error("Set SITE_URL or APP_URL to a valid site origin");
  }
  const host = url.hostname.replace(/\.$/, "");
  const loopback =
    /^(?:127\.|localhost$|0\.0\.0\.0$|\[::1\]$|\[::\]$)/.test(host) ||
    host.endsWith(".localhost");
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    ((requirePublic || env.NODE_ENV === "production") &&
      (url.protocol !== "https:" || loopback))
  )
    throw Error("Use a public HTTPS origin for SITE_URL in production");
  return url.origin;
}
// Resolved on use so `next build` can load this module before the host injects SITE_URL.
export function origin() {
  if (testing) return "http://127.0.0.1:3037";
  if (process.env.NODE_ENV === "development" && process.env.APP_URL)
    return publicOrigin({ APP_URL: process.env.APP_URL });
  return publicOrigin();
}
export function emailOrigin() {
  return testing ? origin() : publicOrigin();
}
function connectionUrl() {
  if (process.env.BOOKING_TEST === "1" && !testing)
    throw Error("Test database access refused in production mode.");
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
    connectionTimeoutMillis: 20000,
    idleTimeoutMillis: 30000,
    keepAlive: true,
    statement_timeout: 20000,
    idle_in_transaction_session_timeout: 20000,
  };
}
export function createPool() {
  const pool = new pg.Pool(databaseOptions());
  pool.on("error", () => console.error("Idle database connection failed"));
  return pool;
}
export function validate() {
  if (!testing) publicOrigin();
  if (!process.env.RESET_SECRET || process.env.RESET_SECRET.length < 48)
    throw Error("RESET_SECRET must be at least 48 random characters");
}
