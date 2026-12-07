import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getHospital } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { loadRx } from "@/lib/rx-data";
import { fmtDateTime } from "@/lib/format";
import { RxSheet, type SheetRx } from "@/components/rx/rx-sheet";
import { RxViewToolbar } from "./toolbar";
import { ArrowLeft } from "lucide-react";

export async function generateMetadata({ params }: PageProps<"/prescriptions/[id]">): Promise<Metadata> {
  const { id } = await params;
  const rx = await loadRx(id);
  return { title: rx ? `${rx.rxNo} — ${rx.patient.name}` : "Prescription" };
}

export default async function PrescriptionView({ params, searchParams }: PageProps<"/prescriptions/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const rx = await loadRx(id);
  if (!rx) notFound();
  const hospital = await getHospital();
  const canEdit = rx.doctorId === user.id || user.role === "ADMIN";

  const sheet: SheetRx = {
    ...rx,
    items: rx.items ?? [],
    vitals: rx.vitals as SheetRx["vitals"],
    complaints: rx.complaints as string[],
    history: rx.history as SheetRx["history"],
    generalExam: rx.generalExam as SheetRx["generalExam"],
    systemicExam: rx.systemicExam as string[],
    investigations: rx.investigations as string[],
    diagnosis: rx.diagnosis as string[],
    advice: rx.advice as string[],
  };

  return (
    <div className="min-h-screen">
      <div className="no-print sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-6 py-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <Link href="/prescriptions" className="btn btn-ghost btn-sm px-2" aria-label="Back to list">
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <h1 className="font-semibold text-slate-900">
              {rx.patient.name} <span className="font-mono text-sm font-normal text-slate-500">· {rx.rxNo}</span>
            </h1>
            <p className="text-xs text-slate-500">
              {rx.doctor.name} · {fmtDateTime(rx.createdAt)}
            </p>
          </div>
        </div>
        <RxViewToolbar id={rx.id} patientId={rx.patientId} canEdit={canEdit} autoPrint={sp.saved === "1"} />
      </div>
      {rx.notes && (
        <div className="no-print mx-auto mt-4 w-[210mm] rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-[13px] text-amber-900">
          <b>Private note:</b> {rx.notes}
        </div>
      )}
      <div className="py-6 print:py-0">
        <RxSheet rx={sheet} hospital={hospital} doctor={rx.doctor} patient={rx.patient} />
      </div>
    </div>
  );
}
