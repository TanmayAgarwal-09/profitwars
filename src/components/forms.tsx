"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import type { Entry } from "@/lib/competition";
import { fromPaise, inr, toPaise } from "@/lib/logic";
import { niceDate } from "@/lib/themes";
import { send } from "./client";

type Cat = { id: number; name: string };

function useAction() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<unknown>, done = "") {
    setBusy(true); setMsg("");
    try { await fn(); setMsg(done); router.refresh(); return true; }
    catch (e) { setMsg((e as Error).message); return false; }
    finally { setBusy(false); }
  }
  return { run, busy, router, note: msg && <p role="status" className="text-sm text-[var(--b)]">{msg}</p> };
}

export function EntryForm({ entry, cats, today, earliest }: { entry?: Entry; cats: Cat[]; today: string; earliest: string }) {
  const { run, busy, router, note } = useAction();
  const [list, setList] = useState(cats);
  const [custom, setCustom] = useState("");
  const [f, setF] = useState({
    name: entry?.name ?? "", description: entry?.description ?? "", notes: entry?.notes ?? "", categoryId: String(entry?.categoryId ?? ""),
    date: entry?.date ?? today, revenue: String(entry?.revenue ?? ""), expenses: String(entry?.expenses ?? "0"),
  });
  const field = (k: keyof typeof f) => ({ className: "input mt-1", value: f[k], onChange: (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value })) });
  const net = fromPaise(toPaise(f.revenue) - toPaise(f.expenses));
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await run(() => send(entry ? `/api/entries/${entry.id}` : "/api/entries", entry ? "PUT" : "POST", f))) router.push("/records");
  }
  return (
    <form onSubmit={submit} className="glass grid gap-4 p-5 sm:grid-cols-2">
      <label className="text-sm sm:col-span-2">Task / activity name<input {...field("name")} required maxLength={120} /></label>
      <label className="text-sm sm:col-span-2">Description<textarea {...field("description")} rows={2} maxLength={2000} /></label>
      <label className="text-sm">Category
        <select {...field("categoryId")} required><option value="">Choose…</option>{list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </label>
      <div className="text-sm">Or add your own
        <div className="mt-1 flex gap-2">
          <input className="input" value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={40} aria-label="New category name" />
          <button type="button" className="ghost" onClick={() => custom.trim() && run(async () => {
            const c = await send("/api/categories", "POST", { name: custom });
            setList((l) => l.some((x) => x.id === c.id) ? l : [...l, c]); setF((s) => ({ ...s, categoryId: String(c.id) })); setCustom("");
          })}>Add</button>
        </div>
      </div>
      <label className="text-sm">Date of activity<input type="date" min={earliest} max={today} required {...field("date")} /></label>
      <span className="hidden sm:block" />
      <label className="text-sm">Revenue (₹)<input type="number" inputMode="decimal" min="0" step="0.01" required {...field("revenue")} /></label>
      <label className="text-sm">Expenses (₹)<input type="number" inputMode="decimal" min="0" step="0.01" required {...field("expenses")} /></label>
      <div className="glass p-3 sm:col-span-2">Net profit (calculated)<output className={`display block text-3xl font-bold ${net < 0 ? "text-red-400" : "text-emerald-400"}`}>{inr(net)}</output></div>
      <label className="text-sm sm:col-span-2">Notes (optional)<textarea {...field("notes")} rows={2} maxLength={2000} /></label>
      <div className="flex items-center gap-3 sm:col-span-2"><button className="btn" disabled={busy}>{entry ? "Save changes" : "Add record"}</button><Link href="/records" className="ghost">Cancel</Link>{note}</div>
    </form>
  );
}

export function Records({ rows, earliest }: { rows: Entry[]; earliest: string }) {
  const { run, note } = useAction();
  const [q, setQ] = useState(""); const [cat, setCat] = useState(""); const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [sort, setSort] = useState("date-desc");
  const shown = rows.filter((e) => (!q || `${e.name} ${e.description} ${e.notes}`.toLowerCase().includes(q.toLowerCase())) && (!cat || e.category === cat) && (!from || e.date >= from) && (!to || e.date <= to))
    .sort((a, b) => {
      const [k, d] = sort.split("-") as ["date" | "net" | "revenue" | "name", string];
      const v = typeof a[k] === "number" ? (a[k] as number) - (b[k] as number) : String(a[k]).localeCompare(String(b[k]));
      return d === "asc" ? v : -v;
    });
  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-5">
        <input className="input" placeholder="Search" aria-label="Search records" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{[...new Set(rows.map((r) => r.category))].map((c) => <option key={c}>{c}</option>)}</select>
        <input className="input" type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input className="input" type="date" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} />
        <select className="input" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="date-desc">Newest first</option><option value="date-asc">Oldest first</option><option value="net-desc">Highest profit</option>
          <option value="net-asc">Lowest profit</option><option value="revenue-desc">Highest revenue</option><option value="name-asc">Name A–Z</option>
        </select>
      </div>
      <p className="text-sm text-white/60">{shown.length} record(s) · total {inr(fromPaise(shown.reduce((a, e) => a + toPaise(e.net), 0)))}</p>
      {note}
      {shown.length === 0 && <p className="glass p-8 text-center text-white/60">No records here. Add your first profit entry to join this week’s battle.</p>}
      {shown.map((e) => (
        <article key={e.id} className="glass lift flex flex-wrap items-center gap-3 p-4">
          <div className="min-w-48 flex-1">
            <h3 className="font-semibold">{e.name} {e.updatedAt !== e.createdAt && <span className="ml-1 rounded bg-amber-500/20 px-1.5 text-xs text-amber-300" title={new Date(e.updatedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}>edited</span>}</h3>
            <p className="text-xs text-white/55">{niceDate(e.date)} · {e.category}{e.description && ` · ${e.description}`}</p>
            {e.notes && <p className="text-xs text-white/40">{e.notes}</p>}
          </div>
          <div className="text-right text-xs text-white/55">Revenue {inr(e.revenue)}<br />Expenses {inr(e.expenses)}</div>
          <div className={`display w-28 text-right text-xl font-bold ${e.net < 0 ? "text-red-400" : "text-emerald-400"}`}>{inr(e.net)}</div>
          {e.date >= earliest ? <div className="flex gap-2">
            <Link href={`/records/${e.id}/edit`} className="ghost">Edit</Link>
            <button className="ghost" onClick={() => confirm(`Delete “${e.name}”?`) && run(() => send(`/api/entries/${e.id}`, "DELETE"), "Record deleted")}>Delete</button>
          </div> : <span className="text-xs text-white/40">🔒 Week closed</span>}
        </article>
      ))}
    </div>
  );
}

