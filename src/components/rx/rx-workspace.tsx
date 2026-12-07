"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  Save,
  Printer,
  History as HistoryIcon,
  LayoutTemplate,
  BookmarkPlus,
  RotateCcw,
  X,
  Copy,
  CalendarDays,
  Activity,
  Stethoscope,
  FlaskConical,
  ClipboardList,
  MessageSquareText,
} from "lucide-react";
import { PhraseField } from "./phrase-field";
import { PatientPicker } from "./patient-picker";
import { MedicinePanel } from "./medicine-panel";
import { FracText } from "@/components/frac-text";
import { emptyDraft, emptyLine, lineText, type DoseLine, type PatientSummary, type RxDraft, type RxItem, type TemplateData, type History } from "@/lib/rx-types";
import { CATEGORIES, type Category } from "@/lib/catalog";
import { bmi, fmtDate, isoDay, medLabel } from "@/lib/format";
import { savePrescription, saveTemplate, getTemplate } from "@/app/actions/rx";

type Favs = Record<Category, string[]>;
type Tpl = { id: string; name: string };

const DRAFT_KEY = "rx:new-draft";

export function RxWorkspace({
  initialDraft,
  initialPatient,
  favourites,
  templates: initialTemplates,
  editingRxNo,
}: {
  initialDraft: RxDraft;
  initialPatient: PatientSummary | null;
  favourites: Favs;
  templates: Tpl[];
  editingRxNo?: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<RxDraft>(initialDraft);
  const [patient, setPatient] = useState<PatientSummary | null>(initialPatient);
  const [templates, setTemplates] = useState(initialTemplates);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const [showHistory, setShowHistory] = useState(false);
  const [restorable, setRestorable] = useState<RxDraft | null>(null);
  const isNew = !draft.id;

  const set = useCallback(<K extends keyof RxDraft>(k: K, v: RxDraft[K]) => setDraft((d) => ({ ...d, [k]: v })), []);
  const setHist = (k: keyof History, v: string[]) => setDraft((d) => ({ ...d, history: { ...d.history, [k]: v } }));

  // Offer to restore an unsaved draft (new prescriptions only).
  useEffect(() => {
    if (!isNew) return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as RxDraft & { _patient?: PatientSummary };
        const hasContent = saved.items?.length || saved.complaints?.length || saved.diagnosis?.length;
        // localStorage only exists after mount, so this read has to happen in an effect.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (hasContent && !initialDraft.items.length) setRestorable(saved);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isNew) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, patientId: patient?.id ?? null, _patient: patient }));
      } catch {}
    }, 600);
    return () => clearTimeout(t);
  }, [draft, patient, isNew]);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  const save = useCallback(() => {
    setError(null);
    if (!patient) {
      setError("Select or register a patient first.");
      return;
    }
    startSave(async () => {
      const res = await savePrescription({ ...draft, patientId: patient.id });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (isNew) localStorage.removeItem(DRAFT_KEY);
      router.push(`/prescriptions/${res.id}?saved=1`);
    });
  }, [draft, patient, isNew, router]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  async function applyTemplate(id: string) {
    if (!id) return;
    const t = await getTemplate(id);
    if (!t) return;
    setDraft((d) => mergeTemplate(d, t));
    flash("Template applied");
  }

  async function saveAsTemplate() {
    const name = window.prompt("Template name (e.g. “Acute febrile illness — adult”)");
    if (!name) return;
    const res = await saveTemplate(name, toTemplate(draft));
    if (res.ok) {
      setTemplates((ts) => [...ts.filter((t) => t.name !== res.template.name), res.template].sort((a, b) => a.name.localeCompare(b.name)));
      flash(`Template “${res.template.name}” saved`);
    } else setError(res.error);
  }

  function clearAll() {
    if (!window.confirm("Clear everything on this prescription (patient is kept)?")) return;
    setDraft((d) => ({ ...emptyDraft(), id: d.id }));
  }

  const v = draft.vitals;
  const bmiVal = bmi(v.height, v.weight);

  const followQuick = useMemo(
    () => [
      ["7 days", 7],
      ["15 days", 15],
      ["1 month", 30],
      ["3 months", 90],
    ] as const,
    [],
  );

  return (
    <div className="flex min-h-screen flex-col">
      {/* ---------- Top bar ---------- */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="flex flex-wrap items-center gap-3 px-5 py-3">
          <PatientPicker patient={patient} onSelect={setPatient} allergies={draft.history.allergy} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="radiogroup" aria-label="Visit type">
              {(["New", "Follow-up", "Report"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={draft.visitType === t}
                  onClick={() => set("visitType", t)}
                  className={clsx(
                    "rounded-md px-2.5 py-1 text-xs font-medium",
                    draft.visitType === t ? "bg-white text-brand-700 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-800",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
            {patient && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowHistory(true)}>
                <HistoryIcon className="size-3.5" /> Previous visits
              </button>
            )}
            <div className="relative">
              <LayoutTemplate className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-500" />
              <select
                className="input input-sm w-44 pl-8"
                value=""
                onChange={(e) => applyTemplate(e.target.value)}
                aria-label="Apply template"
              >
                <option value="">{templates.length ? "Apply template…" : "No templates yet"}</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={saveAsTemplate} title="Save current content as a template">
              <BookmarkPlus className="size-3.5" /> Save as template
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearAll} title="Clear all items">
              <RotateCcw className="size-3.5" />
            </button>
            <button type="button" className="btn btn-primary" onClick={save} disabled={saving} title="Save (Ctrl+S)">
              {saving ? <Save className="size-4 animate-pulse" /> : <Printer className="size-4" />}
              {saving ? "Saving…" : editingRxNo ? "Update & Print" : "Save & Print"}
            </button>
          </div>
        </div>
        {editingRxNo && (
          <div className="border-t border-amber-200 bg-amber-50 px-5 py-1.5 text-xs text-amber-800">
            Editing prescription <b className="font-mono">{editingRxNo}</b>. Saving replaces the existing record.
          </div>
        )}
        {restorable && (
          <div className="flex items-center gap-3 border-t border-brand-100 bg-brand-50 px-5 py-2 text-[13px] text-brand-900">
            You have an unsaved prescription draft{restorable && (restorable as { _patient?: PatientSummary })._patient ? ` for ${(restorable as { _patient?: PatientSummary })._patient!.name}` : ""}.
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => {
                const { _patient, ...d } = restorable as RxDraft & { _patient?: PatientSummary };
                setDraft({ ...emptyDraft(), ...d, id: undefined });
                if (_patient) setPatient(_patient);
                setRestorable(null);
              }}
            >
              Restore
            </button>
            <button type="button" className="text-brand-700 hover:underline" onClick={() => { localStorage.removeItem(DRAFT_KEY); setRestorable(null); }}>
              Discard
            </button>
          </div>
        )}
        {error && (
          <div role="alert" className="flex items-center justify-between border-t border-rose-200 bg-rose-50 px-5 py-2 text-[13px] text-rose-700">
            {error}
            <button type="button" onClick={() => setError(null)} aria-label="Dismiss">
              <X className="size-4" />
            </button>
          </div>
        )}
      </header>

      {/* ---------- Body ---------- */}
      <div className="grid flex-1 gap-4 p-4 xl:grid-cols-[minmax(340px,400px)_minmax(0,1fr)]">
        {/* Left: clinical */}
        <div className="space-y-4">
          <Section icon={ClipboardList} title="Chief complaints">
            <PhraseField label="C/C" values={draft.complaints} onChange={(x) => set("complaints", x)} suggestions={favourites.complaint} saveTo={{ category: "complaint", label: "Chief Complaints" }} placeholder="e.g. Fever for 3 days" numbered />
          </Section>

          <HistorySection draft={draft} setHist={setHist} favourites={favourites} setLmp={(lmp) => setDraft((d) => ({ ...d, history: { ...d.history, lmp } }))} gender={patient?.gender} />

          <Section icon={Activity} title="On examination">
            <div className="grid grid-cols-3 gap-2">
              <Vital label="Pulse" unit="/min" value={v.pulse} onChange={(x) => set("vitals", { ...v, pulse: x })} />
              <Vital label="BP" unit="mmHg" value={v.bp} onChange={(x) => set("vitals", { ...v, bp: x })} placeholder="120/80" />
              <Vital label="Temp" unit="°F" value={v.temp} onChange={(x) => set("vitals", { ...v, temp: x })} />
              <Vital label="SpO₂" unit="%" value={v.spo2} onChange={(x) => set("vitals", { ...v, spo2: x })} />
              <Vital label="RR" unit="/min" value={v.rr} onChange={(x) => set("vitals", { ...v, rr: x })} />
              <Vital label="Weight" unit="kg" value={v.weight} onChange={(x) => set("vitals", { ...v, weight: x })} />
              <Vital label="Height" unit="cm" value={v.height} onChange={(x) => set("vitals", { ...v, height: x })} />
              <div className="col-span-2 flex items-end">
                <div className="w-full rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-500">
                  BMI <span className="ml-1 text-sm font-semibold text-slate-800 tabular-nums">{bmiVal ?? "—"}</span>
                  {bmiVal && <span className="ml-1">kg/m²</span>}
                </div>
              </div>
            </div>

            <p className="mt-4 mb-1.5 text-[13px] font-semibold text-slate-700">General</p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {(
                [
                  ["anaemia", "Anaemia"],
                  ["jaundice", "Jaundice"],
                  ["oedema", "Oedema"],
                  ["cyanosis", "Cyanosis"],
                  ["dehydration", "Dehydration"],
                  ["clubbing", "Clubbing"],
                  ["lymphNode", "Lymph node"],
                ] as const
              ).map(([k, label]) => (
                <GeneralSign
                  key={k}
                  label={label}
                  value={draft.generalExam[k]}
                  onChange={(x) => set("generalExam", { ...draft.generalExam, [k]: x })}
                />
              ))}
            </div>

            <div className="mt-4">
              <PhraseField label="Systemic" values={draft.systemicExam} onChange={(x) => set("systemicExam", x)} suggestions={favourites.systemic} placeholder="e.g. Lungs: clear" />
            </div>
          </Section>

          <Section icon={FlaskConical} title="Investigations">
            <PhraseField label="Advised tests" values={draft.investigations} onChange={(x) => set("investigations", x)} suggestions={favourites.investigation} saveTo={{ category: "investigation", label: "Investigation" }} compact />
          </Section>

          <Section icon={Stethoscope} title="Diagnosis">
            <PhraseField label="Dx" values={draft.diagnosis} onChange={(x) => set("diagnosis", x)} suggestions={favourites.diagnosis} numbered />
          </Section>
        </div>

        {/* Right: Rx */}
        <div className="space-y-4">
          <section className="card">
            <div className="card-head">
              <h2 className="flex items-center gap-2">
                <span className="font-serif text-xl leading-none font-bold text-brand-700 italic">R<span className="text-sm">x</span></span>
                <span className="card-title">Medication</span>
              </h2>
              <span className="text-xs text-slate-400">{draft.items.length} item{draft.items.length === 1 ? "" : "s"}</span>
            </div>
            <div className="p-4">
              <MedicinePanel
                items={draft.items}
                onChange={(items) => set("items", items)}
                lists={{ doses: favourites.dose, durations: favourites.duration, instructions: favourites.instruction, others: favourites.others }}
              />
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section icon={MessageSquareText} title="Advice">
              <PhraseField label="Advice / উপদেশ" values={draft.advice} onChange={(x) => set("advice", x)} suggestions={favourites.advice} numbered />
            </Section>

            <Section icon={CalendarDays} title="Follow-up & referral">
              <label className="label">Next visit</label>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="date"
                  value={draft.followUpDate}
                  min={isoDay()}
                  onChange={(e) => set("followUpDate", e.target.value)}
                  className="input input-sm w-40"
                />
                {followQuick.map(([label, days]) => (
                  <button
                    key={label}
                    type="button"
                    className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:border-brand-300 hover:bg-brand-50"
                    onClick={() => {
                      const d = new Date();
                      d.setDate(d.getDate() + days);
                      set("followUpDate", isoDay(d));
                    }}
                  >
                    +{label}
                  </button>
                ))}
                {draft.followUpDate && (
                  <button type="button" className="text-xs text-slate-400 hover:text-rose-600" onClick={() => set("followUpDate", "")}>
                    clear
                  </button>
                )}
              </div>
              <div className="mt-3">
                <label className="label">Follow-up note</label>
                <input list="dl-followup" value={draft.followUpNote} onChange={(e) => set("followUpNote", e.target.value)} className="input input-sm" placeholder="e.g. রিপোর্ট সহ দেখা করবেন" />
                <datalist id="dl-followup">{favourites.followup.map((f) => <option key={f} value={f} />)}</datalist>
              </div>
              <div className="mt-3">
                <label className="label">Referred to</label>
                <input value={draft.referral} onChange={(e) => set("referral", e.target.value)} className="input input-sm" placeholder="Department / consultant / hospital" />
              </div>
              <div className="mt-3">
                <label className="label">Private note (not printed)</label>
                <textarea value={draft.notes} onChange={(e) => set("notes", e.target.value)} rows={2} className="input input-sm" />
              </div>
            </Section>
          </div>
        </div>
      </div>

      {showHistory && patient && (
        <PreviousVisits
          patientId={patient.id}
          onClose={() => setShowHistory(false)}
          onCopy={(items, extra) => {
            setDraft((d) => ({
              ...d,
              items: [...d.items, ...items],
              diagnosis: unique([...d.diagnosis, ...extra.diagnosis]),
              history: mergeHistory(d.history, extra.history),
            }));
            setShowHistory(false);
            flash("Copied from previous visit");
          }}
        />
      )}

      {toast && (
        <div className="no-print fixed right-6 bottom-6 z-50 rounded-lg bg-slate-900 px-4 py-2.5 text-sm text-white shadow-xl">{toast}</div>
      )}
    </div>
  );
}

/* ---------------- helpers & small components ---------------- */

const unique = (a: string[]) => Array.from(new Set(a));

/** Template keeps the reusable clinical content; patient-specific fields are dropped. */
function toTemplate(d: RxDraft): TemplateData {
  return {
    visitType: d.visitType,
    complaints: d.complaints,
    history: d.history,
    generalExam: d.generalExam,
    systemicExam: d.systemicExam,
    investigations: d.investigations,
    diagnosis: d.diagnosis,
    items: d.items,
    advice: d.advice,
    followUpNote: d.followUpNote,
    referral: d.referral,
    notes: "",
  };
}

function mergeHistory(a: History, b: Partial<History> | undefined): History {
  if (!b) return a;
  return {
    past: unique([...a.past, ...(b.past ?? [])]),
    drug: unique([...a.drug, ...(b.drug ?? [])]),
    family: unique([...a.family, ...(b.family ?? [])]),
    social: unique([...a.social, ...(b.social ?? [])]),
    allergy: unique([...a.allergy, ...(b.allergy ?? [])]),
    obgyn: unique([...a.obgyn, ...(b.obgyn ?? [])]),
    lmp: a.lmp || b.lmp,
  };
}

function mergeTemplate(d: RxDraft, t: TemplateData): RxDraft {
  const k = () => Math.random().toString(36).slice(2, 10);
  return {
    ...d,
    complaints: unique([...d.complaints, ...(t.complaints ?? [])]),
    history: mergeHistory(d.history, t.history),
    generalExam: { ...t.generalExam, ...d.generalExam },
    systemicExam: unique([...d.systemicExam, ...(t.systemicExam ?? [])]),
    investigations: unique([...d.investigations, ...(t.investigations ?? [])]),
    diagnosis: unique([...d.diagnosis, ...(t.diagnosis ?? [])]),
    items: [...d.items, ...(t.items ?? []).map((i) => ({ ...i, key: k() }))],
    advice: unique([...d.advice, ...(t.advice ?? [])]),
    followUpNote: d.followUpNote || t.followUpNote || "",
    referral: d.referral || t.referral || "",
  };
}

function Section({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="flex items-center gap-2">
          <Icon className="size-4 text-brand-600" />
          <span className="card-title">{title}</span>
        </h2>
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

function Vital({ label, unit, value, onChange, placeholder }: { label: string; unit: string; value?: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <span className="relative block">
        <input value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="input input-sm pr-11 tabular-nums" />
        <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[10px] text-slate-400">{unit}</span>
      </span>
    </label>
  );
}

const SIGN_OPTS = ["", "Absent", "Present", "Mild", "Moderate", "Severe"];

function GeneralSign({ label, value, onChange }: { label: string; value?: string; onChange: (v: string) => void }) {
  const present = value && value !== "Absent";
  return (
    <label className="flex items-center justify-between gap-2 rounded-lg px-1 py-0.5 hover:bg-slate-50">
      <span className="truncate text-[13px] whitespace-nowrap text-slate-600">{label}</span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className={clsx(
          "h-7 w-[5.75rem] shrink-0 rounded-md border px-1 text-xs focus:outline-none",
          present ? "border-amber-300 bg-amber-50 text-amber-900" : value === "Absent" ? "border-slate-200 bg-white text-slate-700" : "border-slate-200 bg-white text-slate-400",
        )}
      >
        {SIGN_OPTS.map((o) => (
          <option key={o} value={o}>
            {o || "—"}
          </option>
        ))}
      </select>
    </label>
  );
}

const HIST_TABS: { key: keyof Omit<History, "lmp">; label: string; cat: Category }[] = [
  { key: "past", label: "Past", cat: "past" },
  { key: "drug", label: "Drug", cat: "drug" },
  { key: "family", label: "Family", cat: "family" },
  { key: "social", label: "Personal", cat: "social" },
  { key: "allergy", label: "Allergy", cat: "allergy" },
  { key: "obgyn", label: "OB/GYN", cat: "obgyn" },
];

function HistorySection({
  draft,
  setHist,
  favourites,
  setLmp,
  gender,
}: {
  draft: RxDraft;
  setHist: (k: keyof History, v: string[]) => void;
  favourites: Favs;
  setLmp: (v: string) => void;
  gender?: string;
}) {
  const [tab, setTab] = useState<(typeof HIST_TABS)[number]["key"]>("past");
  const tabs = HIST_TABS.filter((t) => t.key !== "obgyn" || gender !== "Male");
  const current = tabs.find((t) => t.key === tab) ?? tabs[0];

  return (
    <Section icon={HistoryIcon} title="History">
      <div className="-mt-1 mb-3 flex flex-wrap gap-1">
        {tabs.map((t) => {
          const count = draft.history[t.key].length;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={clsx(
                "rounded-md px-2 py-1 text-xs font-medium",
                current.key === t.key ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                t.key === "allergy" && count > 0 && current.key !== t.key && "bg-rose-100 text-rose-700",
              )}
            >
              {t.label}
              {count > 0 && <span className="ml-1 opacity-75">{count}</span>}
            </button>
          );
        })}
      </div>
      <PhraseField
        key={current.key}
        label={`${current.label} history`}
        values={draft.history[current.key]}
        onChange={(x) => setHist(current.key, x)}
        suggestions={favourites[current.cat]}
        saveTo={{ category: current.cat, label: CATEGORIES[current.cat] }}
        tone={current.key === "allergy" ? "danger" : "default"}
      />
      {current.key === "obgyn" && (
        <div className="mt-3 flex items-center gap-2">
          <label className="label mb-0 whitespace-nowrap">LMP</label>
          <input type="date" value={draft.history.lmp ?? ""} onChange={(e) => setLmp(e.target.value)} className="input input-sm w-40" />
          {draft.history.lmp && (
            <span className="text-xs text-slate-500">
              EDD {fmtDate(new Date(new Date(draft.history.lmp).getTime() + 280 * 864e5))}
            </span>
          )}
        </div>
      )}
    </Section>
  );
}

type PastRx = {
  id: string;
  rxNo: string;
  createdAt: string;
  doctor: string;
  diagnosis: string[];
  history: Partial<History>;
  investigations: string[];
  advice: string[];
  items: { id: string; form: string | null; brand: string; generic: string | null; strength: string | null; lines: DoseLine[]; medicineId: string | null }[];
};

function PreviousVisits({
  patientId,
  onClose,
  onCopy,
}: {
  patientId: string;
  onClose: () => void;
  onCopy: (items: RxItem[], extra: { diagnosis: string[]; history: Partial<History> }) => void;
}) {
  const [list, setList] = useState<PastRx[] | null>(null);
  useEffect(() => {
    fetch(`/api/patients/${patientId}/history`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setList)
      .catch(() => setList([]));
  }, [patientId]);

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-slate-900/30" onMouseDown={onClose}>
      <aside className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-900">Previous visits</h2>
          <button type="button" onClick={onClose} className="btn btn-ghost btn-sm px-2" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 space-y-3 overflow-auto p-4">
          {list === null && <p className="text-sm text-slate-500">Loading…</p>}
          {list?.length === 0 && <p className="text-sm text-slate-500">No previous prescriptions for this patient.</p>}
          {list?.map((r) => (
            <article key={r.id} className="rounded-xl border border-slate-200 p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[13px] font-semibold text-slate-800">{fmtDate(r.createdAt)}</p>
                  <p className="text-xs text-slate-500">
                    {r.doctor} · <span className="font-mono">{r.rxNo}</span>
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    onCopy(
                      r.items.map((i) => ({
                        key: Math.random().toString(36).slice(2, 10),
                        medicineId: i.medicineId,
                        form: i.form,
                        brand: i.brand,
                        generic: i.generic,
                        strength: i.strength,
                        lines: i.lines.length ? i.lines.map((l) => ({ ...l })) : [emptyLine()],
                      })),
                      { diagnosis: r.diagnosis, history: r.history },
                    )
                  }
                >
                  <Copy className="size-3.5" /> Copy Rx
                </button>
              </div>
              {r.diagnosis.length > 0 && <p className="mt-2 text-[13px] text-slate-700"><b className="text-slate-500">Dx:</b> {r.diagnosis.join(", ")}</p>}
              <ul className="mt-2 space-y-0.5 text-[13px] text-slate-700">
                {r.items.map((i) => (
                  <li key={i.id}>
                    • {medLabel(i)} <span className="text-slate-500">— <FracText text={i.lines.map(lineText).join("; ")} /></span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </aside>
    </div>
  );
}
