import { requireUser } from "@/lib/auth";
import { period } from "@/lib/competition";
import { categoriesFor } from "@/lib/cats";
import { EntryForm } from "@/components/forms";

export default async function Page() {
  const u = await requireUser();
  const p = await period();
  return <div className="mx-auto max-w-2xl"><h1 className="display mb-4 text-4xl font-bold">New profit entry</h1><EntryForm cats={await categoriesFor(u.id)} today={p.today} earliest={p.earliest} /></div>;
}
