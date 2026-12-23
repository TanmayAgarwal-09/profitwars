import { requireUser } from "@/lib/auth";
import { allTime } from "@/lib/competition";
import { fromPaise, inr, toPaise } from "@/lib/logic";
import { THEMES, niceDate } from "@/lib/themes";
import { Chart } from "@/components/charts";

export default async function Page() {
  await requireUser();
  const { members, hist, all } = await allTime();
  const series = members.map((m) => ({ key: m.name, color: THEMES[m.theme].c }));
  const weekly = hist.slice(-12).map((w) => ({ label: niceDate(w.startDate).slice(0, -5), ...Object.fromEntries(w.results.map((r) => [r.name, r.net])) }));
  const cats = [...new Set(all.map((e) => e.category))].map((c) => ({ label: c, Profit: fromPaise(all.filter((e) => e.category === c).reduce((a, e) => a + toPaise(e.net), 0)) })).sort((a, b) => b.Profit - a.Profit);
  return (
    <div className="space-y-4">
      <h1 className="display text-4xl font-bold">All-time statistics</h1>
      <div className="glass p-5">Total cumulative profit of all members<div className="display text-4xl font-bold">{inr(fromPaise(all.reduce((a, e) => a + toPaise(e.net), 0)))}</div></div>
      <Chart title="Weekly comparison (completed weeks)" type="line" data={weekly} series={series} />
      <div className="grid gap-4 md:grid-cols-2">
        <Chart title="Cumulative profit by member" data={members.map((m) => ({ label: m.name, Profit: m.total }))} series={[{ key: "Profit", color: "#f5c542" }]} />
        <Chart title="Profit by category" data={cats} series={[{ key: "Profit", color: "#38bdf8" }]} />
      </div>
    </div>
  );
}
