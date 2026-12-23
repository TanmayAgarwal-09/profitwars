import { route } from "@/lib/api";
import { createEntry } from "@/lib/entries";
export const POST = route({}, async (req, user) => createEntry(user, await req.json()));
