"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/app/actions/auth";
import { LogIn } from "lucide-react";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="next" value={next} />
      <div>
        <label className="label" htmlFor="username">User ID</label>
        <input id="username" name="username" key={state.username ?? ""} defaultValue={state.username} className="input h-10" autoComplete="username" autoFocus={!state.username} required />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" className="input h-10" autoComplete="current-password" autoFocus={!!state.username} required />
      </div>
      {state.error && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {state.error}
        </p>
      )}
      <button className="btn btn-primary h-10 w-full" disabled={pending}>
        <LogIn className="size-4" /> {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
