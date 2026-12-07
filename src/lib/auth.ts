import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { T } from "./store";
import { SESSION_COOKIE, verifySession } from "./session";

export type CurrentUser = {
  id: string;
  username: string;
  role: "ADMIN" | "DOCTOR";
  name: string;
  nameBn: string | null;
  degrees: string | null;
  designation: string | null;
  department: string | null;
  regNo: string | null;
  phone: string | null;
  chamber: string | null;
  visitHours: string | null;
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await verifySession(token);
  if (!session || session.pending) return null;
  const u = await T.users.get(session.uid);
  if (!u || !u.active || u.mustSetPassword) return null;
  return {
    id: u.id,
    username: u.username,
    role: u.role === "ADMIN" ? "ADMIN" : "DOCTOR",
    name: u.name,
    nameBn: u.nameBn,
    degrees: u.degrees,
    designation: u.designation,
    department: u.department,
    regNo: u.regNo,
    phone: u.phone,
    chamber: u.chamber,
    visitHours: u.visitHours,
  };
});

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  return u;
}

export async function requireAdmin() {
  const u = await requireUser();
  if (u.role !== "ADMIN") redirect("/");
  return u;
}
