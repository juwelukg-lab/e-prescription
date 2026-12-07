import "server-only";
import { T, type Patient, type Prescription, type User } from "./store";
import { CATEGORIES, type Category } from "./catalog";
import { emptyDraft, emptyHistory, emptyLine, linesOf, type History, type PatientSummary, type RxDraft } from "./rx-types";
import { isoDay } from "./format";

/** Doctor's own phrases first (pinned, then most used), then the shared hospital list. */
export async function getFavourites(doctorId: string): Promise<Record<Category, string[]>> {
  const rows = (await T.favourites.all()).filter((f) => f.doctorId === doctorId || !f.doctorId);
  const rank = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
    Number(b.pinned) - Number(a.pinned) || (b.useCount ?? 0) - (a.useCount ?? 0);
  const out = Object.fromEntries(Object.keys(CATEGORIES).map((k) => [k, [] as string[]])) as Record<Category, string[]>;
  const seen = new Set<string>();
  const ordered = [...rows.filter((r) => r.doctorId).sort(rank), ...rows.filter((r) => !r.doctorId).sort(rank)];
  for (const r of ordered) {
    const k = r.category + "\u0000" + r.text.toLowerCase();
    if (seen.has(k) || !(r.category in out)) continue;
    seen.add(k);
    out[r.category as Category].push(r.text);
  }
  return out;
}

export async function getTemplates(doctorId: string) {
  return (await T.templates.all())
    .filter((t) => t.doctorId === doctorId)
    .map((t) => ({ id: t.id, name: t.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function toPatientSummary(p: Patient): PatientSummary {
  return {
    id: p.id,
    mrn: p.mrn,
    name: p.name,
    ageYears: p.ageYears,
    ageMonths: p.ageMonths,
    ageDays: p.ageDays,
    gender: p.gender,
    phone: p.phone,
    address: p.address,
    bloodGroup: p.bloodGroup,
  };
}

export type FullRx = Prescription & { patient: Patient; doctor: User };

/** Normalises JSON columns so callers never see nulls. */
export function normaliseRx(rx: Prescription): Prescription {
  return {
    ...rx,
    vitals: rx.vitals ?? {},
    complaints: rx.complaints ?? [],
    history: rx.history ?? {},
    generalExam: rx.generalExam ?? {},
    systemicExam: rx.systemicExam ?? [],
    investigations: rx.investigations ?? [],
    diagnosis: rx.diagnosis ?? [],
    advice: rx.advice ?? [],
    items: [...(rx.items ?? [])].sort((a, b) => a.sortOrder - b.sortOrder).map((i) => ({ ...i, lines: linesOf(i) })),
  };
}

export async function loadRx(id: string): Promise<FullRx | null> {
  const rx = await T.prescriptions.get(id);
  if (!rx) return null;
  const [patient, doctor] = await Promise.all([T.patients.get(rx.patientId), T.users.get(rx.doctorId)]);
  if (!patient || !doctor) return null;
  return { ...normaliseRx(rx), patient, doctor };
}

export function rxToDraft(rx: Prescription, mode: "edit" | "followup"): RxDraft {
  const r = normaliseRx(rx);
  const base = emptyDraft();
  const history = { ...emptyHistory(), ...(r.history as Partial<History>) };
  const items = r.items!.map((i) => ({
    key: i.id,
    medicineId: i.medicineId,
    form: i.form,
    brand: i.brand,
    generic: i.generic,
    strength: i.strength,
    lines: linesOf(i).length ? linesOf(i) : [emptyLine()],
    note: i.note ?? "",
  }));

  if (mode === "followup") {
    // Carry forward the chronic picture; the visit-specific findings start fresh.
    return { ...base, patientId: r.patientId, visitType: "Follow-up", history, diagnosis: r.diagnosis!, items, advice: r.advice! };
  }

  return {
    id: r.id,
    patientId: r.patientId,
    visitType: (r.visitType as RxDraft["visitType"]) || "New",
    vitals: r.vitals as RxDraft["vitals"],
    complaints: r.complaints!,
    history,
    generalExam: r.generalExam as RxDraft["generalExam"],
    systemicExam: r.systemicExam!,
    investigations: r.investigations!,
    diagnosis: r.diagnosis!,
    items,
    advice: r.advice!,
    followUpDate: r.followUpDate ? isoDay(r.followUpDate) : "",
    followUpNote: r.followUpNote ?? "",
    referral: r.referral ?? "",
    notes: r.notes ?? "",
  };
}

/** Pre-fill a new visit with the patient's standing history from their latest prescription. */
export async function latestHistory(patientId: string): Promise<History | null> {
  const last = (await T.prescriptions.all())
    .filter((r) => r.patientId === patientId)
    .sort((a, b) => +b.createdAt - +a.createdAt)[0];
  return last ? { ...emptyHistory(), ...((last.history ?? {}) as Partial<History>), lmp: undefined } : null;
}
