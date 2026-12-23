import { requireUser } from "@/lib/auth";
import { allTime } from "@/lib/competition";
import { inr } from "@/lib/logic";
import { THEMES, niceDate } from "@/lib/themes";
import { Emblem } from "@/components/emblem";

export default async function Page() {
  await requireUser();
  const { members, best, months } = await allTime();
  return (
    <div className="space-y-6">
      <h1 className="display text-4xl font-bold">Hall of Fame</h1>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="glass gold p-5"><div className="text-sm text-white/60">Best individual week</div>{best ? <><div className="display text-3xl">{best.name} · {inr(best.net)}</div><div className="text-sm">{niceDate(best.start)} – {niceDate(best.end)}</div></> : <div className="display text-2xl">Still up for grabs</div>}</div>
        <div className="glass p-5"><div className="text-sm text-white/60">Longest winning streak</div>{(() => { const m = [...members].sort((a, b) => b.streak - a.streak)[0]; return m?.streak ? <div className="display text-3xl">{members.filter((x) => x.streak === m.streak).map((x) => x.name).join(" & ")} · {m.streak} week(s)</div> : <div className="display text-2xl">No streaks yet</div>; })()}</div>
      </div>
      <h2 className="display text-2xl">All-time champions</h2>
      <ol className="space-y-2">{members.map((m, i) => <li key={m.id} className="glass flex items-center gap-3 p-3"><span className="display w-8 text-xl">#{i + 1}</span><Emblem theme={m.theme} size={40} /><div className="flex-1">{m.name}<div className="text-xs text-white/50">{THEMES[m.theme].role} · best streak {m.streak}</div></div><div className="text-right"><b>{m.wins} win(s)</b><div className="text-xs text-white/60">{inr(m.total)} total</div></div></li>)}</ol>
      <h2 className="display text-2xl">Monthly champions</h2>
      <div className="grid gap-3 sm:grid-cols-3">{months.map((m) => <div key={m.month} className="glass p-4"><div className="text-xs text-white/55">{new Date(m.month + "-01").toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}{!m.complete && " · in progress"}</div><div className="display text-xl">{m.champions.join(" & ") || "–"}</div><div className="text-sm">{inr(m.net)}</div></div>)}</div>
    </div>
  );
}
