/**
 * Runs the built app against a throwaway database. WIPES it, so it refuses to run
 * unless TEST_DATABASE_URL (or DATABASE_URL) names a database ending in "_test".
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync, spawn, type ChildProcess } from "node:child_process";
import { Client } from "pg";
import { addDays, dateIn, weekStartFor } from "../src/lib/logic";

const url = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!.replace(/\/([^/?]+)(\?|$)/, "/$1_test$2");
assert.match(new URL(url).pathname, /_test$/);
const BASE = "http://localhost:3111";
const db = new Client({ connectionString: url });
let server: ChildProcess;

const today = dateIn("Asia/Kolkata");
const thisMonday = weekStartFor(today, 1);
const lastMonday = addDays(thisMonday, -7);

before(async () => {
  await db.connect();
  await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
  const env = { ...process.env, DATABASE_URL: url, DIRECT_URL: "", INSECURE_COOKIE: "1" };
  execSync("npx tsx scripts/migrate.ts && npx tsx scripts/seed.ts && npx tsx scripts/seed.ts", { env, stdio: "ignore" });
  server = spawn("node_modules/.bin/next", ["start", "-p", "3111"], { env, stdio: "ignore" });
  for (let i = 0; i < 60; i++) { try { await fetch(BASE + "/api/leaderboard"); return; } catch { await new Promise((r) => setTimeout(r, 500)); } }
  throw new Error("server did not start");
});
after(async () => { server.kill(); await db.end(); });

async function call(path: string, method = "GET", body?: unknown, cookie = "", headers: Record<string, string> = {}) {
  const res = await fetch(BASE + path, { method, redirect: "manual", headers: { "Content-Type": "application/json", cookie, ...headers }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let data: any = text; try { data = JSON.parse(text); } catch {}
  return { status: res.status, data, cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "", headers: res.headers };
}
const jar: Record<string, string> = {};
const NAMES = ["Tanmay", "Priyam", "Arnav", "Satyam", "Vidit"];
let cat = 0, mine = 0;
const entry = (revenue: number, expenses = 0, date = today, extra = {}) => ({ name: "Freelance Website Development", categoryId: cat, date, revenue, expenses, ...extra });

test("passwords are hashed and seeding twice does not duplicate", async () => {
  const r = await db.query("select password_hash from users");
  assert.equal(r.rowCount, 5);
  assert.ok(r.rows.every((x) => x.password_hash.startsWith("$2")));
  cat = (await db.query("select id from categories where name='Freelancing'")).rows[0].id;
});

test("temporary passwords must be changed before anything else", async () => {
  assert.equal((await call("/api/login", "POST", { username: "Tanmay", password: "nope" })).status, 401);
  for (const n of NAMES) {
    const l = await call("/api/login", "POST", { username: n, password: n });
    assert.equal(l.data.next, "/settings");
    assert.equal((await call("/api/entries", "POST", entry(1), l.cookie)).status, 403);
    const c = await call("/api/password", "POST", { current: n, next: `${n}-secret-99` }, l.cookie);
    assert.equal(c.status, 200);
    jar[n] = c.cookie;
    assert.equal((await call("/dashboard", "GET", undefined, l.cookie)).status, 307, "old session revoked");
  }
});

test("anonymous and cross-site writes are rejected", async () => {
  assert.equal((await call("/api/entries", "POST", entry(1))).status, 401);
  assert.equal((await call("/api/entries", "POST", entry(1), jar.Tanmay, { origin: "https://evil.example" })).status, 403);
  assert.equal((await call("/api/export?type=mine")).status, 401);
});

test("net profit is computed by the server", async () => {
  const r = await call("/api/entries", "POST", entry(5000, 500, today, { netProfit: 999999, userId: 2 }), jar.Tanmay);
  assert.equal(r.status, 200);
  mine = r.data.id;
  const row = (await db.query("select net_profit, user_id from profit_entries where id=$1", [mine])).rows[0];
  assert.deepEqual(row, { net_profit: "4500.00", user_id: 1 });
});

test("bad input is rejected", async () => {
  for (const bad of [entry(-1), entry(1.234), entry(1, 0, addDays(today, 1)), entry(1, 0, "2026-02-30"), entry(1, 0, "2020-01-01"), { ...entry(1), name: " " }, { ...entry(1), categoryId: 9999 }])
    assert.equal((await call("/api/entries", "POST", bad, jar.Tanmay)).status, 400, JSON.stringify(bad));
});

test("nobody can touch another member's records", async () => {
  assert.equal((await call(`/api/entries/${mine}`, "PUT", entry(1), jar.Priyam)).status, 404);
  assert.equal((await call(`/api/entries/${mine}`, "DELETE", undefined, jar.Priyam)).status, 404);
  assert.equal((await call("/api/export?type=all", "GET", undefined, jar.Priyam)).status, 403);
  assert.equal((await call("/api/admin", "POST", { action: "reset", id: 1 }, jar.Priyam)).status, 403);
  assert.equal((await call("/admin", "GET", undefined, jar.Priyam)).status, 307);
  const csv = (await call("/api/export?type=mine", "GET", undefined, jar.Priyam)).data;
  assert.ok(!csv.includes("Freelance"));
  assert.equal((await call(`/records/${mine}/edit`, "GET", undefined, jar.Priyam)).data.includes("Freelance Website"), false);
});

test("leaderboard follows create, edit and delete", async () => {
  const board = async () => (await call("/api/leaderboard", "GET", undefined, jar.Arnav)).data;
  const p = await call("/api/entries", "POST", entry(6000), jar.Priyam);
  let b = await board();
  assert.deepEqual([b.rows[0].name, b.rows[0].champion, b.rows[1].behind, b.total], ["Priyam", true, 1500, 10500]);
  await call(`/api/entries/${p.data.id}`, "PUT", entry(1000), jar.Priyam);
  assert.equal((await board()).rows[0].name, "Tanmay");
  await call(`/api/entries/${p.data.id}`, "DELETE", undefined, jar.Priyam);
  b = await board();
  assert.equal(b.total, 4500);
  const log = await db.query("select action from audit_logs where entry_id=$1 order by id", [p.data.id]);
  assert.deepEqual(log.rows.map((r) => r.action), ["create", "edit", "delete"]);
});

test("custom categories are private to their owner", async () => {
  const c = await call("/api/categories", "POST", { name: "Tutoring" }, jar.Satyam);
  assert.equal((await call("/api/entries", "POST", entry(1, 0, today, { categoryId: c.data.id }), jar.Vidit)).status, 400);
});

test("a finished week is frozen once, then locked", async () => {
  // Pretend the competition began last week and two members earned then.
  await db.query("update settings set competition_start=$1", [lastMonday]);
  await db.query("insert into profit_entries(user_id,category_id,name,activity_date,revenue,expenses) values (3,$1,'old',$2,900,100),(4,$1,'old',$2,300,0)", [cat, lastMonday]);
  const all = await Promise.all(Array.from({ length: 6 }, () => call("/api/leaderboard", "GET", undefined, jar.Tanmay)));
  assert.ok(all.every((r) => r.status === 200));
  assert.equal((await db.query("select count(*)::int n from competition_weeks")).rows[0].n, 1);
  assert.equal((await db.query("select count(*)::int n from weekly_results")).rows[0].n, 5);
  assert.deepEqual(all[0].data.previous.names, ["Arnav"]);
  const old = (await db.query("select id from profit_entries where user_id=3")).rows[0].id;
  assert.equal((await call(`/api/entries/${old}`, "PUT", entry(99999), jar.Arnav)).status, 409);
  assert.equal((await call(`/api/entries/${old}`, "DELETE", undefined, jar.Arnav)).status, 409);
  assert.equal((await call("/api/entries", "POST", entry(5, 0, lastMonday), jar.Arnav)).status, 400);
});

test("admin removal recalculates the closed week and is audited", async () => {
  const old = (await db.query("select id from profit_entries where user_id=3")).rows[0].id;
  assert.equal((await call("/api/admin", "POST", { action: "remove-entry", id: old, reason: "duplicate" }, jar.Tanmay)).status, 200);
  const top = (await db.query("select user_id, net_profit from weekly_results where rank=1")).rows;
  assert.deepEqual(top, [{ user_id: 4, net_profit: "300.00" }]);
  assert.equal((await db.query("select count(*)::int n from audit_logs where action='admin-remove'")).rows[0].n, 1);
});

test("every page renders for the admin", async () => {
  for (const p of ["/", "/leaderboard", "/dashboard", "/records", "/records/new", `/records/${mine}/edit`, "/history", "/hall-of-fame", "/stats", "/admin", "/admin?all=1", "/settings"])
    assert.equal((await call(p, "GET", undefined, jar.Tanmay)).status, 200, p);
  for (const n of NAMES) assert.equal((await call("/dashboard", "GET", undefined, jar[n])).status, 200, n);
});

test("visitors see amounts only if the group allows it", async () => {
  assert.equal((await call("/api/leaderboard")).data.total, 4500);
  await call("/api/admin", "POST", { action: "settings", startDay: 1, timezone: "Asia/Kolkata", graceHours: 12, publicAmounts: false }, jar.Tanmay);
  const b = (await call("/api/leaderboard")).data;
  assert.equal(b.total, null);
  assert.ok(b.rows.every((r: any) => r.net === null && r.behind === null));
  assert.equal(b.previous.net, null);
});

test("backup export has no password hashes; reset and lockout work", async () => {
  const x = await call("/api/export?type=backup", "GET", undefined, jar.Tanmay);
  assert.ok(!JSON.stringify(x.data).includes("$2b$"));
  const r = await call("/api/admin", "POST", { action: "reset", id: 5 }, jar.Tanmay);
  assert.ok(r.data.password.length >= 12);
  assert.equal((await call("/dashboard", "GET", undefined, jar.Vidit)).status, 307);
  for (let i = 0; i < 8; i++) await call("/api/login", "POST", { username: "Vidit", password: "wrong" });
  assert.equal((await call("/api/login", "POST", { username: "Vidit", password: r.data.password })).status, 429);
});
