import type { Metadata } from "next";
import Link from "next/link";
import { T, searchPatients } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ageText, fmtDate } from "@/lib/format";
import { RegisterPatientButton } from "./register-button";
import { Search, FilePlus2, ChevronLeft, ChevronRight } from "lucide-react";

export const metadata: Metadata = { title: "Patients" };
const PAGE = 25;

export default async function PatientsPage({ searchParams }: PageProps<"/patients">) {
  await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const page = Math.max(1, parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1);

  const [found, allRx] = await Promise.all([searchPatients(q), T.prescriptions.all()]);
  const visits = new Map<string, { count: number; last: Date }>();
  for (const r of allRx) {
    const v = visits.get(r.patientId);
    if (!v) visits.set(r.patientId, { count: 1, last: r.createdAt });
    else {
      v.count++;
      if (r.createdAt > v.last) v.last = r.createdAt;
    }
  }
  const total = found.length;
  const rows = found.slice((page - 1) * PAGE, page * PAGE).map((pt) => ({
    ...pt,
    _count: { prescriptions: visits.get(pt.id)?.count ?? 0 },
    prescriptions: visits.has(pt.id) ? [{ createdAt: visits.get(pt.id)!.last }] : [],
  }));
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const link = (p: number) => `/patients?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <>
      <PageHeader title="Patients" subtitle={`${total.toLocaleString()} registered`} actions={<RegisterPatientButton />} />
      <main className="space-y-4 p-6">
        <form className="card flex gap-3 p-4" action="/patients">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input name="q" defaultValue={q} placeholder="Search by name, MRN or mobile" className="input pl-9" />
          </div>
          <button className="btn btn-primary">Search</button>
        </form>

        <div className="card overflow-hidden">
          <table className="table">
            <thead>
              <tr>
                <th>MRN</th>
                <th>Name</th>
                <th>Age / Sex</th>
                <th>Mobile</th>
                <th className="text-right">Visits</th>
                <th>Last visit</th>
                <th className="w-32" />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    {q ? "No patient matches your search." : "No patients registered yet."}
                  </td>
                </tr>
              )}
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="font-mono text-[12px] text-slate-600">{p.mrn}</td>
                  <td>
                    <Link href={`/patients/${p.id}`} className="font-medium text-slate-800 hover:text-brand-700">
                      {p.name}
                    </Link>
                  </td>
                  <td className="text-slate-600">
                    {ageText(p)} · {p.gender}
                  </td>
                  <td className="text-slate-600">{p.phone || "—"}</td>
                  <td className="text-right tabular-nums">{p._count.prescriptions}</td>
                  <td className="text-slate-500">{p.prescriptions[0] ? fmtDate(p.prescriptions[0].createdAt) : "—"}</td>
                  <td className="text-right">
                    <Link href={`/prescriptions/new?patient=${p.id}`} className="btn btn-secondary btn-sm">
                      <FilePlus2 className="size-3.5" /> Prescribe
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
                <Link href={link(page - 1)} className={`btn btn-secondary btn-sm ${page <= 1 ? "pointer-events-none opacity-40" : ""}`}>
                  <ChevronLeft className="size-4" /> Prev
                </Link>
                <Link href={link(page + 1)} className={`btn btn-secondary btn-sm ${page >= pages ? "pointer-events-none opacity-40" : ""}`}>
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
