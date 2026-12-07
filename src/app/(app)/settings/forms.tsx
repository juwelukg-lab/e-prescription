"use client";

import { useState, useTransition } from "react";
import { useFormAction } from "@/components/use-form-action";
import { useRouter } from "next/navigation";
import { Pin, Trash2, Plus } from "lucide-react";
import clsx from "clsx";
import {
  updateProfile,
  changePassword,
  updateHospital,
  createUser,
  setUserActive,
  resetUserPassword,
  type FormState,
} from "@/app/actions/admin";
import { deleteTemplate, addFavourite, deleteFavourite, togglePinFavourite } from "@/app/actions/rx";

function Status({ state }: { state: FormState }) {
  if (state.error) return <p className="rounded-md bg-rose-50 px-3 py-2 text-[13px] text-rose-700">{state.error}</p>;
  if (state.message) return <p className="rounded-md bg-emerald-50 px-3 py-2 text-[13px] text-emerald-700">{state.message}</p>;
  return null;
}

function Field({ label, name, defaultValue, span = 1, ...rest }: { label: string; name: string; defaultValue?: string | null; span?: number } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "defaultValue" | "name">) {
  return (
    <div style={{ gridColumn: `span ${span} / span ${span}` }}>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} defaultValue={defaultValue ?? ""} className="input" {...rest} />
    </div>
  );
}

type U = { name: string; nameBn: string | null; degrees: string | null; designation: string | null; department: string | null; regNo: string | null; phone: string | null; chamber: string | null; visitHours: string | null };

export function ProfileForm({ user }: { user: U }) {
  const [state, onSubmit, pending] = useFormAction<FormState>(updateProfile);
  return (
    <form onSubmit={onSubmit} className="card">
      <div className="card-head"><h2 className="card-title">Shown on your prescriptions</h2></div>
      <div className="grid grid-cols-2 gap-4 p-5">
        <Field label="Name (English) *" name="name" defaultValue={user.name} required />
        <Field label="Name (বাংলা)" name="nameBn" defaultValue={user.nameBn} />
        <Field label="Degrees" name="degrees" defaultValue={user.degrees} placeholder="MBBS, FCPS (Medicine)" span={2} />
        <Field label="Designation" name="designation" defaultValue={user.designation} />
        <Field label="Department" name="department" defaultValue={user.department} />
        <Field label="BMDC Reg. No." name="regNo" defaultValue={user.regNo} />
        <Field label="Phone" name="phone" defaultValue={user.phone} />
        <Field label="Chamber / room" name="chamber" defaultValue={user.chamber} />
        <Field label="Visiting hours" name="visitHours" defaultValue={user.visitHours} />
        <div className="col-span-2 flex items-center gap-3">
          <button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
          <Status state={state} />
        </div>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, onSubmit, pending] = useFormAction<FormState>(changePassword, { resetOnSuccess: true });
  return (
    <form onSubmit={onSubmit} className="card max-w-md">
      <div className="card-head"><h2 className="card-title">Change password</h2></div>
      <div className="space-y-4 p-5">
        <Field label="Current password" name="current" type="password" required autoComplete="current-password" />
        <Field label="New password" name="next" type="password" required minLength={8} autoComplete="new-password" />
        <Field label="Confirm new password" name="confirm" type="password" required autoComplete="new-password" />
        <button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Change password"}</button>
        <Status state={state} />
      </div>
    </form>
  );
}

type H = { name: string; nameBn: string | null; tagline: string | null; address: string | null; phone: string | null; email: string | null; website: string | null; footer: string | null } | null;

export function HospitalForm({ hospital }: { hospital: H }) {
  const [state, onSubmit, pending] = useFormAction<FormState>(updateHospital);
  return (
    <form onSubmit={onSubmit} className="card">
      <div className="card-head"><h2 className="card-title">Letterhead printed on every prescription</h2></div>
      <div className="grid grid-cols-2 gap-4 p-5">
        <Field label="Hospital name *" name="name" defaultValue={hospital?.name} required />
        <Field label="Hospital name (বাংলা)" name="nameBn" defaultValue={hospital?.nameBn} />
        <Field label="Tagline" name="tagline" defaultValue={hospital?.tagline} span={2} />
        <Field label="Address" name="address" defaultValue={hospital?.address} span={2} />
        <Field label="Phone" name="phone" defaultValue={hospital?.phone} />
        <Field label="Email" name="email" defaultValue={hospital?.email} />
        <Field label="Website" name="website" defaultValue={hospital?.website} />
        <Field label="Footer note" name="footer" defaultValue={hospital?.footer} />
        <div className="col-span-2 flex items-center gap-3">
          <button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save letterhead"}</button>
          <Status state={state} />
        </div>
      </div>
    </form>
  );
}

