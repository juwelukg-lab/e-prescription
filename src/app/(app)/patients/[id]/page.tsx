import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { T, prescriptionsOf, usersById } from "@/lib/store";
import { normaliseRx } from "@/lib/rx-data";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ageText, fmtDate, fmtDateTime, medLabel } from "@/lib/format";
import { lineText, type History } from "@/lib/rx-types";
import { FracText } from "@/components/frac-text";
import { EditPatientButton } from "./edit-button";
import { FilePlus2, Phone, MapPin, Droplet, User, CalendarDays, AlertTriangle } from "lucide-react";

export async function generateMetadata({ params }: PageProps<"/patients/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = await T.patients.get(id);
  return { title: p?.name ?? "Patient" };
}

export default async function PatientPage({ params }: PageProps<"/patients/[id]">) {
  await requireUser();
  const { id } = await params;
  const [found, rxList, users] = await Promise.all([T.patients.get(id), prescriptionsOf(id), usersById()]);
  const patient = found && {
    ...found,
    prescriptions: rxList.map(normaliseRx).map((r) => ({ ...r, items: r.items!, doctor: { name: users.get(r.doctorId)?.name ?? "—" } })),
  };
  if (!patient) notFound();

  const latest = patient.prescriptions[0];
  const hist = (latest?.history ?? {}) as Partial<History>;
  const allergies = (hist.allergy ?? []).filter((a) => !/no known/i.test(a));
  const chronic = [...(hist.past ?? [])];

  return (
    <>
      <PageHeader
        title={patient.name}
        subtitle={<span className="font-mono">MRN {patient.mrn}</span>}
        actions={
          <>
            <EditPatientButton patient={patient} />
            <Link href={`/prescriptions/new?patient=${patient.id}`} className="btn btn-primary">
              <FilePlus2 className="size-4" /> New Prescription
            </Link>
          </>
        }
      />
      <main className="grid gap-6 p-6 xl:grid-cols-[320px_1fr]">
        <aside className="space-y-4">
          <div className="card p-4">
            <dl className="space-y-2.5 text-[13px]">
              <Row icon={User} label="Age / Sex">{ageText(patient)} · {patient.gender}</Row>
              <Row icon={Phone} label="Mobile">{patient.phone || "—"}</Row>
              <Row icon={Droplet} label="Blood group">{patient.bloodGroup || "—"}</Row>
              <Row icon={MapPin} label="Address">{patient.address || "—"}</Row>
              {patient.guardian && <Row icon={User} label="Guardian">{patient.guardian}</Row>}
              <Row icon={CalendarDays} label="Registered">{fmtDate(patient.createdAt)}</Row>
            </dl>
          </div>
          {allergies.length > 0 && (
            <div className="card border-rose-200 bg-rose-50 p-4">
              <p className="flex items-center gap-1.5 text-[13px] font-semibold text-rose-800">
                <AlertTriangle className="size-4" /> Allergies
              </p>
              <p className="mt-1 text-[13px] text-rose-800">{allergies.join(", ")}</p>
            </div>
          )}
          {chronic.length > 0 && (
            <div className="card p-4">
              <p className="card-title mb-1.5">Past history</p>
              <ul className="space-y-0.5 text-[13px] text-slate-700">
                {chronic.map((c) => (
                  <li key={c}>• {c}</li>
                ))}
              </ul>
            </div>
          )}
        </aside>

        <section>
          <h2 className="card-title mb-3">Visit history · {patient.prescriptions.length}</h2>
          {patient.prescriptions.length === 0 ? (
            <div className="card p-10 text-center text-sm text-slate-500">No prescriptions yet for this patient.</div>
          ) : (
            <ol className="relative space-y-4 border-l-2 border-brand-100 pl-6">
              {patient.prescriptions.map((r) => (
                <li key={r.id} className="relative">
                  <span className="absolute top-4 -left-[31px] size-3 rounded-full border-2 border-white bg-brand-500 ring-2 ring-brand-100" />
                  <article className="card p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {fmtDateTime(r.createdAt)}
                          <span className="badge ml-2 bg-slate-100 text-slate-600">{r.visitType}</span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {r.doctor.name} · <span className="font-mono">{r.rxNo}</span>
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        <Link href={`/prescriptions/new?patient=${patient.id}&from=${r.id}`} className="btn btn-secondary btn-sm">
                          Follow-up Rx
                        </Link>
                        <Link href={`/prescriptions/${r.id}`} className="btn btn-secondary btn-sm">
                          View / Print
                        </Link>
                      </div>
                    </div>
                    <div className="mt-3 grid gap-4 text-[13px] md:grid-cols-2">
                      <div className="space-y-1.5">
                        {r.complaints!.length > 0 && (
                          <p><b className="text-slate-500">C/C:</b> {r.complaints!.join(", ")}</p>
                        )}
                        {r.diagnosis!.length > 0 && (
                          <p><b className="text-slate-500">Dx:</b> <span className="font-medium">{r.diagnosis!.join(", ")}</span></p>
                        )}
                        {r.investigations!.length > 0 && (
                          <p><b className="text-slate-500">Ix:</b> {r.investigations!.join(", ")}</p>
                        )}
                        {r.followUpDate && <p><b className="text-slate-500">Follow-up:</b> {fmtDate(r.followUpDate)}</p>}
                      </div>
                      <ul className="space-y-0.5">
                        {r.items.map((i) => (
                          <li key={i.id}>
                            <span className="font-medium">{medLabel(i)}</span>{" "}
                            <span className="text-slate-500"><FracText text={(i.lines ?? []).map(lineText).join("; ")} /></span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                </li>
              ))}
            </ol>
          )}
        </section>
      </main>
    </>
  );
}

function Row({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-slate-400" />
      <div>
        <dt className="text-[11px] text-slate-500">{label}</dt>
        <dd className="text-slate-800">{children}</dd>
      </div>
    </div>
  );
}
