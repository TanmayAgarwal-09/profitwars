import { and, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Tx } from "./db";
import { audit, categories, entries, weeks } from "./schema";
import type { User } from "./auth";
import { HttpError } from "./api";
import { lock, period, snapshot } from "./competition";
import { flagsFor, fromPaise, toPaise } from "./logic";

const money = z.coerce.number({ message: "Enter a valid amount" }).min(0, "Amounts cannot be negative")
  .max(1e10, "Amount is too large").refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-3, "Use at most 2 decimals");

// Unknown keys (including netProfit and userId) are stripped: the server decides both.
export const entryInput = z.object({
  name: z.string().trim().min(1, "Task name is required").max(120),
  description: z.string().trim().max(2000).default(""),
  notes: z.string().trim().max(2000).default(""),
  categoryId: z.coerce.number().int().positive("Pick a category"),
  date: z.string().regex(/^\d{4}-\d\d-\d\d$/, "Pick a date").refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d), "That date does not exist"),
  revenue: money,
  expenses: money,
});

const snap = (e: typeof entries.$inferSelect) => ({
  name: e.name, date: e.activityDate, revenue: Number(e.revenue), expenses: Number(e.expenses), net: Number(e.netProfit), categoryId: e.categoryId,
  description: e.description, notes: e.notes,
});

async function prepare(tx: Tx, user: User, raw: unknown) {
  const d = entryInput.parse(raw);
  const [cat] = await tx.select().from(categories)
    .where(and(eq(categories.id, d.categoryId), or(isNull(categories.ownerId), eq(categories.ownerId, user.id))));
  if (!cat) throw new HttpError(400, "Unknown category");
  return {
    name: d.name, description: d.description, notes: d.notes, categoryId: d.categoryId, activityDate: d.date,
    revenue: String(fromPaise(toPaise(d.revenue))), expenses: String(fromPaise(toPaise(d.expenses))),
  };
}
function checkDate(date: string, p: Awaited<ReturnType<typeof period>>) {
  if (date > p.today) throw new HttpError(400, "The activity date cannot be in the future");
  if (date < p.earliest) throw new HttpError(400, `That week is closed. Use a date from ${p.earliest} onwards.`);
}
async function own(tx: Tx, user: User, id: number) {
  const [e] = Number.isInteger(id) && id > 0 && id < 2 ** 31
    ? await tx.select().from(entries).where(and(eq(entries.id, id), eq(entries.userId, user.id))) : [];
  if (!e) throw new HttpError(404, "Record not found"); // same answer for missing and someone else's
  return e;
}

export async function createEntry(user: User, raw: unknown) {
  const p = await period();
  return db.transaction(async (tx) => {
    await lock(tx);
    const v = await prepare(tx, user, raw);
    checkDate(v.activityDate, p);
    await assertOpen(tx, v.activityDate);
    const [e] = await tx.insert(entries).values({ ...v, userId: user.id }).returning();
    await tx.insert(audit).values({ actorId: user.id, ownerId: user.id, entryId: e.id, action: "create", after: snap(e), flags: flagsFor(null, snap(e), p.today) });
    return { id: e.id };
  });
}
export async function updateEntry(user: User, id: number, raw: unknown) {
  const p = await period();
  return db.transaction(async (tx) => {
    await lock(tx);
    const old = await own(tx, user, id);
    await assertOpen(tx, old.activityDate);
    const v = await prepare(tx, user, raw);
    checkDate(v.activityDate, p);
    await assertOpen(tx, v.activityDate);
    const [e] = await tx.update(entries).set({ ...v, updatedAt: new Date() }).where(eq(entries.id, id)).returning();
    if (JSON.stringify(snap(old)) !== JSON.stringify(snap(e)))
      await tx.insert(audit).values({ actorId: user.id, ownerId: user.id, entryId: id, action: "edit", before: snap(old), after: snap(e), flags: flagsFor(snap(old), snap(e), p.today) });
    return { id };
  });
}
export async function deleteEntry(user: User, id: number) {
  const p = await period();
  await db.transaction(async (tx) => {
    await lock(tx);
    const old = await own(tx, user, id);
    await assertOpen(tx, old.activityDate);
    await tx.delete(entries).where(eq(entries.id, id));
    await tx.insert(audit).values({ actorId: user.id, ownerId: user.id, entryId: id, action: "delete", before: snap(old), flags: flagsFor(snap(old), null, p.today) });
  });
}
const weekOf = async (tx: Tx, date: string) =>
  (await tx.select().from(weeks).where(and(lte(weeks.startDate, date), gte(weeks.endDate, date))))[0];
async function assertOpen(tx: Tx, date: string) {
  if (await weekOf(tx, date)) throw new HttpError(409, "That week is closed and its records are locked");
}

/** Admin fairness tool: remove a disputed record and recalculate its week. Always audited. */
export async function adminRemove(admin: User, id: number, reason: string) {
  await db.transaction(async (tx) => {
    await lock(tx);
    const [old] = await tx.delete(entries).where(eq(entries.id, id)).returning();
    if (!old) throw new HttpError(404, "Record not found");
    await tx.insert(audit).values({
      actorId: admin.id, ownerId: old.userId, entryId: id, action: "admin-remove",
      before: { ...snap(old), reason }, flags: ["removed by admin"], reviewedAt: sql`now()` as unknown as Date,
    });
    const w = await weekOf(tx, old.activityDate);
    if (w) await snapshot(tx, w.id, w.startDate, w.endDate);
  });
}
