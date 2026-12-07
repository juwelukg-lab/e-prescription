"use client";

import { useActionState } from "react";
import { setInitialPassword, type SetPasswordState } from "@/app/actions/auth";

export function SetPasswordForm() {
  const [state, action, pending] = useActionState<SetPasswordState, FormData>(setInitialPassword, {});
  return (
    <form action={action} className="mt-5 space-y-4">
      <div>
        <label className="label" htmlFor="next">New password</label>
        <input id="next" name="next" type="password" minLength={8} required autoFocus autoComplete="new-password" className="input h-10" />
        <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>
      </div>
      <div>
        <label className="label" htmlFor="confirm">Confirm password</label>
        <input id="confirm" name="confirm" type="password" minLength={8} required autoComplete="new-password" className="input h-10" />
      </div>
      {state.error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p>}
      <button className="btn btn-primary h-10 w-full" disabled={pending}>{pending ? "Saving…" : "Save password & continue"}</button>
    </form>
  );
}
