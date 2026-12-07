"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { T, newId, nextMrn } from "@/lib/store";
import type { PatientSummary } from "@/lib/rx-types";

const num = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((v) => (v === "" || v == null ? null : Number(v)))
  .refine((v) => v === null || (Number.isInteger(v) && v >= 0 && v < 200), "Invalid age");

const PatientInput = z.object({
  name: z.string().trim().min(2, "Patient name is required"),
  ageYears: num,
  ageMonths: num,
  ageDays: num,
  gender: z.enum(["Male", "Female", "Other"]),
  phone: z.string().trim().max(20).optional().transform((v) => v || null),
  address: z.string().trim().max(200).optional().transform((v) => v || null),
  bloodGroup: z.string().trim().max(5).optional().transform((v) => v || null),
  guardian: z.string().trim().max(100).optional().transform((v) => v || null),
});

export type PatientInputT = z.input<typeof PatientInput>;
type Result = { ok: true; patient: PatientSummary } | { ok: false; error: string };

function toSummary(p: PatientSummary & Record<string, unknown>): PatientSummary {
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

export async function createPatient(input: PatientInputT): Promise<Result> {
  await requireUser();
  const parsed = PatientInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid data" };
  const d = parsed.data;
  if (d.ageYears == null && d.ageMonths == null && d.ageDays == null)
    return { ok: false, error: "Enter the patient's age" };

  const now = new Date();
  const patient = { id: newId(), mrn: await nextMrn(), ...d, createdAt: now, updatedAt: now };
  await T.patients.insert(patient);
  revalidatePath("/patients");
  return { ok: true, patient: toSummary(patient) };
}

export async function updatePatient(id: string, input: PatientInputT): Promise<Result> {
  await requireUser();
  const parsed = PatientInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid data" };
  const existing = await T.patients.get(id);
  if (!existing) return { ok: false, error: "Patient not found" };
  const patient = { ...existing, ...parsed.data, updatedAt: new Date() };
  await T.patients.update(id, patient);
  revalidatePath(`/patients/${id}`);
  revalidatePath("/patients");
  return { ok: true, patient: toSummary(patient) };
}
