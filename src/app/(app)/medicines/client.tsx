"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useFormAction } from "@/components/use-form-action";
import { saveMedicine, importMedicines, setMedicineActive, type FormState } from "@/app/actions/admin";
import { MED_FORMS } from "@/lib/catalog";

type Med = { id: string; brand: string; generic: string; strength: string | null; form: string | null; manufacturer: string | null } | null;

export function MedicineForm({ medicine }: { medicine: Med }) {
  const [state, onSubmit, pending] = useFormAction<FormState>(saveMedicine, { resetOnSuccess: !medicine });
  return (
    <form onSubmit={onSubmit} className="card">
      <div className="card-head">
        <h2 className="card-title">{medicine ? "Edit medicine" : "Add medicine"}</h2>
        {medicine && <Link href="/medicines" className="text-xs text-slate-500 hover:underline">Cancel</Link>}
      </div>
      <div className="grid grid-cols-3 gap-3 p-4">
        <input type="hidden" name="id" value={medicine?.id ?? ""} />
        <div>
          <label className="label">Form</label>
          <select name="form" defaultValue={medicine?.form ?? "Tab."} className="input">
            {MED_FORMS.map((f) => <option key={f}>{f}</option>)}
          </select>
        </div>
        <div className="col-span-2">
          <label className="label">Brand *</label>
          <input name="brand" defaultValue={medicine?.brand} className="input" required />
        </div>
        <div className="col-span-3">
          <label className="label">Generic *</label>
          <input name="generic" defaultValue={medicine?.generic} className="input" required />
        </div>
        <div>
          <label className="label">Strength</label>
          <input name="strength" defaultValue={medicine?.strength ?? ""} placeholder="500 mg" className="input" />
        </div>
        <div className="col-span-2">
          <label className="label">Company</label>
          <input name="manufacturer" defaultValue={medicine?.manufacturer ?? ""} className="input" />
        </div>
        {state.error && <p className="col-span-3 rounded-md bg-rose-50 px-3 py-2 text-[13px] text-rose-700">{state.error}</p>}
        {state.message && <p className="col-span-3 rounded-md bg-emerald-50 px-3 py-2 text-[13px] text-emerald-700">{state.message}</p>}
        <button className="btn btn-primary col-span-3" disabled={pending}>{pending ? "Saving…" : medicine ? "Update" : "Add to formulary"}</button>
      </div>
    </form>
  );
}

export function ImportForm() {
  const [state, onSubmit, pending] = useFormAction<FormState>(importMedicines, { resetOnSuccess: true });
  return (
    <form onSubmit={onSubmit} className="card">
      <div className="card-head"><h2 className="card-title">Bulk import</h2></div>
      <div className="space-y-3 p-4">
        <p className="text-xs text-slate-500">
          Paste rows from Excel or CSV, one medicine per line:
          <br />
          <code className="text-[11px] text-slate-700">form, brand, strength, generic, company</code>
        </p>
        <textarea name="csv" rows={6} className="input font-mono text-xs" placeholder={"Tab., Napa, 500 mg, Paracetamol, Beximco"} />
        {state.error && <p className="rounded-md bg-rose-50 px-3 py-2 text-[13px] text-rose-700">{state.error}</p>}
        {state.message && <p className="rounded-md bg-emerald-50 px-3 py-2 text-[13px] text-emerald-700">{state.message}</p>}
        <button className="btn btn-secondary w-full" disabled={pending}>{pending ? "Importing…" : "Import"}</button>
      </div>
    </form>
  );
}

export function ActiveToggle({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => void (await setMedicineActive(id, !active)))}
      className={`badge cursor-pointer ${active ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}
      title={active ? "Click to hide from search" : "Click to make available"}
    >
      {active ? "Active" : "Inactive"}
    </button>
  );
}
