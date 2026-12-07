export function ageText(p: { ageYears?: number | null; ageMonths?: number | null; ageDays?: number | null }) {
  const parts: string[] = [];
  if (p.ageYears) parts.push(`${p.ageYears}Y`);
  if (p.ageMonths) parts.push(`${p.ageMonths}M`);
  if (p.ageDays) parts.push(`${p.ageDays}D`);
  return parts.join(" ") || "—";
}

/** Hospital timezone: server (UTC on Vercel) and browsers all show the same calendar day. */
export const APP_TZ = process.env.NEXT_PUBLIC_APP_TIMEZONE || "Asia/Dhaka";

export function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: APP_TZ });
}

export function fmtDateTime(d: Date | string | null | undefined) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: APP_TZ,
  });
}

/** yyyy-mm-dd of the given instant in the hospital timezone (sortable as a string). */
export function isoDay(d: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Hour of day (0–23) in the hospital timezone. */
export function hourNow() {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: APP_TZ, hour: "2-digit", hourCycle: "h23" }).format(new Date()));
}

export function bmi(heightCm?: string, weightKg?: string) {
  const h = parseFloat(heightCm ?? "");
  const w = parseFloat(weightKg ?? "");
  if (!h || !w) return null;
  const v = w / Math.pow(h / 100, 2);
  return Number.isFinite(v) ? v.toFixed(1) : null;
}

export function medLabel(m: { form?: string | null; brand: string; strength?: string | null }) {
  return [m.form, m.brand, m.strength].filter(Boolean).join(" ");
}

/** yyyy-mm-dd, `n` days before today, in the hospital timezone. */
export function isoDaysAgo(n: number) {
  return isoDay(new Date(Date.now() - n * 864e5));
}
