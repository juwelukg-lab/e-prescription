import type { Metadata } from "next";
import Link from "next/link";
import { T, patientsById, usersById } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ageText, fmtDateTime, isoDay } from "@/lib/format";
import { FilePlus2, Search, ChevronLeft, ChevronRight, Printer } from "lucide-react";

export const metadata: Metadata = { title: "Prescriptions" };
const PAGE = 25;

export default async function PrescriptionsPage({ searchParams }: PageProps<"/prescriptions">) {
  const user = await requireUser();
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = get("q").trim();
  const from = get("from");
  const to = get("to");
  const scope = get("scope") || (user.role === "DOCTOR" ? "mine" : "all");
  const page = Math.max(1, parseInt(get("page") || "1", 10) || 1);

  const [allRx, patients, users] = await Promise.all([T.prescriptions.all(), patientsById(), usersById()]);
  const needle = q.toLowerCase();
  const matches = allRx
    .filter((r) => scope !== "mine" || r.doctorId === user.id)
    .filter((r) => {
      if (!needle) return true;
      const p = patients.get(r.patientId);
      return [r.rxNo, p?.name, p?.mrn, p?.phone].some((v) => v?.toLowerCase().includes(needle));
    })
    .filter((r) => {
      const day = isoDay(r.createdAt);
      return (!from || day >= from) && (!to || day <= to);
    })
    .sort((x, y) => +y.createdAt - +x.createdAt);
  const total = matches.length;
  const rows = matches.slice((page - 1) * PAGE, page * PAGE).flatMap((r) => {
    const patient = patients.get(r.patientId);
    if (!patient) return [];
    return [{ ...r, patient, doctor: { name: users.get(r.doctorId)?.name ?? "—" }, _count: { items: r.items?.length ?? 0 } }];
  });
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (patch: Record<string, string | number>) => {
    const p = new URLSearchParams({ q, from, to, scope, page: String(page), ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, String(v)])) });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/prescriptions?${p.toString()}`;
  };
  const today = isoDay();

  return (
    <>
      <PageHeader
        title="Prescriptions"
        subtitle={`${total.toLocaleString()} record${total === 1 ? "" : "s"}`}
        actions={
          <Link href="/prescriptions/new" className="btn btn-primary">
            <FilePlus2 className="size-4" /> New Prescription
          </Link>
        }
      />
      <main className="space-y-4 p-6">
        <form className="card flex flex-wrap items-end gap-3 p-4" action="/prescriptions">
          <div className="min-w-64 flex-1">
            <label className="label">Search</label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input name="q" defaultValue={q} placeholder="Patient name, MRN, mobile or Rx No." className="input pl-9" />
            </div>
          </div>
          <div>
            <label className="label">From</label>
            <input type="date" name="from" defaultValue={from} max={today} className="input w-40" />
          </div>
          <div>
            <label className="label">To</label>
            <input type="date" name="to" defaultValue={to} max={today} className="input w-40" />
          </div>
          <div>
            <label className="label">Doctor</label>
            <select name="scope" defaultValue={scope} className="input w-36">
              <option value="mine">My patients</option>
              <option value="all">All doctors</option>
            </select>
          </div>
          <button className="btn btn-primary">Filter</button>
          <Link href={`/prescriptions?from=${today}&to=${today}&scope=${scope}`} className="btn btn-secondary">
            Today
          </Link>
          {(q || from || to) && (
            <Link href="/prescriptions" className="btn btn-ghost">
              Reset
            </Link>
          )}
        </form>

        <div className="card overflow-hidden">
          <table className="table">
            <thead>
              <tr>
                <th>Rx No.</th>
                <th>Patient</th>
                <th>Diagnosis</th>
                <th className="text-right">Meds</th>
                <th>Doctor</th>
                <th>Date & time</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No prescriptions match these filters.
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/prescriptions/${r.id}`} className="font-mono text-[12px] font-medium text-brand-700 hover:underline">
                      {r.rxNo}
                    </Link>
                    {r.visitType !== "New" && <span className="badge ml-1.5 bg-slate-100 text-slate-600">{r.visitType}</span>}
                  </td>
                  <td>
                    <Link href={`/patients/${r.patientId}`} className="font-medium text-slate-800 hover:text-brand-700">
                      {r.patient.name}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {r.patient.mrn} · {r.ageText || ageText(r.patient)} · {r.patient.gender}
                    </p>
                  </td>
                  <td className="max-w-64 truncate text-slate-600">{(r.diagnosis ?? []).join(", ") || "—"}</td>
                  <td className="text-right tabular-nums">{r._count.items}</td>
                  <td className="text-slate-600">{r.doctor.name}</td>
                  <td className="whitespace-nowrap text-slate-500">{fmtDateTime(r.createdAt)}</td>
                  <td>
                    <Link href={`/prescriptions/${r.id}`} className="btn btn-ghost btn-sm px-2" title="View / print">
                      <Printer className="size-4" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-[13px] text-slate-500">
              <span>
                Page {page} of {pages}
              </span>
              <div className="flex gap-1">
                <Link aria-disabled={page <= 1} href={qs({ page: page - 1 })} className={`btn btn-secondary btn-sm ${page <= 1 ? "pointer-events-none opacity-40" : ""}`}>
                  <ChevronLeft className="size-4" /> Prev
                </Link>
                <Link aria-disabled={page >= pages} href={qs({ page: page + 1 })} className={`btn btn-secondary btn-sm ${page >= pages ? "pointer-events-none opacity-40" : ""}`}>
                  Next <ChevronRight className="size-4" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
