import "server-only";
import { Table, newId } from "./sheets";
import { STARTER, type Category } from "./catalog";
import { STARTER_MEDICINES } from "./starter-medicines";
import type { RxItemStored } from "./rx-types";
import { isoDay } from "./format";

/* ---------------- entity types ---------------- */

export type Hospital = {
  id: string;
  name: string;
  nameBn: string | null;
  tagline: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  footer: string | null;
  updatedAt: Date | null;
};

export type User = {
  id: string;
  username: string;
  passwordHash: string | null;
  mustSetPassword: boolean;
  role: string; // ADMIN | DOCTOR
  name: string;
  nameBn: string | null;
  degrees: string | null;
  designation: string | null;
  department: string | null;
  regNo: string | null;
  phone: string | null;
  chamber: string | null;
  visitHours: string | null;
  active: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type Patient = {
  id: string;
  mrn: string;
  name: string;
  ageYears: number | null;
  ageMonths: number | null;
  ageDays: number | null;
  gender: string;
  phone: string | null;
  address: string | null;
  bloodGroup: string | null;
  guardian: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type Medicine = {
  id: string;
  brand: string;
  generic: string;
  strength: string | null;
  form: string | null;
  manufacturer: string | null;
  active: boolean;
  createdAt: Date | null;
};

export type Prescription = {
  id: string;
  rxNo: string;
  patientId: string;
  doctorId: string;
  visitType: string;
  ageText: string | null;
  weightKg: number | null;
  vitals: Record<string, string> | null;
  complaints: string[] | null;
  history: Record<string, unknown> | null;
  generalExam: Record<string, string> | null;
  systemicExam: string[] | null;
  investigations: string[] | null;
  diagnosis: string[] | null;
  advice: string[] | null;
  items: RxItemStored[] | null;
  followUpDate: Date | null;
  followUpNote: string | null;
  referral: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type Template = { id: string; doctorId: string; name: string; data: unknown; createdAt: Date | null; updatedAt: Date | null };

export type Favourite = {
  id: string;
  doctorId: string | null;
  category: string;
  text: string;
  useCount: number | null;
  pinned: boolean;
  createdAt: Date | null;
};

type Counter = { id: string; value: number | null };

/* ---------------- tables ---------------- */

export const T = {
  hospital: new Table<Hospital>("Hospital", {
    id: "string", name: "string", nameBn: "string", tagline: "string", address: "string", phone: "string",
    email: "string", website: "string", footer: "string", updatedAt: "date",
  }),
  users: new Table<User>("Users", {
    id: "string", username: "string", passwordHash: "string", mustSetPassword: "bool", role: "string", name: "string",
    nameBn: "string", degrees: "string", designation: "string", department: "string", regNo: "string", phone: "string",
    chamber: "string", visitHours: "string", active: "bool", createdAt: "date", updatedAt: "date",
  }),
  patients: new Table<Patient>("Patients", {
    id: "string", mrn: "string", name: "string", ageYears: "number", ageMonths: "number", ageDays: "number",
    gender: "string", phone: "string", address: "string", bloodGroup: "string", guardian: "string",
    createdAt: "date", updatedAt: "date",
  }),
  medicines: new Table<Medicine>("Medicines", {
    id: "string", brand: "string", generic: "string", strength: "string", form: "string", manufacturer: "string",
    active: "bool", createdAt: "date",
  }, 120_000), // ~21k rows: cached on its own for 2 minutes instead of joining the 5-second snapshot
  prescriptions: new Table<Prescription>("Prescriptions", {
    id: "string", rxNo: "string", patientId: "string", doctorId: "string", visitType: "string", ageText: "string",
    weightKg: "number", vitals: "json", complaints: "json", history: "json", generalExam: "json", systemicExam: "json",
    investigations: "json", diagnosis: "json", advice: "json", items: "json", followUpDate: "date",
    followUpNote: "string", referral: "string", notes: "string", createdAt: "date", updatedAt: "date",
  }),
  templates: new Table<Template>("Templates", {
    id: "string", doctorId: "string", name: "string", data: "json", createdAt: "date", updatedAt: "date",
  }),
  favourites: new Table<Favourite>("Favourites", {
    id: "string", doctorId: "string", category: "string", text: "string", useCount: "number", pinned: "bool", createdAt: "date",
  }),
  counters: new Table<Counter>("Counters", { id: "string", value: "number" }),
};

export { newId };

/* ---------------- first-run setup ---------------- */

let setupDone: Promise<void> | null = null;

/** Creates the tabs and starter data on an empty spreadsheet. Safe to call on every request. */
export function ensureSetup(): Promise<void> {
  if (!setupDone) {
    setupDone = (async () => {
      const now = new Date();
      const [users, hospital, meds, favs] = await Promise.all([
        T.users.all(),
        T.hospital.all(),
        T.medicines.all(),
        T.favourites.all(),
        T.patients.all(),
        T.prescriptions.all(),
        T.templates.all(),
        T.counters.all(),
      ]);
      if (users.length === 0) {
        // The first admin has no password yet; it is chosen at first sign-in.
        await T.users.insert({
          id: newId(), username: "admin", passwordHash: null, mustSetPassword: true, role: "ADMIN",
          name: "Administrator", nameBn: null, degrees: null, designation: "Administrator", department: null,
          regNo: null, phone: null, chamber: null, visitHours: null, active: true, createdAt: now, updatedAt: now,
        });
      }
      if (hospital.length === 0) {
        await T.hospital.insert({
          id: "1", name: "Hospital Name", nameBn: null, tagline: null, address: null, phone: null,
          email: null, website: null, footer: "Please bring this prescription on your next visit.", updatedAt: now,
        });
      }
      if (meds.length === 0) {
        await T.medicines.insert(
          ...STARTER_MEDICINES.map(([form, brand, strength, generic, manufacturer]) => ({
            id: newId(), form, brand, strength, generic, manufacturer, active: true, createdAt: now,
          })),
        );
      }
      // Starter phrases for any category that has no shared list yet (new categories get filled on upgrade).
      const sharedCats = new Set(favs.filter((f) => !f.doctorId).map((f) => f.category));
      const missing = (Object.entries(STARTER) as [Category, string[]][]).filter(([category]) => !sharedCats.has(category));
      if (missing.length) {
        await T.favourites.insert(
          ...missing.flatMap(([category, list]) =>
            list.map((text) => ({ id: newId(), doctorId: null, category, text, useCount: 0, pinned: false, createdAt: now })),
          ),
        );
      }
    })().catch((e) => {
      setupDone = null;
      throw e;
    });
  }
  return setupDone;
}

/* ---------------- numbering ---------------- */

async function nextCounter(key: string): Promise<number> {
  const rows = await T.counters.all();
  const row = rows.find((r) => r.id === key);
  const value = (row?.value ?? 0) + 1;
  if (row) await T.counters.update(key, { value });
  else await T.counters.insert({ id: key, value });
  return value;
}

/** MRN like 2612-000123 (yyMM-serial; the serial never resets). */
export async function nextMrn() {
  const yymm = isoDay().slice(2, 7).replace("-", "");
  for (;;) {
    const mrn = `${yymm}-${String(await nextCounter("mrn")).padStart(6, "0")}`;
    if (!(await T.patients.all()).some((p) => p.mrn === mrn)) return mrn;
  }
}

/** Prescription number like RX-261207-0004 (serial resets daily). */
export async function nextRxNo() {
  const day = isoDay().slice(2).replace(/-/g, "");
  for (;;) {
    const rxNo = `RX-${day}-${String(await nextCounter(`rx:${day}`)).padStart(4, "0")}`;
    if (!(await T.prescriptions.all()).some((p) => p.rxNo === rxNo)) return rxNo;
  }
}

/* ---------------- convenience queries ---------------- */

export async function getHospital() {
  await ensureSetup();
  return (await T.hospital.all())[0] ?? null;
}

export async function findUserByUsername(username: string) {
  await ensureSetup();
  return (await T.users.all()).find((u) => u.username === username) ?? null;
}

const has = (v: string | null | undefined, q: string) => !!v && v.toLowerCase().includes(q);

export async function searchPatients(q: string) {
  const s = q.trim().toLowerCase();
  const all = await T.patients.all();
  return all
    .filter((p) => !s || has(p.mrn, s) || has(p.name, s) || has(p.phone, s))
    .sort((a, b) => +b.updatedAt - +a.updatedAt);
}

export async function prescriptionsOf(patientId: string) {
  return (await T.prescriptions.all())
    .filter((r) => r.patientId === patientId)
    .sort((a, b) => +b.createdAt - +a.createdAt);
}

export async function usersById() {
  return new Map((await T.users.all()).map((u) => [u.id, u]));
}

export async function patientsById() {
  return new Map((await T.patients.all()).map((p) => [p.id, p]));
}
