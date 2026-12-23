// Emergency reset: npm run reset-password -- <username>
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { db, pool } from "../src/lib/db";
import { sessions, users } from "../src/lib/schema";

async function main() {
  const [u] = await db.select().from(users).where(sql`lower(username) = lower(${process.argv[2] ?? ""})`);
  if (!u) throw new Error("Usage: npm run reset-password -- <username>");
  const password = randomBytes(9).toString("base64url");
  await db.update(users).set({ passwordHash: await bcrypt.hash(password, 12), mustChangePassword: true, failedLogins: 0, lockedUntil: null, active: true }).where(eq(users.id, u.id));
  await db.delete(sessions).where(eq(sessions.userId, u.id));
  console.log(`Temporary password for ${u.username}: ${password}`);
  await pool.end();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
