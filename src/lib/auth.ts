import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { and, eq, gt, sql } from "drizzle-orm";
import { cache } from "react";
import { db } from "./db";
import { sessions, users } from "./schema";
import { HttpError } from "./api";

export type User = typeof users.$inferSelect;
const COOKIE = "mpw_session";
const DAYS = 14;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const DUMMY = bcrypt.hashSync("not-a-real-password", 12);

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db.select({ u: users }).from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hash(token)), gt(sessions.expiresAt, new Date()), eq(users.active, true)));
  return row?.u ?? null;
});

export async function requireUser(opts: { admin?: boolean; allowTemp?: boolean } = {}) {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (u.mustChangePassword && !opts.allowTemp) redirect("/settings");
  if (opts.admin && u.role !== "admin") redirect("/dashboard");
  return u;
}

async function startSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  await db.insert(sessions).values({ tokenHash: hash(token), userId, expiresAt: new Date(Date.now() + DAYS * 86400000) });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: DAYS * 86400,
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIE !== "1",
  });
}

export async function login(username: string, password: string) {
  const [u] = await db.select().from(users).where(sql`lower(${users.username}) = lower(${username})`);
  if (u?.lockedUntil && u.lockedUntil > new Date()) throw new HttpError(429, "Too many attempts. Try again in 15 minutes.");
  const ok = await bcrypt.compare(password, u?.passwordHash ?? DUMMY);
  if (!u || !ok || !u.active) {
    if (u) {
      // atomic increment so parallel guesses cannot dodge the lock
      await db.execute(sql`UPDATE users SET
        locked_until = CASE WHEN failed_logins >= 7 THEN now() + interval '15 minutes' ELSE locked_until END,
        failed_logins = CASE WHEN failed_logins >= 7 THEN 0 ELSE failed_logins + 1 END WHERE id = ${u.id}`);
    }
    throw new HttpError(401, "Wrong username or password");
  }
  await db.update(users).set({ failedLogins: 0, lockedUntil: null }).where(eq(users.id, u.id));
  await startSession(u.id);
  return u;
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hash(token)));
  jar.delete(COOKIE);
}

export async function changePassword(u: User, current: string, next: string) {
  if (!(await bcrypt.compare(current, u.passwordHash))) throw new HttpError(400, "Current password is wrong");
  if (next.length < 8) throw new HttpError(400, "New password needs at least 8 characters");
  if (next === current || next.toLowerCase() === u.username.toLowerCase()) throw new HttpError(400, "Choose a different password");
  await db.update(users).set({ passwordHash: await bcrypt.hash(next, 12), mustChangePassword: false }).where(eq(users.id, u.id));
  await db.delete(sessions).where(eq(sessions.userId, u.id));
  await startSession(u.id);
}
