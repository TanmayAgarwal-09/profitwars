import { requireUser } from "@/lib/auth";
import { history } from "@/lib/competition";
import { fromPaise, inr, isWin, toPaise } from "@/lib/logic";
import { niceDate } from "@/lib/themes";

export default async function Page({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  await requireUser();
  const all = !!(await searchParams).archived;
  const weeks = (await history(all)).reverse();
  return (
    <div className="space-y-4">
      <h1 className="display text-4xl font-bold">Weekly competition history</h1>
      <a className="ghost" href={all ? "/history" : "/history?archived=1"}>{all ? "Hide archived weeks" : "Show archived weeks"}</a>
      {!weeks.length && <p className="glass p-8 text-center text-white/60">No week has finished yet. The first results appear after the current week closes.</p>}
      {weeks.map((w) => {
        const champs = w.results.filter(isWin);
        const second = w.results[1];
        return (
          <section key={w.id} className="glass p-4">
            <h2 className="display text-xl">{niceDate(w.startDate)} – {niceDate(w.endDate)}{w.archived && " (archived)"}</h2>
            <p className="mb-2 text-sm text-[#f5c542]">{champs.length ? `🏆 ${champs.map((c) => c.name).join(" & ")}${champs.length === 1 && second ? ` won by ${inr(fromPaise(toPaise(champs[0].net) - toPaise(second.net)))}` : " tied for first"}` : "No champion: nobody made a profit"}</p>
            <table className="w-full text-sm"><tbody>{w.results.map((r) => <tr key={r.userId} className="border-t border-white/10"><td className="w-12 py-1.5">{r.net > 0 && r.rank <= 3 ? ["🥇", "🥈", "🥉"][r.rank - 1] : `#${r.rank}`}</td><td>{r.name}</td><td className="text-white/50">{r.tasks} tasks</td><td className="text-right font-semibold">{inr(r.net)}</td></tr>)}</tbody></table>
          </section>
        );
      })}
    </div>
  );
}
