import { HttpError, route } from "@/lib/api";
import { history, userEntries } from "@/lib/competition";
import { db } from "@/lib/db";
import { audit, categories, settings, users } from "@/lib/schema";
import { csv } from "@/lib/logic";

const file = (body: string, name: string, type: string) =>
  new Response(body, { headers: { "Content-Type": `${type}; charset=utf-8`, "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });

export const GET = route({}, async (req, user) => {
  const type = new URL(req.url).searchParams.get("type") ?? "mine";
  if (type !== "mine" && user.role !== "admin") throw new HttpError(403, "Admins only");
  if (type === "mine" || type === "all") {
    const rows = await userEntries(type === "mine" ? user.id : undefined);
    return file(csv([["Member", "Date", "Task", "Category", "Description", "Revenue", "Expenses", "Net profit", "Notes", "Created", "Updated"],
      ...rows.map((e) => [e.owner, e.date, e.name, e.category, e.description, e.revenue, e.expenses, e.net, e.notes, e.createdAt, e.updatedAt])]),
      `profit-records-${type}.csv`, "text/csv");
  }
  if (type === "results") {
    const h = await history();
    return file(csv([["Week start", "Week end", "Rank", "Member", "Net profit", "Tasks", "Archived"],
      ...h.flatMap((w) => w.results.map((r) => [w.startDate, w.endDate, r.rank, r.name, r.net, r.tasks, w.archived]))]), "weekly-results.csv", "text/csv");
  }
  if (type === "backup") {
    const people = (await db.select().from(users)).map(({ passwordHash: _p, ...u }) => u);
    return file(JSON.stringify({
      exportedAt: new Date(), users: people, settings: await db.select().from(settings), categories: await db.select().from(categories),
      entries: await userEntries(), weeks: await history(), audit: await db.select().from(audit),
    }, null, 2), "mpw-export.json", "application/json");
  }
  throw new HttpError(400, "Unknown export");
});
