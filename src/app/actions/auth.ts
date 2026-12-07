"use server";

import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { T, findUserByUsername } from "@/lib/store";
import { SESSION_COOKIE, SESSION_HOURS, signSession, verifySession } from "@/lib/session";

export type LoginState = { error?: string; username?: string };

const cookieOpts = (maxAge: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge,
});

function sameText(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/");

  if (!username || !password) return { error: "Enter your user ID and password.", username };

  const user = await findUserByUsername(username);
  if (!user || !user.active) return { error: "Invalid user ID or password.", username };

  let ok: boolean;
  if (!user.passwordHash) {
    // Account that has never had a password (the first admin): the setup code unlocks it once.
    const code = process.env.ADMIN_SETUP_CODE ?? "";
    ok = code.length >= 8 && sameText(password, code);
  } else {
    ok = await bcrypt.compare(password, user.passwordHash);
  }
  if (!ok) return { error: "Invalid user ID or password.", username };

  const role = user.role === "ADMIN" ? "ADMIN" : "DOCTOR";
  const jar = await cookies();

  if (user.mustSetPassword || !user.passwordHash) {
    jar.set(SESSION_COOKIE, await signSession({ uid: user.id, role, pending: true }), cookieOpts(15 * 60));
    redirect("/set-password");
  }

  jar.set(SESSION_COOKIE, await signSession({ uid: user.id, role }), cookieOpts(SESSION_HOURS * 3600));
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export type SetPasswordState = { error?: string };

export async function setInitialPassword(_prev: SetPasswordState, formData: FormData): Promise<SetPasswordState> {
  const jar = await cookies();
  const session = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!session?.pending) redirect("/login");

  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (next.length < 8) return { error: "Use at least 8 characters." };
  if (next !== confirm) return { error: "The two passwords do not match." };

  const user = await T.users.get(session.uid);
  if (!user || !user.active) redirect("/login");

  await T.users.update(user.id, { passwordHash: await bcrypt.hash(next, 10), mustSetPassword: false, updatedAt: new Date() });
  jar.set(SESSION_COOKIE, await signSession({ uid: user.id, role: session.role }), cookieOpts(SESSION_HOURS * 3600));
  redirect(user.role === "ADMIN" ? "/settings?tab=hospital" : "/settings?tab=profile");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
