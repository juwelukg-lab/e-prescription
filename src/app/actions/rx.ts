"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { T, newId, nextRxNo, type Favourite } from "@/lib/store";
import { ageText } from "@/lib/format";
import { CATEGORIES, type Category } from "@/lib/catalog";
import type { RxDraft, TemplateData } from "@/lib/rx-types";

const str = z.string().trim().max(500);
const list = z.array(z.string().trim().min(1).max(500)).max(100);
const opt = z.string().trim().max(200).optional();

const Draft = z.object({
  id: z.string().optional(),
  patientId: z.string().min(1, "Select a patient first"),
  visitType: z.enum(["New", "Follow-up", "Report"]),
  vitals: z.object({ pulse: opt, bp: opt, temp: opt, spo2: opt, rr: opt, height: opt, weight: opt }),
  complaints: list,
  history: z.object({
    past: list,
    drug: list,
    family: list,
    social: list,
    allergy: list,
    obgyn: list,
    lmp: z.string().max(10).optional(),
  }),
  generalExam: z.object({
    anaemia: opt,
    jaundice: opt,
    oedema: opt,
    cyanosis: opt,
    dehydration: opt,
    lymphNode: opt,
    clubbing: opt,
  }),
  systemicExam: list,
  investigations: list,
  diagnosis: list,
  items: z
    .array(
      z.object({
        key: z.string(),
        medicineId: z.string().nullish(),
        form: z.string().max(30).nullish(),
        brand: z.string().trim().min(1).max(200),
        generic: z.string().max(200).nullish(),
        strength: z.string().max(100).nullish(),
        lines: z
          .array(
            z.object({
              dose: z.string().trim().max(100),
              duration: z.string().trim().max(100),
              instruction: z.string().trim().max(200),
              others: z.string().trim().max(200),
            }),
          )
          .max(10),
        note: z.string().max(300).optional(),
      }),
    )
    .max(60),
  advice: list,
  followUpDate: z.string().max(10),
  followUpNote: str,
  referral: str,
  notes: z.string().max(2000),
});

type SaveResult = { ok: true; id: string } | { ok: false; error: string };

/** Remember phrases the doctor used so they rank first next time (two Sheets calls at most). */
async function learn(doctorId: string, d: z.infer<typeof Draft>) {
  const used: [Category, string[]][] = [
    ["complaint", d.complaints],
    ["past", d.history.past],
    ["drug", d.history.drug],
    ["family", d.history.family],
    ["social", d.history.social],
    ["allergy", d.history.allergy],
    ["obgyn", d.history.obgyn],
    ["systemic", d.systemicExam],
    ["investigation", d.investigations],
    ["diagnosis", d.diagnosis],
    ["advice", d.advice],
    ["dose", d.items.flatMap((i) => i.lines.map((l) => l.dose))],
    ["duration", d.items.flatMap((i) => i.lines.map((l) => l.duration))],
    ["instruction", d.items.flatMap((i) => i.lines.map((l) => l.instruction))],
    ["others", d.items.flatMap((i) => i.lines.map((l) => l.others))],
    ["followup", [d.followUpNote]],
  ];
  const mine = new Map(
    (await T.favourites.all()).filter((f) => f.doctorId === doctorId).map((f) => [f.category + "\u0000" + f.text, f]),
  );
  const updates: { id: string; patch: Partial<Favourite> }[] = [];
  const inserts: Favourite[] = [];
  const now = new Date();
  for (const [category, texts] of used) {
    for (const text of new Set(texts.map((t) => t.trim()).filter((t) => t && t.length <= 200))) {
      const existing = mine.get(category + "\u0000" + text);
      if (existing) updates.push({ id: existing.id, patch: { useCount: (existing.useCount ?? 0) + 1 } });
      else inserts.push({ id: newId(), doctorId, category, text, useCount: 1, pinned: false, createdAt: now });
    }
  }
  await Promise.all([T.favourites.updateMany(updates), T.favourites.insert(...inserts)]);
}

