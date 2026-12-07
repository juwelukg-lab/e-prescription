import type { Metadata } from "next";
import Link from "next/link";
import { T } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { MedicineForm, ImportForm, ActiveToggle } from "./client";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";

export const metadata: Metadata = { title: "Medicines" };
const PAGE = 30;

export default async function MedicinesPage({ searchParams }: PageProps<"/medicines">) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const edit = typeof sp.edit === "string" ? sp.edit : "";
  const page = Math.max(1, parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1);

  const needle = q.toLowerCase();
  const all = (await T.medicines.all())
    .filter((x) => !needle || [x.brand, x.generic, x.manufacturer].some((v) => v?.toLowerCase().includes(needle)))
    .sort((a, b) => a.brand.localeCompare(b.brand) || (parseFloat(a.strength ?? "") || 0) - (parseFloat(b.strength ?? "") || 0));
  const total = all.length;
  const rows = all.slice((page - 1) * PAGE, page * PAGE);
  const editing = edit ? await T.medicines.get(edit) : null;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const link = (p: number) => `/medicines?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <>
      <PageHeader title="Medicines" subtitle={`${total.toLocaleString()} in formulary`} />
      <main className="grid gap-6 p-6 xl:grid-cols-[1fr_340px]">
        <section className="space-y-4">
          <form className="card flex gap-3 p-4" action="/medicines">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input name="q" defaultValue={q} placeholder="Brand, generic or company" className="input pl-9" />
            </div>
            <button className="btn btn-primary">Search</button>
          </form>
          <div className="card overflow-hidden">
            <table className="table">
              <thead>
                <tr>
                  <th>Brand</th>
                  <th>Generic</th>
                  <th>Company</th>
                  <th>Status</th>
                  <th className="w-24" />
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500">No medicines found.</td>
                  </tr>
                )}
                {rows.map((m) => (
                  <tr key={m.id} className={m.active ? "" : "opacity-50"}>
                    <td>
                      <span className="text-slate-500">{m.form} </span>
                      <b className="font-semibold text-slate-800">{m.brand}</b> <span className="text-slate-600">{m.strength}</span>
                    </td>
                    <td className="text-slate-600">{m.generic}</td>
                    <td className="text-slate-500">{m.manufacturer || "—"}</td>
                    <td>
                      <ActiveToggle id={m.id} active={m.active} />
                    </td>
                    <td className="text-right">
                      <Link href={`/medicines?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page), edit: m.id })}`} className="btn btn-ghost btn-sm">
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {pages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-[13px] text-slate-500">
                <span>Page {page} of {pages}</span>
                <div className="flex gap-1">
                  <Link href={link(page - 1)} className={`btn btn-secondary btn-sm ${page <= 1 ? "pointer-events-none opacity-40" : ""}`}><ChevronLeft className="size-4" /> Prev</Link>
                  <Link href={link(page + 1)} className={`btn btn-secondary btn-sm ${page >= pages ? "pointer-events-none opacity-40" : ""}`}>Next <ChevronRight className="size-4" /></Link>
                </div>
              </div>
            )}
          </div>
        </section>
        <aside className="space-y-4">
          <MedicineForm key={editing?.id ?? "new"} medicine={editing} />
          {user.role === "ADMIN" && <ImportForm />}
        </aside>
      </main>
    </>
  );
}
