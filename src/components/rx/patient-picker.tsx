"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import { Search, UserPlus, X, Phone, Droplet } from "lucide-react";
import type { PatientSummary } from "@/lib/rx-types";
import { ageText } from "@/lib/format";
import { createPatient, type PatientInputT } from "@/app/actions/patients";

export function PatientPicker({
  patient,
  onSelect,
  allergies,
}: {
  patient: PatientSummary | null;
  onSelect: (p: PatientSummary | null) => void;
  allergies: string[];
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PatientSummary[]>([]);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const [showNew, setShowNew] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (q.trim().length < 2) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/patients?q=${encodeURIComponent(q.trim())}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((d) => {
          setResults(d);
          setHi(0);
        })
        .catch(() => {});
    }, 180);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q]);

  if (patient) {
    const realAllergies = allergies.filter((a) => !/no known/i.test(a));
    return (
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">
          {patient.name.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <p className="truncate text-[15px] font-semibold text-slate-900">{patient.name}</p>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">MRN {patient.mrn}</span>
            {realAllergies.length > 0 && (
              <span className="badge bg-rose-600 text-white" title={realAllergies.join(", ")}>
                Allergy: {realAllergies.slice(0, 2).join(", ")}
                {realAllergies.length > 2 ? "…" : ""}
              </span>
            )}
          </div>
          <p className="flex flex-wrap items-center gap-x-3 text-[13px] text-slate-500">
            <span>
              {ageText(patient)} · {patient.gender}
            </span>
            {patient.phone && (
              <span className="flex items-center gap-1">
                <Phone className="size-3" /> {patient.phone}
              </span>
            )}
            {patient.bloodGroup && (
              <span className="flex items-center gap-1">
                <Droplet className="size-3" /> {patient.bloodGroup}
              </span>
            )}
          </p>
        </div>
        <button type="button" onClick={() => onSelect(null)} className="btn btn-ghost btn-sm ml-1" title="Change patient">
          <X className="size-4" /> Change
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <div className="relative w-full max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
        <input
          ref={inputRef}
          autoFocus
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => { clearTimeout(closeTimer.current); setOpen(true); }}
          onBlur={() => { closeTimer.current = setTimeout(() => setOpen(false), 150); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setHi((h) => Math.min(h + 1, results.length - 1));
            if (e.key === "ArrowUp") setHi((h) => Math.max(h - 1, 0));
            if (e.key === "Enter" && results[hi]) {
              e.preventDefault();
              onSelect(results[hi]);
              setQ("");
            }
          }}
          placeholder="Find patient by MRN, name or mobile…"
          className="input h-10 pl-9"
        />
        {open && q.trim().length >= 2 && (
          <div className="absolute z-40 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            {results.length === 0 ? (
              <div className="flex items-center justify-between gap-2 px-3 py-3 text-[13px] text-slate-500">
                No patient found.
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setShowNew(true);
                  }}
                >
                  <UserPlus className="size-3.5" /> Register new
                </button>
              </div>
            ) : (
              <ul className="max-h-80 overflow-auto py-1">
                {results.map((p, i) => (
                  <li
                    key={p.id}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSelect(p);
                      setQ("");
                    }}
                    onMouseEnter={() => setHi(i)}
                    className={clsx("flex cursor-pointer items-center justify-between gap-3 px-3 py-2", i === hi && "bg-brand-50")}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-800">{p.name}</p>
                      <p className="text-xs text-slate-500">
                        {ageText(p)} · {p.gender}
                        {p.phone ? ` · ${p.phone}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-slate-500">{p.mrn}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <button type="button" className="btn btn-secondary h-10" onClick={() => setShowNew(true)}>
        <UserPlus className="size-4" /> New patient
      </button>
      {showNew && (
        <NewPatientDialog
          initialName={/^\d/.test(q) ? "" : q}
          initialPhone={/^\+?\d{6,}$/.test(q.trim()) ? q.trim() : ""}
          onClose={() => setShowNew(false)}
          onCreated={(p) => {
            setShowNew(false);
            setQ("");
            onSelect(p);
          }}
        />
      )}
    </div>
  );
}

export function NewPatientDialog({
  onClose,
  onCreated,
  initialName = "",
  initialPhone = "",
}: {
  onClose: () => void;
  onCreated: (p: PatientSummary) => void;
  initialName?: string;
  initialPhone?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(formData: FormData) {
    const input = Object.fromEntries(formData.entries()) as unknown as PatientInputT;
    start(async () => {
      const res = await createPatient(input);
      if (res.ok) onCreated(res.patient);
      else setError(res.error);
    });
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-[2px]" onMouseDown={onClose}>
      <form
        onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-white shadow-2xl"
        onKeyDown={(e) => e.key === "Escape" && onClose()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Register patient</h2>
            <p className="text-xs text-slate-500">An MRN is generated automatically.</p>
          </div>
          <button type="button" onClick={onClose} className="btn btn-ghost btn-sm px-2" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <div className="grid grid-cols-6 gap-3 px-5 py-4">
          <div className="col-span-6">
            <label className="label">Full name *</label>
            <input name="name" defaultValue={initialName} className="input" autoFocus required />
          </div>
          <div className="col-span-2">
            <label className="label">Age (years)</label>
            <input name="ageYears" type="number" min={0} max={130} className="input" />
          </div>
          <div className="col-span-2">
            <label className="label">Months</label>
            <input name="ageMonths" type="number" min={0} max={11} className="input" />
          </div>
          <div className="col-span-2">
            <label className="label">Days</label>
            <input name="ageDays" type="number" min={0} max={31} className="input" />
          </div>
          <div className="col-span-3">
            <label className="label">Gender *</label>
            <select name="gender" className="input" defaultValue="Male">
              <option>Male</option>
              <option>Female</option>
              <option>Other</option>
            </select>
          </div>
          <div className="col-span-3">
            <label className="label">Blood group</label>
            <select name="bloodGroup" className="input" defaultValue="">
              <option value="">—</option>
              {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </div>
          <div className="col-span-3">
            <label className="label">Mobile</label>
            <input name="phone" defaultValue={initialPhone} className="input" inputMode="tel" />
          </div>
          <div className="col-span-3">
            <label className="label">Guardian</label>
            <input name="guardian" className="input" placeholder="Father / husband / mother" />
          </div>
          <div className="col-span-6">
            <label className="label">Address</label>
            <input name="address" className="input" />
          </div>
          {error && <p className="col-span-6 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={pending}>
            <UserPlus className="size-4" /> {pending ? "Saving…" : "Register & select"}
          </button>
        </div>
      </form>
    </div>
  );
}
