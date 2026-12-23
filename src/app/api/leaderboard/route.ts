import { route } from "@/lib/api";
import { currentUser } from "@/lib/auth";
import { leaderboard } from "@/lib/competition";
export const dynamic = "force-dynamic";
export const GET = route({ auth: "none" }, async () => {
  const u = await currentUser();
  return leaderboard(!!u && !u.mustChangePassword);
});
