import bcrypt from "bcryptjs";
import { db, pool } from "../src/lib/db";
import { users, categories, settings } from "../src/lib/schema";
import { dateIn, weekStartFor } from "../src/lib/logic";

const people = [
  ["Tanmay", "iron", "admin"], ["Priyam", "thor", "member"], ["Arnav", "cap", "member"],
  ["Satyam", "spider", "member"], ["Vidit", "verse", "member"],
] as const;
const cats = ["Freelancing", "Business", "Trading", "Investments", "Reselling", "Content Creation", "Online Earnings", "Other"];

// Idempotent: only creates what is missing, never overwrites passwords or data.
async function main() {
  // Only a brand-new database is seeded, so redeploys never undo admin changes.
  if ((await db.select().from(settings)).length) return pool.end();
  for (const [name, theme, role] of people) {
    await db.insert(users).values({ username: name, displayName: name, theme, role, passwordHash: await bcrypt.hash(name, 12) }).onConflictDoNothing();
  }
  for (const name of cats) await db.insert(categories).values({ name }).onConflictDoNothing();
  await db.insert(settings).values({ id: 1, competitionStart: weekStartFor(dateIn("Asia/Kolkata"), 1) }).onConflictDoNothing();
  console.log("seed complete");
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
