import { route } from "@/lib/api";
import { logout } from "@/lib/auth";
export const POST = route({ auth: "none" }, async () => { await logout(); });
