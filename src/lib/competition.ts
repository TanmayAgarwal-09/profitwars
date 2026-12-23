import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db, type Tx } from "./db";
import { categories, entries, results, settings, users, weeks } from "./schema";
import { addDays, dateIn, fromPaise, isWin, longestStreak, rank, toPaise, weekEnd } from "./logic";

/** One lock serialises entry writes and week closing, so nothing slips in mid-snapshot. */
export const lock = (tx: Tx) => tx.execute(sql`SELECT pg_advisory_xact_lock(727002)`);

export async function getSettings(q: Tx | typeof db = db) {
  const [s] = await q.select().from(settings).where(eq(settings.id, 1));
  if (!s) throw new Error("Database not seeded: run npm run db:seed");
  return s;
}
async function openStart(q: Tx | typeof db, fallback: string) {
  const [last] = await q.select().from(weeks).orderBy(desc(weeks.endDate)).limit(1);
  return last ? addDays(last.endDate, 1) : fallback;
}
async function totals(q: Tx | typeof db, from: string, to: string) {
  const rows = await q.select({
    userId: entries.userId, net: sql<string>`sum(${entries.netProfit})`, tasks: sql<number>`count(*)::int`,
  }).from(entries).where(and(gte(entries.activityDate, from), lte(entries.activityDate, to))).groupBy(entries.userId);
  return new Map(rows.map((r) => [r.userId, { net: toPaise(r.net), tasks: r.tasks }]));
}

export async function snapshot(tx: Tx, weekId: number, from: string, to: string) {
  const people = await tx.select().from(users);
  const t = await totals(tx, from, to);
  const old = await tx.select().from(results).where(eq(results.weekId, weekId));
  const ids = new Set(old.map((r) => r.userId));
  const rows = people.filter((p) => (old.length ? ids.has(p.id) : p.active || t.has(p.id)))
    .map((p) => ({ userId: p.id, net: t.get(p.id)?.net ?? 0, tasks: t.get(p.id)?.tasks ?? 0 }));
  await tx.delete(results).where(eq(results.weekId, weekId));
  if (rows.length) await tx.insert(results).values(rank(rows).map((r) => ({
    weekId, userId: r.userId, rank: r.rank, netProfit: String(fromPaise(r.net)), taskCount: r.tasks,
  })));
}

/** Closes every week whose grace period has passed. Safe to call on any request. */
export async function closeDueWeeks(now = new Date()) {
  const s = await getSettings();
  const cutoff = dateIn(s.timezone, now, s.graceHours);
  if (weekEnd(await openStart(db, s.competitionStart), s.startDay) >= cutoff) return;
  await db.transaction(async (tx) => {
    await lock(tx);
    let start = await openStart(tx, s.competitionStart);
    for (let end = weekEnd(start, s.startDay); end < cutoff; start = addDays(end, 1), end = weekEnd(start, s.startDay)) {
      const [w] = await tx.insert(weeks).values({ startDate: start, endDate: end }).returning();
      await snapshot(tx, w.id, start, end);
    }
  });
}

export async function period(now = new Date()) {
  await closeDueWeeks(now);
  const s = await getSettings();
  const today = dateIn(s.timezone, now);
  const earliest = await openStart(db, s.competitionStart); // oldest date still editable
  let start = earliest;
  while (weekEnd(start, s.startDay) < today) start = addDays(weekEnd(start, s.startDay), 1);
  return { settings: s, today, earliest, start, end: weekEnd(start, s.startDay) };
}

export async function history(includeArchived = true) {
  await closeDueWeeks();
  const ws = await db.select().from(weeks).orderBy(asc(weeks.startDate));
  const rs = await db.select({ r: results, name: users.displayName, theme: users.theme })
    .from(results).innerJoin(users, eq(users.id, results.userId)).orderBy(asc(results.rank), asc(users.id));
  return ws.filter((w) => includeArchived || !w.archived).map((w) => ({
    ...w,
    results: rs.filter((x) => x.r.weekId === w.id).map((x) => ({
      userId: x.r.userId, name: x.name, theme: x.theme, rank: x.r.rank, net: Number(x.r.netProfit), tasks: x.r.taskCount,
    })),
  }));
}

