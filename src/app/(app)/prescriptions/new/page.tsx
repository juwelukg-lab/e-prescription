import type { Metadata } from "next";
import { T } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { emptyDraft } from "@/lib/rx-types";
import { getFavourites, getTemplates, latestHistory, loadRx, rxToDraft, toPatientSummary } from "@/lib/rx-data";
import { RxWorkspace } from "@/components/rx/rx-workspace";

export const metadata: Metadata = { title: "New prescription" };

export default async function NewPrescriptionPage({ searchParams }: PageProps<"/prescriptions/new">) {
  const user = await requireUser();
  const sp = await searchParams;
  const patientId = typeof sp.patient === "string" ? sp.patient : null;
  const fromId = typeof sp.from === "string" ? sp.from : null;

  const [favourites, templates, patientRow, fromRx] = await Promise.all([
    getFavourites(user.id),
    getTemplates(user.id),
    patientId ? T.patients.get(patientId) : null,
    fromId ? loadRx(fromId) : null,
  ]);

  let draft = emptyDraft();
  if (fromRx && (!patientRow || fromRx.patientId === patientRow.id)) {
    draft = rxToDraft(fromRx, "followup");
  } else if (patientRow) {
    const h = await latestHistory(patientRow.id);
    if (h) draft = { ...draft, history: h, visitType: "Follow-up" };
  }
  const patient = patientRow ?? fromRx?.patient ?? null;
  if (patient) draft.patientId = patient.id;

  return (
    <RxWorkspace
      key={`${patient?.id ?? "none"}-${fromId ?? ""}`}
      initialDraft={draft}
      initialPatient={patient ? toPatientSummary(patient) : null}
      favourites={favourites}
      templates={templates}
    />
  );
}
