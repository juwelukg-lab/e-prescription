import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { T } from "@/lib/store";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import { SetPasswordForm } from "./form";
import { KeyRound } from "lucide-react";

export const metadata: Metadata = { title: "Choose your password" };

export default async function SetPasswordPage() {
  const session = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session?.pending) redirect("/login");
  const user = await T.users.get(session.uid);
  if (!user) redirect("/login");

  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="card w-full max-w-sm p-6">
        <div className="mb-4 grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
          <KeyRound className="size-5" />
        </div>
        <h1 className="text-xl font-semibold text-slate-900">Choose your password</h1>
        <p className="mt-1 text-sm text-slate-500">
          Welcome, <b className="text-slate-700">{user.name}</b>. Set a personal password for user ID{" "}
          <span className="font-mono">{user.username}</span> before continuing.
        </p>
        <SetPasswordForm />
      </div>
    </main>
  );
}
