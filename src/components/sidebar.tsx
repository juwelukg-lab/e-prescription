"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { LayoutDashboard, FilePlus2, FileText, Users, Pill, Settings, LogOut } from "lucide-react";
import { logout } from "@/app/actions/auth";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/prescriptions", label: "Prescriptions", icon: FileText },
  { href: "/patients", label: "Patients", icon: Users },
  { href: "/medicines", label: "Medicines", icon: Pill },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({
  hospitalName,
  user,
}: {
  hospitalName: string;
  user: { name: string; role: string; designation: string | null };
}) {
  const pathname = usePathname();
  const initials = user.name
    .replace(/^(dr\.?|prof\.?)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <aside className="no-print sticky top-0 flex h-screen w-60 shrink-0 flex-col bg-brand-950 text-brand-100">
      <div className="flex items-center gap-2.5 px-5 pt-5 pb-4">
        <div className="grid size-9 place-items-center rounded-lg bg-brand-500 text-white shadow-inner">
          <span className="font-serif text-lg font-bold italic">Rx</span>
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13px] leading-tight font-semibold text-white">{hospitalName}</p>
          <p className="text-[11px] text-brand-300">e-Prescription</p>
        </div>
      </div>

      <div className="px-3 pb-3">
        <Link
          href="/prescriptions/new"
          className="btn h-10 w-full bg-white text-brand-800 shadow-sm hover:bg-brand-50"
        >
          <FilePlus2 className="size-4" /> New Prescription
        </Link>
      </div>

      <nav className="flex-1 space-y-0.5 px-3">
        {NAV.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");
          const isNew = pathname === "/prescriptions/new" && href === "/prescriptions";
          return (
            <Link
              key={href}
              href={href}
              className={clsx(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                active && !isNew ? "bg-white/10 text-white" : "text-brand-200 hover:bg-white/5 hover:text-white",
              )}
            >
              <Icon className="size-4 opacity-90" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="m-3 rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
        <div className="flex items-center gap-2.5">
          <div className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white">
            {initials || "U"}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-white">{user.name}</p>
            <p className="truncate text-[11px] text-brand-300">{user.designation || (user.role === "ADMIN" ? "Administrator" : "Doctor")}</p>
          </div>
        </div>
        <form action={logout}>
          <button className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-md py-1.5 text-xs text-brand-200 hover:bg-white/10 hover:text-white">
            <LogOut className="size-3.5" /> Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}
