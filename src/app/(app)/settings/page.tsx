import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { T, getHospital } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { CATEGORIES } from "@/lib/catalog";
import { fmtDate } from "@/lib/format";
import { ProfileForm, PasswordForm, HospitalForm, NewUserForm, UserRowActions, DeleteTemplateButton, FavouriteManager } from "./forms";

export const metadata: Metadata = { title: "Settings" };

const TABS = [
  { key: "profile", label: "My profile" },
  { key: "password", label: "Password" },
  { key: "templates", label: "My templates" },
  { key: "favourites", label: "Quick-picks" },
  { key: "hospital", label: "Hospital letterhead", admin: true },
  { key: "users", label: "Users", admin: true },
];

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const user = await requireUser();
  const sp = await searchParams;
  const tabs = TABS.filter((t) => !t.admin || user.role === "ADMIN");
  const tab = tabs.find((t) => t.key === sp.tab)?.key ?? "profile";

  return (
    <>
      <PageHeader title="Settings" />
      <main className="p-6">
        <nav className="mb-6 flex flex-wrap gap-1 border-b border-slate-200">
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={`/settings?tab=${t.key}`}
              className={clsx(
                "-mb-px border-b-2 px-3 py-2 text-[13px] font-medium",
                tab === t.key ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800",
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>

        <div className="max-w-4xl">
          {tab === "profile" && <ProfileForm user={user} />}
          {tab === "password" && <PasswordForm />}
          {tab === "hospital" && <HospitalForm hospital={await getHospital()} />}
          {tab === "users" && <UsersTab currentId={user.id} />}
          {tab === "templates" && <TemplatesTab doctorId={user.id} />}
          {tab === "favourites" && <FavouritesTab doctorId={user.id} category={typeof sp.cat === "string" ? sp.cat : "complaint"} />}
        </div>
      </main>
    </>
  );
}

async function UsersTab({ currentId }: { currentId: string }) {
  const users = (await T.users.all()).sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
  return (
    <div className="space-y-6">
      <div className="card overflow-hidden">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>User ID</th>
              <th>Role</th>
              <th>Status</th>
              <th className="w-64" />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <p className="font-medium text-slate-800">{u.name}</p>
                  <p className="text-xs text-slate-500">{[u.degrees, u.designation].filter(Boolean).join(" · ")}</p>
                </td>
                <td className="font-mono text-[12px]">{u.username}</td>
                <td>
                  <span className={`badge ${u.role === "ADMIN" ? "bg-indigo-50 text-indigo-700" : "bg-brand-50 text-brand-700"}`}>{u.role}</span>
                </td>
                <td>
                  <span className={`badge ${u.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{u.active ? "Active" : "Disabled"}</span>
                </td>
                <td className="text-right">{u.id !== currentId && <UserRowActions id={u.id} active={u.active} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <NewUserForm />
    </div>
  );
}

async function TemplatesTab({ doctorId }: { doctorId: string }) {
  const list = (await T.templates.all()).filter((t) => t.doctorId === doctorId).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="card overflow-hidden">
      <div className="card-head">
        <h2 className="card-title">Prescription templates</h2>
        <span className="text-xs text-slate-500">Create from the prescription screen → “Save as template”</span>
      </div>
      {list.length === 0 ? (
        <p className="p-8 text-center text-sm text-slate-500">No templates yet.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Contents</th>
              <th>Updated</th>
              <th className="w-20" />
            </tr>
          </thead>
          <tbody>
            {list.map((t) => {
              const d = t.data as { items?: unknown[]; diagnosis?: string[]; advice?: unknown[]; investigations?: unknown[] };
              return (
                <tr key={t.id}>
                  <td className="font-medium text-slate-800">{t.name}</td>
                  <td className="text-slate-500">
                    {d.items?.length ?? 0} meds · {d.investigations?.length ?? 0} tests · {d.advice?.length ?? 0} advice
                    {d.diagnosis?.length ? ` · Dx: ${d.diagnosis.join(", ")}` : ""}
                  </td>
                  <td className="text-slate-500">{fmtDate(t.updatedAt)}</td>
                  <td className="text-right"><DeleteTemplateButton id={t.id} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

async function FavouritesTab({ doctorId, category }: { doctorId: string; category: string }) {
  const cat = category in CATEGORIES ? category : "complaint";
  const rows = (await T.favourites.all())
    .filter((f) => f.category === cat && (f.doctorId === doctorId || !f.doctorId))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.useCount ?? 0) - (a.useCount ?? 0) || a.text.localeCompare(b.text));
  return (
    <div className="grid gap-6 md:grid-cols-[200px_1fr]">
      <nav className="space-y-0.5">
        {Object.entries(CATEGORIES).map(([k, label]) => (
          <Link
            key={k}
            href={`/settings?tab=favourites&cat=${k}`}
            className={clsx("block rounded-md px-3 py-1.5 text-[13px]", k === cat ? "bg-brand-50 font-medium text-brand-800" : "text-slate-600 hover:bg-slate-100")}
          >
            {label}
          </Link>
        ))}
      </nav>
      <FavouriteManager
        category={cat}
        label={CATEGORIES[cat as keyof typeof CATEGORIES]}
        rows={rows.map((r) => ({ id: r.id, text: r.text, mine: r.doctorId === doctorId, pinned: r.pinned, useCount: r.useCount ?? 0 }))}
      />
    </div>
  );
}
