import { asc, desc, isNull } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getSettings, history, userEntries } from "@/lib/competition";
import { db } from "@/lib/db";
import { audit, categories, users } from "@/lib/schema";
import { inr } from "@/lib/logic";
import { niceDate } from "@/lib/themes";
import { AdminButton, AdminForm } from "@/components/forms";

type Snap = { name?: string; net?: number; date?: string; reason?: string } | null;
const show = (s: unknown) => { const x = s as Snap; return x?.name ? `${x.name}: ${inr(x.net ?? 0)} on ${x.date}${x.reason ? ` (${x.reason})` : ""}` : ""; };
const when = (d: Date, tz: string) => d.toLocaleString("en-IN", { timeZone: tz, dateStyle: "medium", timeStyle: "short" });

export default async function Admin({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  await requireUser({ admin: true });
  const everything = !!(await searchParams).all;
  const s = await getSettings();
  const weeks = (await history()).reverse();
  const [people, cats, logs, records] = await Promise.all([
    db.select().from(users).orderBy(asc(users.id)),
    db.select().from(categories).where(isNull(categories.ownerId)).orderBy(asc(categories.id)),
    db.select().from(audit).orderBy(desc(audit.id)).limit(200),
    userEntries(),
  ]);
  const name = (id: number | null) => people.find((p) => p.id === id)?.displayName ?? "–";
  const suspicious = logs.filter((l) => everything || (l.flags.length && !l.reviewedAt));
  return (
    <div className="space-y-6">
      <h1 className="display text-4xl font-bold">Admin and competition settings</h1>
      <section className="glass p-4">
        <h2 className="display mb-2 text-xl">{everything ? "Change log" : "Flagged changes to review"}</h2>
        <a className="ghost" href={everything ? "/admin" : "/admin?all=1"}>{everything ? "Show flagged only" : "Show full change log"}</a>
        {!suspicious.length && <p className="mt-2 text-sm text-white/50">Nothing waiting for review.</p>}
        {suspicious.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center gap-2 border-t border-white/10 py-2 text-sm">
            <div className="min-w-60 flex-1"><b>{name(l.actorId)}</b> {l.action} {l.flags.map((f) => <span key={f} className="ml-1 rounded bg-amber-500/20 px-1.5 text-xs text-amber-300">{f}</span>)}
              <div className="text-xs text-white/55">{when(l.createdAt, s.timezone)}{l.before && l.action !== "create" ? ` · before: ${show(l.before)}` : ""}{l.after ? ` · after: ${show(l.after)}` : ""}</div></div>
            {l.flags.length > 0 && !l.reviewedAt && <AdminButton body={{ action: "review", id: l.id }}>Mark reviewed</AdminButton>}
          </div>
        ))}
      </section>
      <section className="glass space-y-3 p-4">
        <h2 className="display text-xl">Competition settings</h2>
        <AdminForm action="settings" submit="Save settings" fields={[
          { name: "startDay", label: "Week starts on", type: "day", value: s.startDay },
          { name: "timezone", label: "Timezone", type: "text", value: s.timezone },
          { name: "graceHours", label: "Hours before a week locks", type: "number", value: s.graceHours },
          { name: "publicAmounts", label: "Show amounts to visitors", type: "checkbox", value: s.publicAmounts },
        ]} />
        <p className="text-xs text-white/50">Changing the start day gives one shorter transition week. Closed weeks never change.</p>
      </section>
      <section className="glass space-y-3 p-4">
        <h2 className="display text-xl">Users</h2>
        {people.map((p) => (
          <div key={p.id} className="flex flex-wrap items-end gap-3 border-t border-white/10 pt-3">
            <span className="w-24 text-sm">{p.username}<div className="text-xs text-white/50">{p.role}{p.mustChangePassword && " · temp password"}</div></span>
            <AdminForm action="user" submit="Save" extra={{ id: p.id }} fields={[{ name: "displayName", label: "Display name", type: "text", value: p.displayName }, { name: "active", label: "Active", type: "checkbox", value: p.active }]} />
            <AdminButton body={{ action: "reset", id: p.id }} ask={`Reset ${p.username}'s password and log them out?`}>Reset password</AdminButton>
          </div>
        ))}
      </section>
      <section className="glass space-y-3 p-4">
        <h2 className="display text-xl">Shared categories</h2>
        {cats.map((c) => <div key={c.id} className="flex flex-wrap items-end gap-2"><AdminForm action="category-rename" extra={{ id: c.id }} submit="Rename" fields={[{ name: "name", label: "Name", type: "text", value: c.name }]} /><AdminButton body={{ action: "category-delete", id: c.id }} ask={`Delete ${c.name}?`}>Delete</AdminButton></div>)}
        <AdminForm action="category-add" submit="Add category" fields={[{ name: "name", label: "New category", type: "text", value: "" }]} />
      </section>
      <section className="glass p-4">
        <h2 className="display mb-2 text-xl">Weeks and exports</h2>
        <div className="mb-3 flex flex-wrap gap-2"><a className="ghost" href="/api/export?type=all">All records (CSV)</a><a className="ghost" href="/api/export?type=results">Weekly results (CSV)</a><a className="ghost" href="/api/export?type=backup">Full export (JSON)</a><a className="ghost" href="/stats">All-time statistics</a></div>
        {weeks.map((w) => <div key={w.id} className="flex items-center justify-between border-t border-white/10 py-2 text-sm">{niceDate(w.startDate)} – {niceDate(w.endDate)}<AdminButton body={{ action: "archive", id: w.id, archived: !w.archived }}>{w.archived ? "Unarchive" : "Archive"}</AdminButton></div>)}
      </section>
      <section className="glass overflow-x-auto p-4">
        <h2 className="display mb-2 text-xl">All profit records ({records.length})</h2>
        <table className="w-full text-sm whitespace-nowrap"><tbody>{records.slice(0, 200).map((e) => <tr key={e.id} className="border-t border-white/10"><td className="py-1.5 pr-3">{e.owner}</td><td className="pr-3">{niceDate(e.date)}</td><td className="pr-3">{e.name}{e.updatedAt !== e.createdAt && " (edited)"}</td><td className="pr-3 text-right">{inr(e.net)}</td><td><AdminButton body={{ action: "remove-entry", id: e.id }} askReason>Remove</AdminButton></td></tr>)}</tbody></table>
      </section>
    </div>
  );
}
