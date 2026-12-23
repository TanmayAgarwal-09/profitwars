import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { period, userEntries } from "@/lib/competition";
import { Records } from "@/components/forms";

export default async function Page() {
  const u = await requireUser();
  const p = await period();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="display text-4xl font-bold">My profit records</h1>
        <div className="flex gap-2"><a className="ghost" href="/api/export?type=mine">Download CSV</a><Link className="btn" href="/records/new">+ New entry</Link></div>
      </div>
      <Records rows={await userEntries(u.id)} earliest={p.earliest} />
    </div>
  );
}
