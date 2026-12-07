"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { T, newId } from "@/lib/store";
import { requireAdmin, requireUser } from "@/lib/auth";

export type FormState = { ok?: boolean; error?: string; message?: string };

const s = (max = 200) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

function fd(formData: FormData) {
  return Object.fromEntries([...formData.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
}

/* ---------- Hospital letterhead ---------- */

const HospitalInput = z.object({
  name: z.string().trim().min(2, "Hospital name is required").max(150),
  nameBn: s(150),
  tagline: s(200),
  address: s(300),
  phone: s(100),
  email: s(100),
  website: s(100),
  footer: s(300),
});

export async function updateHospital(_p: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = HospitalInput.safeParse(fd(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const existing = (await T.hospital.all())[0];
  if (existing) await T.hospital.update(existing.id, { ...parsed.data, updatedAt: new Date() });
  else await T.hospital.insert({ id: "1", ...parsed.data, updatedAt: new Date() });
  revalidatePath("/", "layout");
  return { ok: true, message: "Hospital details saved." };
}

/* ---------- Doctor profile ---------- */

const ProfileInput = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  nameBn: s(120),
  degrees: s(250),
  designation: s(150),
  department: s(100),
  regNo: s(50),
  phone: s(50),
  chamber: s(150),
  visitHours: s(150),
});

export async function updateProfile(_p: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = ProfileInput.safeParse(fd(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  await T.users.update(user.id, { ...parsed.data, updatedAt: new Date() });
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile saved." };
}

export async function changePassword(_p: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (next.length < 8) return { error: "New password must be at least 8 characters." };
  if (next !== confirm) return { error: "New passwords do not match." };
  const u = await T.users.get(user.id);
  if (!u?.passwordHash || !(await bcrypt.compare(current, u.passwordHash))) return { error: "Current password is incorrect." };
  await T.users.update(user.id, { passwordHash: await bcrypt.hash(next, 10), updatedAt: new Date() });
  return { ok: true, message: "Password changed." };
}

/* ---------- Users (admin) ---------- */

const NewUser = ProfileInput.extend({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,30}$/, "User ID: 3–30 letters, digits, dot, dash or underscore"),
  password: z.string().min(8, "Temporary password must be at least 8 characters"),
  role: z.enum(["ADMIN", "DOCTOR"]),
});

export async function createUser(_p: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = NewUser.safeParse(fd(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { password, ...rest } = parsed.data;
  if ((await T.users.all()).some((u) => u.username === rest.username)) return { error: "That user ID is taken." };
  const now = new Date();
  await T.users.insert({
    id: newId(), ...rest, passwordHash: await bcrypt.hash(password, 10), mustSetPassword: true,
    active: true, createdAt: now, updatedAt: now,
  });
  revalidatePath("/settings/users");
  return { ok: true, message: `User ${rest.username} created. They will choose their own password at first sign-in.` };
}

export async function setUserActive(id: string, active: boolean) {
  const me = await requireAdmin();
  if (id === me.id) return { ok: false as const, error: "You cannot deactivate yourself." };
  await T.users.update(id, { active, updatedAt: new Date() });
  revalidatePath("/settings/users");
  return { ok: true as const };
}

export async function resetUserPassword(id: string, password: string) {
  await requireAdmin();
  if (password.length < 8) return { ok: false as const, error: "Password must be at least 8 characters." };
  // Temporary password: the user must replace it at next sign-in.
  await T.users.update(id, { passwordHash: await bcrypt.hash(password, 10), mustSetPassword: true, updatedAt: new Date() });
  return { ok: true as const };
}

/* ---------- Medicines ---------- */

const MedInput = z.object({
  brand: z.string().trim().min(1, "Brand name is required").max(120),
  generic: z.string().trim().min(1, "Generic name is required").max(200),
  strength: s(80),
  form: s(30),
  manufacturer: s(120),
});

export async function saveMedicine(_p: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const parsed = MedInput.safeParse(fd(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const id = String(formData.get("id") ?? "");
  if (id) await T.medicines.update(id, parsed.data);
  else await T.medicines.insert({ id: newId(), ...parsed.data, active: true, createdAt: new Date() });
  revalidatePath("/medicines");
  return { ok: true, message: id ? "Medicine updated." : "Medicine added." };
}

export async function setMedicineActive(id: string, active: boolean) {
  await requireUser();
  await T.medicines.update(id, { active });
  revalidatePath("/medicines");
  return { ok: true as const };
}

/** CSV / TSV lines: form, brand, strength, generic, manufacturer */
export async function importMedicines(_p: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const text = String(formData.get("csv") ?? "");
  const rows = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split(l.includes("\t") ? "\t" : ",").map((c) => c.trim().replace(/^"|"$/g, "")));
  const data = rows
    .filter((r) => r.length >= 4 && r[1] && r[3] && r[1].toLowerCase() !== "brand")
    .map(([form, brand, strength, generic, manufacturer]) => ({
      form: form || null,
      brand,
      strength: strength || null,
      generic,
      manufacturer: manufacturer || null,
    }));
  if (data.length === 0) return { error: "No valid rows found. Use: form, brand, strength, generic, manufacturer" };
  const now = new Date();
  await T.medicines.insert(...data.map((m) => ({ id: newId(), ...m, active: true, createdAt: now })));
  revalidatePath("/medicines");
  return { ok: true, message: `Imported ${data.length} medicine${data.length === 1 ? "" : "s"}.` };
}
