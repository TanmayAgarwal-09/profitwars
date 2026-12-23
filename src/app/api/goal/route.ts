import { z } from "zod";
import { eq } from "drizzle-orm";
import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
export const POST = route({}, async (req, user) => {
  const { goal } = z.object({ goal: z.coerce.number().min(0).max(1e10) }).parse(await req.json());
  await db.update(users).set({ weeklyGoal: goal ? goal.toFixed(2) : null }).where(eq(users.id, user.id));
});
