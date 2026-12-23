// Pure competition maths. Money is handled in integer paise to avoid float drift.
export const toPaise = (v: string | number | null | undefined) => Math.round(Number(v ?? 0) * 100);
export const fromPaise = (p: number) => p / 100;
export const inr = (rupees: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2, maximumFractionDigits: 2 }).format(rupees);

export const addDays = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
export const weekday = (d: string) => new Date(d + "T00:00:00Z").getUTCDay();

/** Calendar date in a timezone, optionally shifted back by some hours (used for the grace period). */
export function dateIn(tz: string, now = new Date(), minusHours = 0) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(new Date(now.getTime() - minusHours * 3600000));
}
/** Last day of the week beginning at `start`: the day before the next start day. */
export function weekEnd(start: string, startDay: number) {
  let d = start;
  while (weekday(addDays(d, 1)) !== startDay) d = addDays(d, 1);
  return d;
}
export function weekStartFor(date: string, startDay: number) {
  return addDays(date, -((weekday(date) - startDay + 7) % 7));
}
/** Standard competition ranking: ties share a rank (1,1,3). */
export function rank<T extends { net: number }>(rows: T[]) {
  const s = [...rows].sort((a, b) => b.net - a.net);
  return s.map((r) => ({ ...r, rank: s.findIndex((x) => x.net === r.net) + 1 }));
}
export const isWin = (r: { rank: number; net: number }) => r.rank === 1 && r.net > 0;

export function longestStreak(wins: boolean[]) {
  let best = 0, cur = 0;
  for (const w of wins) { cur = w ? cur + 1 : 0; best = Math.max(best, cur); }
  return { best, current: cur };
}
export function flagsFor(before: { net: number } | null, after: { net: number; date: string } | null, today: string) {
  const f: string[] = [];
  if (after && after.net >= 50000) f.push("large amount");
  if (after && !before && after.date < addDays(today, -2)) f.push("backdated");
  if (before && after) {
    const up = after.net - before.net;
    if (up >= 5000 || (up >= 500 && up > Math.abs(before.net) * 0.5)) f.push("profit increased");
  }
  if (before && !after) f.push("deleted");
  return f;
}
export const csvCell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; // block spreadsheet formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const csv = (rows: unknown[][]) => "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
