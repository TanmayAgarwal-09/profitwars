import { route } from "@/lib/api";
import { deleteEntry, updateEntry } from "@/lib/entries";
export const PUT = route({}, async (req, user, p) => updateEntry(user, Number(p.id), await req.json()));
export const DELETE = route({}, async (_req, user, p) => { await deleteEntry(user, Number(p.id)); });