export async function savePrescription(draft: RxDraft): Promise<SaveResult> {
  const user = await requireUser();
  const parsed = Draft.safeParse(draft);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid prescription" };
  const d = parsed.data;

  if (d.items.length === 0 && d.advice.length === 0 && d.investigations.length === 0)
    return { ok: false, error: "Add at least one medicine, investigation or advice before saving." };

  const patient = await T.patients.get(d.patientId);
  if (!patient) return { ok: false, error: "Patient not found" };

  const existing = d.id ? await T.prescriptions.get(d.id) : null;
  if (d.id) {
    if (!existing) return { ok: false, error: "Prescription not found" };
    if (existing.doctorId !== user.id && user.role !== "ADMIN")
      return { ok: false, error: "Only the prescribing doctor can edit this prescription." };
  }

  const weight = parseFloat(d.vitals.weight ?? "");
  const now = new Date();
  const data = {
    patientId: d.patientId,
    visitType: d.visitType,
    ageText: ageText(patient),
    weightKg: Number.isFinite(weight) ? weight : null,
    vitals: d.vitals as Record<string, string>,
    complaints: d.complaints,
    history: d.history as Record<string, unknown>,
    generalExam: d.generalExam as Record<string, string>,
    systemicExam: d.systemicExam,
    investigations: d.investigations,
    diagnosis: d.diagnosis,
    advice: d.advice,
    items: d.items.map((i, idx) => ({
      id: newId(),
      sortOrder: idx,
      medicineId: i.medicineId || null,
      form: i.form || null,
      brand: i.brand,
      generic: i.generic || null,
      strength: i.strength || null,
      // Drop blank dosage lines; keep at most what was entered.
      lines: i.lines.filter((l) => l.dose || l.duration || l.instruction || l.others),
      note: i.note || null,
    })),
    followUpDate: d.followUpDate ? new Date(d.followUpDate + "T00:00:00") : null,
    followUpNote: d.followUpNote || null,
    referral: d.referral || null,
    notes: d.notes || null,
    updatedAt: now,
  };

  let id: string;
  if (existing) {
    id = existing.id;
    await T.prescriptions.update(id, data);
  } else {
    id = newId();
    await T.prescriptions.insert({ ...data, id, rxNo: await nextRxNo(), doctorId: user.id, createdAt: now });
  }
  await Promise.all([learn(user.id, d), T.patients.update(patient.id, { updatedAt: now })]);

  revalidatePath("/");
  revalidatePath("/prescriptions");
  revalidatePath(`/patients/${d.patientId}`);
  return { ok: true, id };
}

export async function deletePrescription(id: string) {
  const user = await requireUser();
  const rx = await T.prescriptions.get(id);
  if (!rx) return { ok: false as const, error: "Not found" };
  if (rx.doctorId !== user.id && user.role !== "ADMIN") return { ok: false as const, error: "Not allowed" };
  await T.prescriptions.remove(id);
  revalidatePath("/prescriptions");
  revalidatePath("/");
  return { ok: true as const };
}

/* ---------------- Templates ---------------- */

export async function saveTemplate(name: string, data: TemplateData) {
  const user = await requireUser();
  const clean = name.trim().slice(0, 80);
  if (!clean) return { ok: false as const, error: "Template name is required" };
  const now = new Date();
  const existing = (await T.templates.all()).find((t) => t.doctorId === user.id && t.name === clean);
  let id: string;
  if (existing) {
    id = existing.id;
    await T.templates.update(id, { data, updatedAt: now });
  } else {
    id = newId();
    await T.templates.insert({ id, doctorId: user.id, name: clean, data, createdAt: now, updatedAt: now });
  }
  revalidatePath("/settings");
  return { ok: true as const, template: { id, name: clean } };
}

export async function getTemplate(id: string) {
  const user = await requireUser();
  const t = await T.templates.get(id);
  return t && t.doctorId === user.id ? (t.data as TemplateData) : null;
}

export async function deleteTemplate(id: string) {
  const user = await requireUser();
  const t = await T.templates.get(id);
  if (t && t.doctorId === user.id) await T.templates.remove(id);
  revalidatePath("/settings");
  return { ok: true as const };
}

/* ---------------- Favourites ---------------- */

export async function addFavourite(category: string, text: string) {
  const user = await requireUser();
  if (!(category in CATEGORIES)) return { ok: false as const, error: "Bad category" };
  const t = text.trim().slice(0, 200);
  if (!t) return { ok: false as const, error: "Empty" };
  const exists = (await T.favourites.all()).some((f) => f.doctorId === user.id && f.category === category && f.text === t);
  if (!exists) {
    await T.favourites.insert({ id: newId(), doctorId: user.id, category, text: t, useCount: 0, pinned: false, createdAt: new Date() });
  }
  revalidatePath("/settings");
  return { ok: true as const };
}

export async function deleteFavourite(id: string) {
  const user = await requireUser();
  const f = await T.favourites.get(id);
  if (f && (f.doctorId === user.id || user.role === "ADMIN")) await T.favourites.remove(id);
  revalidatePath("/settings");
  return { ok: true as const };
}

export async function togglePinFavourite(id: string) {
  const user = await requireUser();
  const f = await T.favourites.get(id);
  if (f && f.doctorId === user.id) await T.favourites.update(id, { pinned: !f.pinned });
  revalidatePath("/settings");
  return { ok: true as const };
}
