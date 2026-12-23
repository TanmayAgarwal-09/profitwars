import { z } from "zod";
import { route } from "@/lib/api";
import { changePassword } from "@/lib/auth";
export const POST = route({ allowTempPassword: true }, async (req, user) => {
  const d = z.object({ current: z.string().max(200), next: z.string().max(72, "Use 72 characters or fewer") }).parse(await req.json());
  await changePassword(user, d.current, d.next);
});
