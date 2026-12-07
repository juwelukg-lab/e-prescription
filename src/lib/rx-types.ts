// Shared shapes for a prescription draft (client) and its stored form (server).

export type Vitals = {
  pulse?: string;
  bp?: string;
  temp?: string;
  spo2?: string;
  rr?: string;
  height?: string; // cm
  weight?: string; // kg
};

export type GeneralExam = {
  anaemia?: string;
  jaundice?: string;
  oedema?: string;
  cyanosis?: string;
  dehydration?: string;
  lymphNode?: string;
  clubbing?: string;
};

export type History = {
  past: string[];
  drug: string[];
  family: string[];
  social: string[];
  allergy: string[];
  obgyn: string[];
  lmp?: string; // yyyy-mm-dd
};

/** One dosage line. A medicine can have several, e.g. a tapering course. */
export type DoseLine = {
  dose: string;
  duration: string;
  instruction: string;
  others: string;
};

export const emptyLine = (): DoseLine => ({ dose: "", duration: "", instruction: "", others: "" });

export type RxItem = {
  key: string;
  medicineId?: string | null;
  form?: string | null;
  brand: string;
  generic?: string | null;
  strength?: string | null;
  lines: DoseLine[];
  note?: string;
};

/** Dosage lines of a stored item; older records kept a single dose/duration/instruction. */
export function linesOf(i: { lines?: DoseLine[] | null; dose?: string | null; duration?: string | null; instruction?: string | null }): DoseLine[] {
  if (i.lines?.length) return i.lines;
  if (i.dose || i.duration || i.instruction) {
    return [{ dose: i.dose ?? "", duration: i.duration ?? "", instruction: i.instruction ?? "", others: "" }];
  }
  return [];
}

/** "1+0+1 — খাবার পরে — 7 days — others" for display/printing. */
export const lineText = (l: DoseLine) => [l.dose, l.instruction, l.duration, l.others].map((s) => s?.trim()).filter(Boolean).join("  —  ");

export type RxDraft = {
  id?: string;
  patientId: string | null;
  visitType: "New" | "Follow-up" | "Report";
  vitals: Vitals;
  complaints: string[];
  history: History;
  generalExam: GeneralExam;
  systemicExam: string[];
  investigations: string[];
  diagnosis: string[];
  items: RxItem[];
  advice: string[];
  followUpDate: string; // yyyy-mm-dd or ""
  followUpNote: string;
  referral: string;
  notes: string;
};

export type TemplateData = Omit<RxDraft, "id" | "patientId" | "followUpDate" | "vitals">;

export const emptyHistory = (): History => ({
  past: [],
  drug: [],
  family: [],
  social: [],
  allergy: [],
  obgyn: [],
});

export const emptyDraft = (): RxDraft => ({
  patientId: null,
  visitType: "New",
  vitals: {},
  complaints: [],
  history: emptyHistory(),
  generalExam: {},
  systemicExam: [],
  investigations: [],
  diagnosis: [],
  items: [],
  advice: [],
  followUpDate: "",
  followUpNote: "",
  referral: "",
  notes: "",
});

export type PatientSummary = {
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
};

export type MedicineHit = {
  id: string;
  brand: string;
  generic: string;
  strength: string | null;
  form: string | null;
  manufacturer: string | null;
};

/** A medicine line as stored inside a prescription row. */
export type RxItemStored = {
  id: string;
  sortOrder: number;
  medicineId: string | null;
  form: string | null;
  brand: string;
  generic: string | null;
  strength: string | null;
  lines: DoseLine[] | null;
  /** Legacy single-line fields (records saved before multi-line dosing). */
  dose?: string | null;
  duration?: string | null;
  instruction?: string | null;
  note: string | null;
};