export function GoalForm({ goal }: { goal: number | null }) {
  const { run, busy, note } = useAction();
  const [v, setV] = useState(String(goal ?? ""));
  return (
    <form className="mt-3 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); run(() => send("/api/goal", "POST", { goal: v || 0 }), "Target saved"); }}>
      <input className="input !w-40" type="number" min="0" step="1" value={v} onChange={(e) => setV(e.target.value)} placeholder="Weekly target ₹" aria-label="Weekly target in rupees" />
      <button className="ghost" disabled={busy}>Set target</button>{note}
    </form>
  );
}

export function PasswordForm({ temporary }: { temporary: boolean }) {
  const { run, busy, router, note } = useAction();
  const [f, setF] = useState({ current: "", next: "", again: "" });
  const input = (k: keyof typeof f, label: string, auto: string) => <label className="block text-sm">{label}<input className="input mt-1" type="password" autoComplete={auto} required value={f[k]} onChange={(e) => setF((s) => ({ ...s, [k]: e.target.value }))} /></label>;
  return (
    <form className="glass max-w-md space-y-4 p-5" onSubmit={async (e) => {
      e.preventDefault();
      const ok = await run(async () => { if (f.next !== f.again) throw new Error("New passwords do not match"); await send("/api/password", "POST", f); }, "Password changed. Other devices were logged out.");
      if (ok) { setF({ current: "", next: "", again: "" }); if (temporary) router.push("/dashboard"); }
    }}>
      {input("current", "Current password", "current-password")}
      {input("next", "New password (8+ characters)", "new-password")}
      {input("again", "Repeat new password", "new-password")}
      <button className="btn" disabled={busy}>Change password</button>{note}
    </form>
  );
}

/** Small admin helper: a button that posts one admin action. */
export function AdminButton({ body, children, ask, askReason }: { body: Record<string, unknown>; children: ReactNode; ask?: string; askReason?: boolean }) {
  const { run, busy, note } = useAction();
  return (
    <span>
      <button className="ghost" disabled={busy} onClick={() => {
        if (ask && !confirm(ask)) return;
        const reason = askReason ? prompt("Reason for removing this record?") : undefined;
        if (reason === null) return;
        run(async () => {
          const d = await send("/api/admin", "POST", { ...body, reason });
          if (d.password) alert(`Temporary password (shown once): ${d.password}`);
        });
      }}>{children}</button>{note}
    </span>
  );
}

export function AdminForm({ action, fields, extra = {}, submit }: {
  action: string; submit: string; extra?: Record<string, unknown>;
  fields: { name: string; label: string; type: "text" | "number" | "checkbox" | "day"; value: string | number | boolean }[];
}) {
  const { run, busy, note } = useAction();
  const [v, setV] = useState(Object.fromEntries(fields.map((f) => [f.name, f.value])));
  return (
    <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); run(() => send("/api/admin", "POST", { action, ...extra, ...v }), "Saved"); }}>
      {fields.map((f) => (
        <label key={f.name} className="text-xs text-white/70">{f.label}
          {f.type === "checkbox" ? <input type="checkbox" className="ml-2 size-4 align-middle" checked={!!v[f.name]} onChange={(e) => setV((s) => ({ ...s, [f.name]: e.target.checked }))} />
          : f.type === "day" ? <select className="input mt-1" value={String(v[f.name])} onChange={(e) => setV((s) => ({ ...s, [f.name]: Number(e.target.value) }))}>{["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
          : <input className="input mt-1" type={f.type} value={String(v[f.name])} onChange={(e) => setV((s) => ({ ...s, [f.name]: f.type === "number" ? Number(e.target.value) : e.target.value }))} />}
        </label>
      ))}
      <button className="ghost" disabled={busy}>{submit}</button>{note}
    </form>
  );
}
