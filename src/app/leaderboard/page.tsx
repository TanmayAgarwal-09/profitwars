import { currentUser } from "@/lib/auth";
import { leaderboard } from "@/lib/competition";
import { LiveBoard } from "@/components/client";

export default async function Page() {
  const me = await currentUser();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="display mb-4 text-4xl font-bold">Global leaderboard</h1>
      <LiveBoard initial={await leaderboard(!!me && !me.mustChangePassword)} />
    </div>
  );
}
