import type { Metadata } from "next";
import { getHospital, T } from "@/lib/store";
import { LoginForm } from "./login-form";
import { ShieldCheck, Stethoscope, FileText, Users } from "lucide-react";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/";
  const hospital = await getHospital();
  const firstRun = (await T.users.all()).some((u) => u.role === "ADMIN" && !u.passwordHash);

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-brand-950 text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <div className="relative flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-lg bg-white/10 ring-1 ring-white/20">
            <span className="font-serif text-xl font-bold italic">Rx</span>
          </div>
          <div>
            <p className="text-sm font-semibold">{hospital?.name ?? "Hospital"}</p>
            {hospital?.nameBn && <p className="font-bn text-xs text-brand-200">{hospital.nameBn}</p>}
          </div>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight">
            Clinical prescriptions,
            <br />
            written in minutes.
          </h1>
          <p className="mt-4 text-brand-100/80">
            Structured history, examination, investigations and medication in one screen, printed on the
            hospital letterhead and kept in each patient&apos;s record.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-brand-100">
            <li className="flex items-center gap-3"><Stethoscope className="size-4 text-brand-300" /> Complaint, examination & diagnosis quick-picks</li>
            <li className="flex items-center gap-3"><FileText className="size-4 text-brand-300" /> Bangla & English dosing instructions</li>
            <li className="flex items-center gap-3"><Users className="size-4 text-brand-300" /> Full visit history per patient (MRN)</li>
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-xs text-brand-200/70">
          <ShieldCheck className="size-3.5" /> Authorised hospital staff only. Each prescription is recorded under the signed-in doctor.
        </p>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <p className="text-lg font-semibold text-brand-800">{hospital?.name}</p>
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Doctor sign in</h2>
          <p className="mt-1 text-sm text-slate-500">Use your hospital user ID and password.</p>
          {firstRun && (
            <p className="mt-4 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-[13px] text-brand-900">
              <b>First-time setup:</b> sign in as <span className="font-mono">admin</span> using the setup code as the password.
              You will then choose your own password.
            </p>
          )}
          <LoginForm next={next} />
        </div>
      </section>
    </main>
  );
}
