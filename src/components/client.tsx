"use client";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import type { Board } from "@/lib/competition";
import { inr } from "@/lib/logic";
import { THEMES, niceDate } from "@/lib/themes";
import { Emblem } from "./emblem";

export async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data;
}

export function Nav({ user }: { user: { name: string; admin: boolean } | null }) {
  const path = usePathname();
  const router = useRouter();
  const links = [["/leaderboard", "Leaderboard"], ...(user ? [["/dashboard", "Dashboard"], ["/records", "My records"], ["/history", "History"], ["/hall-of-fame", "Hall of Fame"], ["/stats", "All-time"], ["/settings", "Settings"]] : []), ...(user?.admin ? [["/admin", "Admin"]] : [])];
  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-black/70 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center gap-4 overflow-x-auto px-4 py-3 text-sm whitespace-nowrap">
        <Link href="/" className="display text-lg font-bold text-[var(--b)]">Profit Wars</Link>
        {links.map(([href, label]) => <Link key={href} href={href} className={path.startsWith(href) ? "text-white underline decoration-[var(--a)] decoration-2 underline-offset-8" : "text-white/60 hover:text-white"}>{label}</Link>)}
        <span className="ml-auto" />
        {user
          ? <button className="ghost" onClick={async () => { await send("/api/logout", "POST"); router.push("/"); router.refresh(); }}>Log out {user.name}</button>
          : <Link href="/login" className="btn">Log in</Link>}
      </nav>
    </header>
  );
}

export function LoginForm({ names, initial }: { names: string[]; initial: string }) {
  const router = useRouter();
  const [username, setU] = useState(initial);
  const [password, setP] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try { const d = await send("/api/login", "POST", { username, password }); router.push(d.next); router.refresh(); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="glass space-y-4 p-6">
      <label className="block text-sm">Username
        <input className="input mt-1" list="names" value={username} onChange={(e) => setU(e.target.value)} autoComplete="username" required />
        <datalist id="names">{names.map((n) => <option key={n} value={n} />)}</datalist>
      </label>
      <label className="block text-sm">Password
        <input className="input mt-1" type="password" value={password} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required />
      </label>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <button className="btn w-full" disabled={busy}>{busy ? "Verifying…" : "Enter headquarters"}</button>
    </form>
  );
}

export function LiveBoard({ initial, compact = false }: { initial: Board; compact?: boolean }) {
  const [b, setB] = useState(initial);
  useEffect(() => {
    const t = setInterval(async () => {
      if (document.hidden) return;
      try { setB(await send("/api/leaderboard", "GET")); } catch {}
    }, 10000);
    return () => clearInterval(t);
  }, []);
  const champs = b.rows.filter((r) => r.champion).map((r) => r.id).join();
  useEffect(() => {
    if (champs && !compact && !matchMedia("(prefers-reduced-motion: reduce)").matches) confetti({ particleCount: 140, spread: 90, origin: { y: 0.3 }, colors: ["#f5c542", "#ff3b4e", "#38bdf8"] });
  }, [champs, compact]);
  return (
    <div>
      <p className="mb-3 text-sm text-white/60">Week {niceDate(b.start)} to {niceDate(b.end)}{b.total !== null && <> · Combined profit <b className="text-white">{inr(b.total)}</b></>} · updates live</p>
      <ol className="space-y-3">
        {b.rows.map((r) => {
          const medal = r.net !== null && r.net <= 0 ? "" : r.tasks === 0 ? "" : r.rank === 1 ? "gold" : r.rank === 2 ? "silver" : r.rank === 3 ? "bronze" : "";
          return (
            <motion.li layout key={r.id} transition={{ type: "spring", stiffness: 200, damping: 25 }} className={`glass ${medal} ${compact ? "p-3" : "p-4"}`}>
              {r.champion && !compact && <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 1.8 }} className="display mb-2 w-fit text-xl font-bold text-[#f5c542]">🏆 Weekly Champion</motion.div>}
              <div className="flex items-center gap-3">
                <span className="display w-9 text-2xl font-bold">#{r.rank}</span>
                <Emblem theme={r.theme} size={compact ? 32 : 46} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{r.name} {compact && r.champion && "🏆"}</div>
                  <div className="text-xs text-white/55">{THEMES[r.theme].role} · {r.tasks} task{r.tasks === 1 ? "" : "s"}</div>
                </div>
                <div className="text-right">
                  <div className="display text-xl font-bold">{r.net === null ? "Private" : inr(r.net)}</div>
                  {r.behind !== null && <div className="text-xs text-white/55">{r.rank === 1 ? "Leading" : `${inr(r.behind)} behind`}</div>}
                </div>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded bg-white/10" role="progressbar" aria-valuenow={r.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${r.name} progress`}>
                <motion.div className="h-full" style={{ background: THEMES[r.theme].c }} initial={{ width: 0 }} animate={{ width: `${r.progress}%` }} />
              </div>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
