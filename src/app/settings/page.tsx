import { requireUser } from "@/lib/auth";
import { PasswordForm } from "@/components/forms";

export default async function Page() {
  const u = await requireUser({ allowTemp: true });
  return (
    <div className="space-y-4">
      <h1 className="display text-4xl font-bold">Settings</h1>
      {u.mustChangePassword && <p className="glass gold max-w-md p-4">Your password is temporary and easy to guess. Choose a new one to unlock your headquarters.</p>}
      <PasswordForm temporary={u.mustChangePassword} />
    </div>
  );
}
