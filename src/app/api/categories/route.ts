import { z } from "zod";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { HttpError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { categories } from "@/lib/schema";
export const POST = route({}, async (req, user) => {
  const { name } = z.object({ name: z.string().trim().min(1, "Name the category").max(40) }).parse(await req.json());
  const [found] = await db.select().from(categories).where(and(
    sql`lower(${categories.name}) = lower(${name})`, or(isNull(categories.ownerId), eq(categories.ownerId, user.id))));
  if (found) return found;
  const [c] = await db.insert(categories).values({ name, ownerId: user.id }).onConflictDoNothing().returning();
  if (!c) throw new HttpError(409, "Category already exists, refresh the page");
  return c;
});
