import { readFileSync } from "node:fs";
import { createPool, testing } from "../lib/database.mjs";
const pool = createPool(),
  db = await pool.connect();
try {
  await db.query("BEGIN");
  await db.query(
    readFileSync(new URL("./schema.sql", import.meta.url), "utf8"),
  );
  if (process.argv.includes("--sqlite")) {
    if (testing) throw Error("Cannot import into test database");
    const { DatabaseSync } = await import("node:sqlite");
    const old = new DatabaseSync(".data/creators.sqlite", { readOnly: true });
    const rows = old.prepare("SELECT * FROM creators WHERE password<>''").all();
    for (const row of rows) {
      await db.query(
        "INSERT INTO creators(email,password,username,data) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING",
        [row.email, row.password, row.username, row.data],
      );
      const saved = (
        await db.query(
          "SELECT data=$2::jsonb AND password=$3 AS matched FROM creators WHERE email=$1",
          [row.email, row.data, row.password],
        )
      ).rows[0];
      if (!saved.matched)
        throw Error("Existing account differs. Import rolled back.");
    }
    old.close();
    console.log("Verified email accounts:", rows.length);
  }
  await db.query("COMMIT");
  console.log("Schema ready");
} finally {
  db.release(true);
  await pool.end();
}
