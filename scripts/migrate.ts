import { readdirSync, readFileSync } from "node:fs";
import { Client } from "pg";

async function main() {
  const c = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
  await c.connect();
  await c.query("SELECT pg_advisory_lock(727001)");
  await c.query("CREATE TABLE IF NOT EXISTS _migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())");
  for (const f of readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort()) {
    if ((await c.query("SELECT 1 FROM _migrations WHERE name=$1", [f])).rowCount) continue;
    await c.query("BEGIN");
    await c.query(readFileSync(`migrations/${f}`, "utf8"));
    await c.query("INSERT INTO _migrations(name) VALUES ($1)", [f]);
    await c.query("COMMIT");
    console.log("applied", f);
  }
  await c.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
