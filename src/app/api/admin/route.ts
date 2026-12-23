import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { HttpError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { audit, categories, entries, sessions, settings, users, weeks } from "@/lib/schema";
import { closeDueWeeks, lock } from "@/lib/competition";
import { adminRemove } from "@/lib/entries";

const id = z.number().int().positive();
const tz = z.string().refine((v) => { try { new Intl.DateTimeFormat("en", { timeZone: v }); return true; } catch { return false; } }, "Unknown timezone");
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("settings"), startDay: z.number().int().min(0).max(6), timezone: tz, graceHours: z.number().int().min(0).max(72), publicAmounts: z.boolean() }),
  z.object({ action: z.literal("user"), id, displayName: z.string().trim().min(1).max(30), active: z.boolean() }),
  z.object({ action: z.literal("reset"), id }),
  z.object({ action: z.literal("category-add"), name: z.string().trim().min(1).max(40) }),
  z.object({ action: z.literal("category-rename"), id, name: z.string().trim().min(1).max(40) }),
  z.object({ action: z.literal("category-delete"), id }),
  z.object({ action: z.literal("archive"), id, archived: z.boolean() }),
  z.object({ action: z.literal("review"), id }),
  z.object({ action: z.literal("remove-entry"), id, reason: z.string().trim().min(3, "Give a reason").max(300) }),
]);

export const POST = route({ auth: "admin" }, async (req, admin) => {
  const d = input.parse(await req.json());
  const log = (action: string, before: unknown) => db.insert(audit).values({ actorId: admin.id, action, before, reviewedAt: new Date() });
  switch (d.action) {
    case "settings": {
      await closeDueWeeks(); // lock in results under the old rules first
      const { action, ...v } = d;
      await db.transaction(async (tx) => { await lock(tx); await tx.update(settings).set(v).where(eq(settings.id, 1)); });
      await log(action, v);
      break;
    }
    case "user":
      if (d.id === admin.id && !d.active) throw new HttpError(400, "You cannot deactivate yourself");
      await db.update(users).set({ displayName: d.displayName, active: d.active }).where(eq(users.id, d.id));
      if (!d.active) await db.delete(sessions).where(eq(sessions.userId, d.id));
      await log("user-update", d);
      break;
    case "reset": {
      const password = randomBytes(9).toString("base64url");
      await db.update(users).set({ passwordHash: await bcrypt.hash(password, 12), mustChangePassword: true, failedLogins: 0, lockedUntil: null }).where(eq(users.id, d.id));
      await db.delete(sessions).where(eq(sessions.userId, d.id));
      await log("password-reset", { userId: d.id });
      return { password };
    }
    case "category-add":
      if (!(await db.insert(categories).values({ name: d.name }).onConflictDoNothing().returning()).length) throw new HttpError(409, "Already exists");
      break;
    case "category-rename": {
      const [dupe] = await db.select().from(categories).where(and(sql`lower(${categories.name}) = lower(${d.name})`, isNull(categories.ownerId)));
      if (dupe && dupe.id !== d.id) throw new HttpError(409, "Already exists");
      await db.update(categories).set({ name: d.name }).where(eq(categories.id, d.id));
      break;
    }
    case "category-delete": {
      const [used] = await db.select().from(entries).where(eq(entries.categoryId, d.id)).limit(1);
      if (used) throw new HttpError(409, "Category is in use, rename it instead");
      await db.delete(categories).where(eq(categories.id, d.id));
      break;
    }
    case "archive":
      await db.update(weeks).set({ archived: d.archived }).where(eq(weeks.id, d.id));
      break;
    case "review":
      await db.update(audit).set({ reviewedAt: new Date() }).where(eq(audit.id, d.id));
      break;
    case "remove-entry":
      await adminRemove(admin, d.id, d.reason);
  }
  return { ok: true };
});
