import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getFavourites, getTemplates, loadRx, rxToDraft, toPatientSummary } from "@/lib/rx-data";
import { RxWorkspace } from "@/components/rx/rx-workspace";

export const metadata: Metadata = { title: "Edit prescription" };

export default async function EditPrescriptionPage({ params }: PageProps<"/prescriptions/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;
  const rx = await loadRx(id);
  if (!rx) notFound();
  if (rx.doctorId !== user.id && user.role !== "ADMIN") redirect(`/prescriptions/${id}`);

  const [favourites, templates] = await Promise.all([getFavourites(user.id), getTemplates(user.id)]);
  return (
    <RxWorkspace
      initialDraft={rxToDraft(rx, "edit")}
      initialPatient={toPatientSummary(rx.patient)}
      favourites={favourites}
      templates={templates}
      editingRxNo={rx.rxNo}
    />
  );
}
