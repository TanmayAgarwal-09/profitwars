import { z } from "zod";
import { route } from "@/lib/api";
import { login } from "@/lib/auth";
export const POST = route({ auth: "none" }, async (req) => {
  const d = z.object({ username: z.string().max(60), password: z.string().max(200) }).parse(await req.json());
  const u = await login(d.username.trim(), d.password);
  return { next: u.mustChangePassword ? "/settings" : "/dashboard" };
});
