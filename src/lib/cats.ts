import { asc, eq, isNull, or } from "drizzle-orm";
import { db } from "./db";
import { categories } from "./schema";
export const categoriesFor = (userId: number) =>
  db.select().from(categories).where(or(isNull(categories.ownerId), eq(categories.ownerId, userId))).orderBy(asc(categories.id));
