"use client";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { inr } from "@/lib/logic";

const short = (v: number) => "₹" + new Intl.NumberFormat("en-IN", { notation: "compact" }).format(v);
type Series = { key: string; color: string };

export function Chart({ data, series, type = "bar", title }: { data: Record<string, string | number>[]; series: Series[]; type?: "bar" | "line"; title: string }) {
  const C = type === "bar" ? BarChart : LineChart;
  return (
    <figure className="glass p-4">
      <figcaption className="display mb-3 text-sm text-white/70">{title}</figcaption>
      {data.length === 0 ? <p className="py-12 text-center text-sm text-white/50">No data yet.</p> : (
        <ResponsiveContainer width="100%" height={240}>
          <C data={data}>
            <CartesianGrid stroke="rgba(255,255,255,.08)" vertical={false} />
            <XAxis dataKey="label" stroke="#8b90a0" fontSize={11} />
            <YAxis stroke="#8b90a0" fontSize={11} tickFormatter={short} width={52} />
            <Tooltip formatter={(v) => inr(Number(v))} contentStyle={{ background: "#11131b", border: "1px solid #333" }} cursor={{ fill: "rgba(255,255,255,.05)" }} />
            {series.length > 1 && <Legend />}
            {series.map((s) => type === "bar"
              ? <Bar key={s.key} dataKey={s.key} fill={s.color} radius={[4, 4, 0, 0]} />
              : <Line key={s.key} dataKey={s.key} stroke={s.color} strokeWidth={2} dot={{ r: 3 }} />)}
          </C>
        </ResponsiveContainer>
      )}
    </figure>
  );
}