export function NewUserForm() {
  const [state, onSubmit, pending] = useFormAction<FormState>(createUser, { resetOnSuccess: true });
  return (
    <form onSubmit={onSubmit} className="card">
      <div className="card-head"><h2 className="card-title">Add user</h2></div>
      <div className="grid grid-cols-3 gap-4 p-5">
        <Field label="User ID *" name="username" required placeholder="dr.rahman" />
        <Field label="Temporary password *" name="password" type="text" required minLength={8} />
        <div>
          <label className="label">Role</label>
          <select name="role" className="input" defaultValue="DOCTOR">
            <option value="DOCTOR">Doctor</option>
            <option value="ADMIN">Administrator</option>
          </select>
        </div>
        <Field label="Full name *" name="name" required span={2} placeholder="Dr. Abdur Rahman" />
        <Field label="Name (বাংলা)" name="nameBn" />
        <Field label="Degrees" name="degrees" span={2} />
        <Field label="BMDC Reg. No." name="regNo" />
        <Field label="Designation" name="designation" />
        <Field label="Department" name="department" />
        <Field label="Chamber / room" name="chamber" />
        <div className="col-span-3 flex items-center gap-3">
          <button className="btn btn-primary" disabled={pending}><Plus className="size-4" /> {pending ? "Creating…" : "Create user"}</button>
          <Status state={state} />
        </div>
      </div>
    </form>
  );
}

export function UserRowActions({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex items-center justify-end gap-1.5">
      {msg && <span className="text-xs text-emerald-700">{msg}</span>}
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={pending}
        onClick={() => {
          const p = window.prompt("Temporary password (min 8 characters). The user must change it at next sign-in.");
          if (!p) return;
          start(async () => {
            const r = await resetUserPassword(id, p);
            setMsg(r.ok ? "Password reset" : r.error);
          });
        }}
      >
        Reset password
      </button>
      <button
        type="button"
        className={active ? "btn btn-danger btn-sm" : "btn btn-secondary btn-sm"}
        disabled={pending}
        onClick={() => start(async () => void (await setUserActive(id, !active)))}
      >
        {active ? "Disable" : "Enable"}
      </button>
    </div>
  );
}

export function DeleteTemplateButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm px-2 hover:text-rose-600"
      disabled={pending}
      aria-label="Delete template"
      onClick={() => window.confirm("Delete this template?") && start(async () => void (await deleteTemplate(id)))}
    >
      <Trash2 className="size-4" />
    </button>
  );
}

export function FavouriteManager({
  category,
  label,
  rows,
}: {
  category: string;
  label: string;
  rows: { id: string; text: string; mine: boolean; pinned: boolean; useCount: number }[];
}) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = (fn: () => Promise<unknown>) => start(async () => { await fn(); router.refresh(); });
  // The box both adds a phrase and filters the list (long lists such as investigations).
  const SHOW = 200;
  const needle = text.trim().toLowerCase();
  const shown = needle ? rows.filter((r) => r.text.toLowerCase().includes(needle)) : rows;

  return (
    <div className="card">
      <div className="card-head">
        <h2 className="card-title">
          {label} <span className="font-normal text-slate-400">({rows.length.toLocaleString()})</span>
        </h2>
        <span className="text-xs text-slate-500">Used phrases are learned automatically when you save a prescription.</span>
      </div>
      <form
        className="flex gap-2 border-b border-slate-100 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          run(() => addFavourite(category, text));
          setText("");
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} className="input" placeholder={`Search or add to ${label.toLowerCase()}…`} />
        <button className="btn btn-primary" disabled={pending}><Plus className="size-4" /> Add</button>
      </form>
      <ul className="divide-y divide-slate-100">
        {rows.length === 0 && <li className="p-6 text-center text-sm text-slate-500">Nothing here yet.</li>}
        {rows.length > 0 && shown.length === 0 && <li className="p-6 text-center text-sm text-slate-500">No match — press Add to save it.</li>}
        {shown.slice(0, SHOW).map((r) => (
          <li key={r.id} className="flex items-center gap-3 px-4 py-2">
            <span className="flex-1 text-[13px] text-slate-800">{r.text}</span>
            {!r.mine && <span className="badge bg-slate-100 text-slate-500">Hospital list</span>}
            {r.useCount > 0 && <span className="text-xs text-slate-400 tabular-nums">used {r.useCount}×</span>}
            {r.mine && (
              <button
                type="button"
                title={r.pinned ? "Unpin" : "Pin to top"}
                onClick={() => run(() => togglePinFavourite(r.id))}
                className={clsx("btn btn-ghost btn-sm px-1.5", r.pinned && "text-brand-600")}
              >
                <Pin className={clsx("size-3.5", r.pinned && "fill-current")} />
              </button>
            )}
            {r.mine && (
              <button type="button" title="Delete" onClick={() => run(() => deleteFavourite(r.id))} className="btn btn-ghost btn-sm px-1.5 hover:text-rose-600">
                <Trash2 className="size-3.5" />
              </button>
            )}
          </li>
        ))}
        {shown.length > SHOW && (
          <li className="px-4 py-3 text-center text-xs text-slate-500">
            Showing {SHOW} of {shown.length.toLocaleString()} — type above to narrow the list.
          </li>
        )}
      </ul>
    </div>
  );
}