export async function leaderboard(viewerIsMember: boolean) {
  const p = await period();
  const people = await db.select().from(users).where(eq(users.active, true)).orderBy(asc(users.id));
  const t = await totals(db, p.start, p.end);
  const hist = await history();
  const prev = hist.at(-1);
  const ranked = rank(people.map((u) => ({ u, net: t.get(u.id)?.net ?? 0, tasks: t.get(u.id)?.tasks ?? 0 })));
  const lead = Math.max(0, ranked[0]?.net ?? 0);
  const show = viewerIsMember || p.settings.publicAmounts;
  const champs = prev?.results.filter(isWin) ?? [];
  return {
    start: p.start, end: p.end, shared: show,
    total: show ? fromPaise(ranked.reduce((a, r) => a + r.net, 0)) : null,
    rows: ranked.map((r) => ({
      id: r.u.id, name: r.u.displayName, theme: r.u.theme, rank: r.rank, tasks: r.tasks,
      champion: isWin(r),
      net: show ? fromPaise(r.net) : null,
      behind: show ? fromPaise((ranked[0]?.net ?? 0) - r.net) : null,
      progress: lead > 0 ? Math.max(0, Math.round((r.net / lead) * 100)) : 0,
      previousRank: prev?.results.find((x) => x.userId === r.u.id)?.rank ?? null,
    })),
    previous: prev ? {
      start: prev.startDate, end: prev.endDate,
      names: champs.map((c) => c.name), net: show && champs[0] ? champs[0].net : null,
    } : null,
  };
}
export type Board = Awaited<ReturnType<typeof leaderboard>>;

export async function userEntries(userId?: number) {
  const q = db.select({ e: entries, category: categories.name, owner: users.displayName })
    .from(entries).innerJoin(categories, eq(categories.id, entries.categoryId)).innerJoin(users, eq(users.id, entries.userId));
  const rows = await (userId ? q.where(eq(entries.userId, userId)) : q).orderBy(desc(entries.activityDate), desc(entries.id));
  return rows.map(({ e, category, owner }) => ({
    id: e.id, userId: e.userId, owner, category, categoryId: e.categoryId, name: e.name, description: e.description, notes: e.notes,
    date: e.activityDate, revenue: Number(e.revenue), expenses: Number(e.expenses), net: Number(e.netProfit),
    createdAt: e.createdAt.toISOString(), updatedAt: e.updatedAt.toISOString(),
  }));
}
export type Entry = Awaited<ReturnType<typeof userEntries>>[number];

export async function allTime() {
  const hist = await history();
  const people = await db.select().from(users).orderBy(asc(users.id));
  const all = await userEntries();
  const sum = (xs: Entry[]) => fromPaise(xs.reduce((a, e) => a + toPaise(e.net), 0));
  const members = people.map((u) => {
    const mine = all.filter((e) => e.userId === u.id);
    const wr = hist.map((w) => w.results.find((r) => r.userId === u.id));
    const streak = longestStreak(wr.map((r) => !!r && isWin(r)));
    return {
      id: u.id, name: u.displayName, theme: u.theme, total: sum(mine), tasks: mine.length,
      wins: wr.filter((r) => r && isWin(r)).length, streak: streak.best, currentStreak: streak.current,
    };
  }).sort((a, b) => b.wins - a.wins || b.total - a.total);
  const best = hist.flatMap((w) => w.results.map((r) => ({ ...r, start: w.startDate, end: w.endDate })))
    .filter((r) => r.net > 0).sort((a, b) => b.net - a.net)[0] ?? null;
  const thisMonth = dateIn((await getSettings()).timezone).slice(0, 7);
  const months = [...new Set(all.map((e) => e.date.slice(0, 7)))].sort().reverse().map((m) => {
    const rows = rank(people.map((u) => ({ name: u.displayName, net: toPaise(sum(all.filter((e) => e.userId === u.id && e.date.startsWith(m)))) })));
    const top = rows.filter(isWin);
    return { month: m, complete: m < thisMonth, champions: top.map((t) => t.name), net: fromPaise(top[0]?.net ?? 0) };
  });
  return { hist, members, best, months, all };
}
