import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { history, leaderboard, period, userEntries, type Entry } from "@/lib/competition";
import { addDays, fromPaise, inr, isWin, longestStreak, toPaise, weekStartFor } from "@/lib/logic";
import { THEMES, niceDate } from "@/lib/themes";
import { Emblem } from "@/components/emblem";
import { Chart } from "@/components/charts";
import { GoalForm } from "@/components/forms";

const sum = (xs: Entry[]) => fromPaise(xs.reduce((a, e) => a + toPaise(e.net), 0));
const group = (xs: Entry[], key: (e: Entry) => string) => [...new Set(xs.map(key))].map((k) => ({ k, v: sum(xs.filter((e) => key(e) === k)) })).sort((a, b) => b.v - a.v);

export default async function Dashboard() {
  const u = await requireUser();
  const t = THEMES[u.theme];
  const [p, board, mine, hist] = await Promise.all([period(), leaderboard(true), userEntries(u.id), history()]);
  const week = mine.filter((e) => e.date >= p.start && e.date <= p.end);
  const me = board.rows.find((r) => r.id === u.id)!;
  const total = sum(mine), weekNet = sum(week), goal = u.weeklyGoal ? Number(u.weeklyGoal) : null;
  const wins = hist.map((w) => w.results.some((r) => r.userId === u.id && isWin(r)));
  const streak = longestStreak(wins);
  const days = new Set(mine.map((e) => e.date));
  let dayStreak = 0;
  for (let d = days.has(p.today) ? p.today : addDays(p.today, -1); days.has(d); d = addDays(d, -1)) dayStreak++;
  const bestDay = group(mine, (e) => e.date)[0], bestCat = group(mine, (e) => e.category)[0];
  const weekly = Array.from({ length: 8 }, (_, i) => {
    const s = addDays(weekStartFor(p.today, p.settings.startDay), -7 * (7 - i));
    return { label: niceDate(s).slice(0, -5), Profit: sum(mine.filter((e) => e.date >= s && e.date <= addDays(s, 6))) };
  });
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(p.today.slice(0, 7) + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() - (5 - i));
    const m = d.toISOString().slice(0, 7);
    return { label: d.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }), Profit: sum(mine.filter((e) => e.date.startsWith(m))) };
  });
  const badges = [
    ["🚀", "First profit", mine.some((e) => e.net > 0)], ["🔟", "Ten tasks", mine.length >= 10], ["💰", "₹10,000 club", total >= 10000],
    ["💎", "Lakh legend", total >= 100000], ["🏆", "Champion", wins.some(Boolean)], ["🔥", "Hat-trick", streak.best >= 3], ["🎯", "Target smashed", !!goal && weekNet >= goal],
  ] as const;
  const stats = [
    ["This week", inr(weekNet)], ["This month", inr(sum(mine.filter((e) => e.date.startsWith(p.today.slice(0, 7)))))], ["Overall", inr(total)],
    ["Completed tasks", mine.length], ["Average per task", inr(mine.length ? fromPaise(Math.round(toPaise(total) / mine.length)) : 0)],
    ["Best single task", inr(mine.length ? Math.max(...mine.map((e) => e.net)) : 0)],
    ["Current rank", `#${me.rank}`], ["Previous week’s rank", me.previousRank ? `#${me.previousRank}` : "–"],
    ["Gap to leader", me.rank === 1 ? "You lead" : inr(me.behind ?? 0)],
    ["Best earning day", bestDay ? `${niceDate(bestDay.k)} · ${inr(bestDay.v)}` : "–"],
    ["Top category", bestCat ? `${bestCat.k} · ${inr(bestCat.v)}` : "–"],
    ["Streaks", `${streak.current} win${streak.current === 1 ? "" : "s"} · ${dayStreak} day${dayStreak === 1 ? "" : "s"}`],
  ];
  const core = (
    <div className="glass flex flex-col items-center p-6 text-center">
      <Emblem theme={u.theme} size={190} />
      <div className="mt-3 text-sm text-white/60">This week’s net profit</div>
      <div className="display text-5xl font-bold text-[var(--b)]">{inr(weekNet)}</div>
      {goal ? <div className="mt-3 w-full max-w-xs">
        <div className="h-2 rounded bg-white/10"><div className="h-full rounded bg-[var(--a)]" style={{ width: `${Math.min(100, Math.max(0, (weekNet / goal) * 100))}%` }} /></div>
        <div className="mt-1 text-xs text-white/60">{Math.max(0, Math.round((weekNet / goal) * 100))}% of {inr(goal)} target</div>
      </div> : null}
      <GoalForm goal={goal} />
    </div>
  );
  const cards = (
    <div className={`grid grid-cols-2 gap-3 ${u.theme === "verse" || u.theme === "cap" ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
      {stats.map(([k, v]) => <div key={k} className="glass lift p-4"><div className="text-xs text-white/55">{k}</div><div className="display mt-1 text-xl font-bold break-words">{v}</div></div>)}
    </div>
  );
  // Layout differs per hero; the data and functions are identical.
  const layout = {
    iron: <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">{core}{cards}</div>,
    thor: <div className="space-y-4">{core}{cards}</div>,
    cap: <div className="space-y-4">{cards}<div className="grid gap-4 md:grid-cols-[1fr_2fr]">{core}<Chart title="Mission report: last 8 weeks" data={weekly} series={[{ key: "Profit", color: t.c }]} /></div></div>,
    spider: <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">{cards}{core}</div>,
    verse: <div className="space-y-4"><div className="grid gap-4 md:grid-cols-2">{core}<Chart title="Across the weeks" type="line" data={weekly} series={[{ key: "Profit", color: "#22e6ff" }]} /></div>{cards}</div>,
  }[u.theme];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm text-[var(--a)]">{t.role} · {u.displayName}</p><h1 className="display text-4xl font-bold sm:text-5xl">{t.title}</h1><p className="text-white/60">{t.motto}</p></div>
        <Link href="/records/new" className="btn">+ New profit entry</Link>
      </div>
      {layout}
      <div className="grid gap-4 md:grid-cols-2">
        <Chart title="Weekly performance" type={u.theme === "thor" ? "line" : "bar"} data={weekly} series={[{ key: "Profit", color: t.c }]} />
        <Chart title="Monthly performance" data={monthly} series={[{ key: "Profit", color: t.c }]} />
        <section className="glass p-4">
          <h2 className="display mb-2 text-sm text-white/70">Recent activity</h2>
          {mine.slice(0, 6).map((e) => <div key={e.id} className="flex justify-between border-b border-white/5 py-2 text-sm"><span>{e.name}<span className="ml-2 text-xs text-white/40">{niceDate(e.date)}</span></span><b>{inr(e.net)}</b></div>)}
          {!mine.length && <p className="text-sm text-white/50">Nothing logged yet.</p>}
        </section>
        <section className="glass p-4">
          <h2 className="display mb-2 text-sm text-white/70">Achievements</h2>
          <div className="flex flex-wrap gap-2">{badges.map(([icon, label, got]) => <span key={label} className={`rounded-full border px-3 py-1 text-sm ${got ? "border-[var(--b)]" : "border-white/10 opacity-35 grayscale"}`}>{icon} {label}<span className="sr-only">{got ? " earned" : " locked"}</span></span>)}</div>
        </section>
      </div>
    </div>
  );
}
