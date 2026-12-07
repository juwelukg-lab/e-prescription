import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "rx_session";
export const SESSION_HOURS = 12;

/**
 * `pending` marks a short-lived session that may only be used to choose a new
 * password (first sign-in, or after an admin reset).
 */
export type SessionPayload = { uid: string; role: "ADMIN" | "DOCTOR"; pending?: boolean };

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) throw new Error("SESSION_SECRET is missing or too short");
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(payload.pending ? "15m" : `${SESSION_HOURS}h`)
    .sign(key());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    if (typeof payload.uid !== "string") return null;
    return { uid: payload.uid, role: payload.role === "ADMIN" ? "ADMIN" : "DOCTOR", pending: payload.pending === true };
  } catch {
    return null;
  }
}
