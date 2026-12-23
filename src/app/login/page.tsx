import { redirect } from "next/navigation";
import { asc } from "drizzle-orm";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { LoginForm } from "@/components/client";
import { Emblem } from "@/components/emblem";

export default async function Login({ searchParams }: { searchParams: Promise<{ u?: string }> }) {
  if (await currentUser()) redirect("/dashboard");
  const { u = "" } = await searchParams;
  const people = await db.select().from(users).orderBy(asc(users.id));
  const hero = people.find((p) => p.username === u);
  return (
    <div className="mx-auto max-w-sm py-8 text-center" data-theme={hero?.theme}>
      <div className="mb-4 flex justify-center"><Emblem theme={hero?.theme ?? "iron"} size={130} /></div>
      <h1 className="display mb-5 text-3xl font-bold">Identify yourself</h1>
      <div className="text-left"><LoginForm names={people.map((p) => p.username)} initial={u} /></div>
    </div>
  );
}
