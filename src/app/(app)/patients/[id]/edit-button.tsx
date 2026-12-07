"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, X } from "lucide-react";
import { updatePatient, type PatientInputT } from "@/app/actions/patients";

type P = {
  id: string;
  name: string;
  ageYears: number | null;
  ageMonths: number | null;
  ageDays: number | null;
  gender: string;
  phone: string | null;
  address: string | null;
  bloodGroup: string | null;
  guardian: string | null;
};

export function EditPatientButton({ patient }: { patient: P }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  function submit(fd: FormData) {
    start(async () => {
      const r = await updatePatient(patient.id, Object.fromEntries(fd.entries()) as unknown as PatientInputT);
      if (r.ok) {
        setOpen(false);
        router.refresh();
      } else setError(r.error);
    });
  }

  return (
    <>
      <button type="button" className="btn btn-secondary" onClick={() => setOpen(true)}>
        <Pencil className="size-4" /> Edit details
      </button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4" onMouseDown={() => setOpen(false)}>
          <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} onMouseDown={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="font-semibold text-slate-900">Edit patient</h2>
              <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost btn-sm px-2" aria-label="Close">
                <X className="size-4" />
              </button>
            </div>
            <div className="grid grid-cols-6 gap-3 px-5 py-4">
              <div className="col-span-6">
                <label className="label">Full name</label>
                <input name="name" defaultValue={patient.name} className="input" required />
              </div>
              <div className="col-span-2"><label className="label">Years</label><input name="ageYears" type="number" defaultValue={patient.ageYears ?? ""} className="input" /></div>
              <div className="col-span-2"><label className="label">Months</label><input name="ageMonths" type="number" defaultValue={patient.ageMonths ?? ""} className="input" /></div>
              <div className="col-span-2"><label className="label">Days</label><input name="ageDays" type="number" defaultValue={patient.ageDays ?? ""} className="input" /></div>
              <div className="col-span-3">
                <label className="label">Gender</label>
                <select name="gender" defaultValue={patient.gender} className="input"><option>Male</option><option>Female</option><option>Other</option></select>
              </div>
              <div className="col-span-3">
                <label className="label">Blood group</label>
                <select name="bloodGroup" defaultValue={patient.bloodGroup ?? ""} className="input">
                  <option value="">—</option>
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => <option key={b}>{b}</option>)}
                </select>
              </div>
              <div className="col-span-3"><label className="label">Mobile</label><input name="phone" defaultValue={patient.phone ?? ""} className="input" /></div>
              <div className="col-span-3"><label className="label">Guardian</label><input name="guardian" defaultValue={patient.guardian ?? ""} className="input" /></div>
              <div className="col-span-6"><label className="label">Address</label><input name="address" defaultValue={patient.address ?? ""} className="input" /></div>
              {error && <p className="col-span-6 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
              <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
              <button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
