import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { period, userEntries } from "@/lib/competition";
import { categoriesFor } from "@/lib/cats";
import { EntryForm } from "@/components/forms";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const id = Number((await params).id);
  const p = await period();
  const entry = (await userEntries(u.id)).find((e) => e.id === id); // only ever the viewer's own
  if (!entry || entry.date < p.earliest) notFound();
  return <div className="mx-auto max-w-2xl"><h1 className="display mb-4 text-4xl font-bold">Edit profit entry</h1><EntryForm entry={entry} cats={await categoriesFor(u.id)} today={p.today} earliest={p.earliest} /></div>;
}
