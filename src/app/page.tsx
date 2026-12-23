import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { currentUser } from "@/lib/auth";
import { leaderboard } from "@/lib/competition";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { inr } from "@/lib/logic";
import { THEMES, niceDate } from "@/lib/themes";
import { Emblem } from "@/components/emblem";
import { LiveBoard } from "@/components/client";

export default async function Home() {
  const me = await currentUser();
  const board = await leaderboard(!!me && !me.mustChangePassword);
  const people = await db.select().from(users).where(eq(users.active, true)).orderBy(asc(users.id));
  const prev = board.previous;
  return (
    <div className="space-y-10">
      <section className="py-10 text-center">
        <p className="text-sm text-[var(--b)]">Five heroes. One week. Every rupee counts.</p>
        <h1 className="display mt-2 bg-gradient-to-b from-white via-white to-[var(--a)] bg-clip-text text-5xl font-bold text-transparent sm:text-7xl">Marvel Profit Wars</h1>
        <p className="mx-auto mt-3 max-w-xl text-white/70">Headquarters is online. Log your hustle, climb the board and claim the champion’s title before the week closes.</p>
      </section>
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="glass p-5"><div className="text-sm text-white/60">Current competition week</div><div className="display text-xl">{niceDate(board.start)} – {niceDate(board.end)}</div></div>
        <div className="glass p-5"><div className="text-sm text-white/60">Combined profit this week</div><div className="display text-3xl">{board.total === null ? "Members only" : inr(board.total)}</div></div>
        <div className="glass gold p-5"><div className="text-sm text-white/60">Last week’s winner</div><div className="display text-2xl text-[#f5c542]">{prev?.names.length ? `🏆 ${prev.names.join(" & ")}` : "Not decided yet"}</div>{prev?.net != null && <div className="text-sm">{inr(prev.net)}</div>}</div>
      </section>
      <section>
        <h2 className="display mb-4 text-2xl">{me ? "Your headquarters" : "Choose your hero to log in"}</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {people.map((p) => (
            <Link key={p.id} href={me ? "/dashboard" : `/login?u=${encodeURIComponent(p.username)}`} data-theme={p.theme} className="glass lift flex flex-col items-center p-5 text-center">
              <Emblem theme={p.theme} size={72} />
              <span className="display mt-3 text-xl font-bold">{p.displayName}</span>
              <span className="text-xs text-[var(--a)]">{THEMES[p.theme].role}</span>
            </Link>
          ))}
        </div>
      </section>
      <section><h2 className="display mb-2 text-2xl">Leaderboard preview</h2><LiveBoard initial={board} compact /></section>
    </div>
  );
}
