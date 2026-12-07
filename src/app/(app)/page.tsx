import Link from "next/link";
import { T, ensureSetup } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { APP_TZ, ageText, fmtDate, hourNow, isoDay, isoDaysAgo } from "@/lib/format";
import { FilePlus2, FileText, CalendarClock, Users, ArrowRight, UserPlus } from "lucide-react";

export default async function Dashboard() {
  const user = await requireUser();
  await ensureSetup();
  const today = isoDay();
  const weekAgoDay = isoDaysAgo(7);

  const [allRx, patients] = await Promise.all([T.prescriptions.all(), T.patients.all()]);
  const byPatient = new Map(patients.map((p) => [p.id, p]));
  const mine = allRx.filter((r) => user.role !== "DOCTOR" || r.doctorId === user.id);
  const withPatient = <R extends { patientId: string }>(list: R[]) =>
    list.flatMap((r) => {
      const patient = byPatient.get(r.patientId);
      return patient ? [{ ...r, patient }] : [];
    });

  const todayCount = mine.filter((r) => isoDay(r.createdAt) === today).length;
  const weekCount = mine.filter((r) => isoDay(r.createdAt) >= weekAgoDay).length;
  const totalPatients = patients.length;
  const newPatientsToday = patients.filter((p) => isoDay(p.createdAt) === today).length;
  const followUps = withPatient(
    mine
      .filter((r) => r.followUpDate && isoDay(r.followUpDate) >= weekAgoDay && isoDay(r.followUpDate) <= today)
      .sort((x, y) => +x.followUpDate! - +y.followUpDate!)
      .slice(0, 8),
  );
  const recent = withPatient([...mine].sort((x, y) => +y.createdAt - +x.createdAt).slice(0, 10)).map((r) => ({
    ...r,
    _count: { items: r.items?.length ?? 0 },
  }));

  const hour = hourNow();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const stats = [
    { label: "Prescriptions today", value: todayCount, icon: FileText, tone: "text-brand-600 bg-brand-50" },
    { label: "Last 7 days", value: weekCount, icon: CalendarClock, tone: "text-indigo-600 bg-indigo-50" },
    { label: "New patients today", value: newPatientsToday, icon: UserPlus, tone: "text-emerald-600 bg-emerald-50" },
    { label: "Registered patients", value: totalPatients, icon: Users, tone: "text-amber-600 bg-amber-50" },
  ];

  return (
    <>
      <PageHeader
        title={`${greet}, ${user.name}`}
        subtitle={new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: APP_TZ })}
        actions={
          <Link href="/prescriptions/new" className="btn btn-primary">
            <FilePlus2 className="size-4" /> New Prescription
          </Link>
        }
      />
      <main className="space-y-6 p-6">
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="card flex items-center gap-4 p-4">
              <div className={`grid size-11 place-items-center rounded-xl ${s.tone}`}>
                <s.icon className="size-5" />
              </div>
              <div>
                <p className="text-2xl font-semibold tabular-nums text-slate-900">{s.value}</p>
                <p className="text-[13px] text-slate-500">{s.label}</p>
              </div>
            </div>
          ))}
        </section>

        <section className="grid gap-6 xl:grid-cols-[1fr_360px]">
          <div className="card overflow-hidden">
            <div className="card-head">
              <h2 className="card-title">Recent prescriptions</h2>
              <Link href="/prescriptions" className="flex items-center gap-1 text-[13px] font-medium text-brand-600 hover:underline">
                View all <ArrowRight className="size-3.5" />
              </Link>
            </div>
            {recent.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No prescriptions yet.{" "}
                <Link href="/prescriptions/new" className="font-medium text-brand-600 hover:underline">
                  Write the first one
                </Link>
                .
              </div>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Rx No.</th>
                    <th>Patient</th>
                    <th>Diagnosis</th>
                    <th className="text-right">Items</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Link href={`/prescriptions/${r.id}`} className="font-mono text-[12px] font-medium text-brand-700 hover:underline">
                          {r.rxNo}
                        </Link>
                      </td>
                      <td>
                        <p className="font-medium text-slate-800">{r.patient.name}</p>
                        <p className="text-xs text-slate-500">
                          {r.patient.mrn} · {ageText(r.patient)} · {r.patient.gender}
                        </p>
                      </td>
                      <td className="max-w-56 truncate text-slate-600">{(r.diagnosis ?? []).join(", ") || "—"}</td>
                      <td className="text-right tabular-nums">{r._count.items}</td>
                      <td className="text-slate-500">{fmtDate(r.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="card overflow-hidden">
            <div className="card-head">
              <h2 className="card-title">Follow-ups due</h2>
              <span className="text-xs text-slate-400">past 7 days → today</span>
            </div>
            {followUps.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">No follow-ups due.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {followUps.map((f) => {
                  const overdue = isoDay(f.followUpDate!) < today;
                  return (
                    <li key={f.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800">{f.patient.name}</p>
                        <p className="text-xs text-slate-500">
                          {f.patient.mrn}
                          {f.patient.phone ? ` · ${f.patient.phone}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`badge ${overdue ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
                          {overdue ? "Overdue" : "Today"} · {fmtDate(f.followUpDate)}
                        </span>
                        <Link
                          href={`/prescriptions/new?patient=${f.patientId}&from=${f.id}`}
                          className="btn btn-secondary btn-sm"
                          title="Start follow-up prescription"
                        >
                          <FilePlus2 className="size-3.5" />
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
