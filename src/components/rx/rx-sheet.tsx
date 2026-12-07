import type { ReactNode } from "react";
import { FracText } from "@/components/frac-text";
import { ageText, bmi, fmtDate } from "@/lib/format";
import { lineText, type DoseLine, type GeneralExam, type History, type Vitals } from "@/lib/rx-types";

type Hospital = {
  name: string;
  nameBn: string | null;
  tagline: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  footer: string | null;
} | null;

type Doctor = {
  name: string;
  nameBn: string | null;
  degrees: string | null;
  designation: string | null;
  department: string | null;
  regNo: string | null;
  chamber: string | null;
  visitHours: string | null;
  phone: string | null;
};

type Patient = {
  name: string;
  mrn: string;
  ageYears: number | null;
  ageMonths: number | null;
  ageDays: number | null;
  gender: string;
  phone: string | null;
  address: string | null;
};

export type SheetRx = {
  rxNo: string;
  createdAt: Date;
  visitType: string;
  ageText: string | null;
  vitals: Vitals;
  complaints: string[];
  history: Partial<History>;
  generalExam: GeneralExam;
  systemicExam: string[];
  investigations: string[];
  diagnosis: string[];
  advice: string[];
  followUpDate: Date | null;
  followUpNote: string | null;
  referral: string | null;
  items: { id: string; form: string | null; brand: string; generic: string | null; strength: string | null; lines: DoseLine[] | null; note: string | null }[];
};

const GENERAL_LABELS: Record<keyof GeneralExam, string> = {
  anaemia: "Anaemia",
  jaundice: "Jaundice",
  oedema: "Oedema",
  cyanosis: "Cyanosis",
  dehydration: "Dehydration",
  lymphNode: "Lymph node",
  clubbing: "Clubbing",
};

const HISTORY_LABELS: [keyof Omit<History, "lmp">, string][] = [
  ["past", "Past H/O"],
  ["drug", "Drug H/O"],
  ["family", "Family H/O"],
  ["social", "Personal H/O"],
  ["obgyn", "OB/GYN H/O"],
];

export function RxSheet({ rx, hospital, doctor, patient }: { rx: SheetRx; hospital: Hospital; doctor: Doctor; patient: Patient }) {
  const v = rx.vitals ?? {};
  const b = bmi(v.height, v.weight);
  const vitals = [
    v.pulse && ["Pulse", `${v.pulse}/min`],
    v.bp && ["BP", `${v.bp} mmHg`],
    v.temp && ["Temp", `${v.temp}°F`],
    v.spo2 && ["SpO₂", `${v.spo2}%`],
    v.rr && ["RR", `${v.rr}/min`],
    v.weight && ["Wt", `${v.weight} kg`],
    v.height && ["Ht", `${v.height} cm`],
    b && ["BMI", b],
  ].filter(Boolean) as [string, string][];
  const general = (Object.keys(GENERAL_LABELS) as (keyof GeneralExam)[])
    .filter((k) => rx.generalExam?.[k])
    .map((k) => `${GENERAL_LABELS[k]}: ${rx.generalExam[k]}`);
  const allergies = (rx.history?.allergy ?? []).filter(Boolean);

  return (
    <article
      className="rx-sheet mx-auto flex min-h-[297mm] w-[210mm] flex-col bg-white text-[12.5px] leading-snug text-slate-900 shadow-[0_8px_30px_rgba(15,23,42,0.12)]"
      style={{ padding: "11mm 12mm 9mm" }}
    >
      {/* Hospital band */}
      <header className="flex items-center justify-between gap-4 border-b-[2.5px] border-brand-700 pb-2.5">
        <div className="flex items-center gap-3">
          <div className="grid size-12 place-items-center rounded-lg bg-brand-700 text-white">
            <span className="font-serif text-2xl font-bold italic">Rx</span>
          </div>
          <div>
            <p className="text-[19px] leading-tight font-bold tracking-tight text-brand-800">{hospital?.name}</p>
            {hospital?.nameBn && <p className="font-bn text-[14px] leading-tight font-semibold text-brand-700">{hospital.nameBn}</p>}
            {hospital?.tagline && <p className="text-[10.5px] text-slate-500 italic">{hospital.tagline}</p>}
          </div>
        </div>
        <div className="text-right text-[10.5px] leading-relaxed text-slate-600">
          {hospital?.address && <p>{hospital.address}</p>}
          {hospital?.phone && <p>Phone: {hospital.phone}</p>}
          {(hospital?.email || hospital?.website) && <p>{[hospital?.email, hospital?.website].filter(Boolean).join(" · ")}</p>}
        </div>
      </header>

      {/* Doctor */}
      <section className="flex items-start justify-between gap-6 py-2.5">
        <div>
          <p className="text-[15px] font-bold text-slate-900">{doctor.name}</p>
          {doctor.degrees && <p className="font-medium text-slate-700">{doctor.degrees}</p>}
          {doctor.designation && <p className="text-slate-600">{doctor.designation}</p>}
          {doctor.department && <p className="text-slate-600">Department of {doctor.department}</p>}
          {doctor.regNo && <p className="text-[11px] text-slate-500">BMDC Reg. No: {doctor.regNo}</p>}
        </div>
        <div className="text-right">
          {doctor.nameBn && <p className="font-bn text-[15px] font-bold text-slate-900">{doctor.nameBn}</p>}
          {doctor.chamber && <p className="text-slate-600">{doctor.chamber}</p>}
          {doctor.visitHours && <p className="text-slate-600">{doctor.visitHours}</p>}
          {doctor.phone && <p className="text-[11px] text-slate-500">{doctor.phone}</p>}
        </div>
      </section>

      {/* Patient strip */}
      <section className="grid grid-cols-[2.4fr_1fr_0.8fr_1.3fr_1.2fr] rounded-md border border-slate-300 text-[11.5px]">
        <Cell label="Patient">{patient.name}</Cell>
        <Cell label="Age">{rx.ageText || ageText(patient)}</Cell>
        <Cell label="Sex">{patient.gender}</Cell>
        <Cell label="MRN">{patient.mrn}</Cell>
        <Cell label="Date" last>{fmtDate(rx.createdAt)}</Cell>
      </section>
      <div className="mt-1 flex justify-between text-[10.5px] text-slate-500">
        <span>
          {patient.phone ? `Mobile: ${patient.phone}` : ""}
          {patient.address ? `${patient.phone ? " · " : ""}${patient.address}` : ""}
        </span>
        <span>
          {rx.visitType} visit · <span className="font-mono">{rx.rxNo}</span>
        </span>
      </div>

      {allergies.length > 0 && (
        <p className="mt-2 rounded border border-rose-300 bg-rose-50 px-2 py-1 text-[11.5px] font-semibold text-rose-800">
          ⚠ Allergy: {allergies.join(", ")}
        </p>
      )}

      {/* Body */}
      <section className="mt-3 grid flex-1 grid-cols-[34%_1fr]">
        <div className="space-y-3 border-r border-slate-300 pr-3.5">
          <Block title="Chief Complaints">
            <List items={rx.complaints} />
          </Block>
          {HISTORY_LABELS.map(([k, label]) =>
            (rx.history?.[k]?.length ?? 0) > 0 ? (
              <Block key={k} title={label}>
                <List items={rx.history[k] as string[]} />
              </Block>
            ) : null,
          )}
          {rx.history?.lmp && (
            <Block title="LMP">
              <p>{fmtDate(rx.history.lmp)}</p>
            </Block>
          )}
          {(vitals.length > 0 || general.length > 0 || rx.systemicExam.length > 0) && (
            <Block title="On Examination">
              {vitals.length > 0 && (
                <div className="grid grid-cols-2 gap-x-2">
                  {vitals.map(([k, val]) => (
                    <p key={k}>
                      <span className="text-slate-500">{k}:</span> <b className="font-semibold">{val}</b>
                    </p>
                  ))}
                </div>
              )}
              {general.length > 0 && <List items={general} className="mt-1" />}
              {rx.systemicExam.length > 0 && <List items={rx.systemicExam} className="mt-1" />}
            </Block>
          )}
          <Block title="Investigations">
            <List items={rx.investigations} />
          </Block>
          <Block title="Diagnosis">
            <List items={rx.diagnosis} bold />
          </Block>
        </div>

        <div className="pl-5">
          <p className="font-serif text-[30px] leading-none font-bold text-brand-800 italic" aria-label="Prescription">R<span className="text-[20px]">x</span></p>
          <ol className="mt-2 space-y-2.5">
            {rx.items.map((i, idx) => (
              <li key={i.id} className="grid grid-cols-[18px_1fr] gap-x-1">
                <span className="font-semibold text-slate-500 tabular-nums">{idx + 1}.</span>
                <div>
                  <p className="text-[13.5px]">
                    <span className="text-slate-600">{i.form} </span>
                    <b className="font-bold">{i.brand}</b> <span>{i.strength}</span>
                    {i.generic && <span className="ml-1.5 text-[10.5px] text-slate-500">({i.generic})</span>}
                  </p>
                  {(i.lines ?? []).map((l, n) => (
                    <p key={n} className="font-bn text-[13px] text-slate-800">
                      {(i.lines?.length ?? 0) > 1 && <span className="text-slate-400">{n === 0 ? "" : "→ "}</span>}
                      <FracText text={lineText(l)} />
                    </p>
                  ))}
                  {i.note && <p className="text-[11px] text-slate-500 italic">{i.note}</p>}
                </div>
              </li>
            ))}
          </ol>

          {rx.advice.length > 0 && (
            <div className="mt-6">
              <p className="mb-1 text-[11px] font-bold tracking-wider text-brand-800 uppercase">Advice / উপদেশ</p>
              <ul className="font-bn space-y-0.5">
                {rx.advice.map((a, i) => (
                  <li key={i}>• {a}</li>
                ))}
              </ul>
            </div>
          )}

          {(rx.followUpDate || rx.followUpNote || rx.referral) && (
            <div className="mt-5 space-y-1 rounded-md bg-brand-50 px-3 py-2">
              {(rx.followUpDate || rx.followUpNote) && (
                <p className="font-bn">
                  <b className="font-sans text-brand-800">Follow-up:</b> {rx.followUpDate ? fmtDate(rx.followUpDate) : ""}
                  {rx.followUpNote ? `${rx.followUpDate ? " — " : ""}${rx.followUpNote}` : ""}
                </p>
              )}
              {rx.referral && (
                <p>
                  <b className="text-brand-800">Referred to:</b> {rx.referral}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-6">
        <div className="flex items-end justify-end">
          <div className="w-56 border-t border-slate-400 pt-1 text-center">
            <p className="font-semibold">{doctor.name}</p>
            <p className="text-[10.5px] text-slate-500">Signature</p>
          </div>
        </div>
        {hospital?.footer && (
          <p className="mt-3 border-t border-slate-200 pt-1.5 text-center text-[10.5px] text-slate-500">{hospital.footer}</p>
        )}
      </footer>
    </article>
  );
}

function Cell({ label, children, last }: { label: string; children: ReactNode; last?: boolean }) {
  return (
    <div className={last ? "px-2 py-1" : "border-r border-slate-300 px-2 py-1"}>
      <p className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase">{label}</p>
      <p className="truncate font-semibold">{children}</p>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-0.5 text-[11px] font-bold tracking-wider text-brand-800 uppercase">{title}</p>
      {children}
    </div>
  );
}

function List({ items, bold, className }: { items: string[]; bold?: boolean; className?: string }) {
  if (!items?.length) return <p className="text-slate-400">—</p>;
  return (
    <ul className={className}>
      {items.map((t, i) => (
        <li key={i} className={bold ? "font-semibold" : undefined}>
          • {t}
        </li>
      ))}
    </ul>
  );
}
