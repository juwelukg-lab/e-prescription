import { NextResponse, type NextRequest } from "next/server";
import { T } from "@/lib/store";
import { getCurrentUser } from "@/lib/auth";
import { MED_FORMS } from "@/lib/catalog";

type Med = { brand: string; generic: string; form: string | null; strength: string | null };

// Oral solids first (what is prescribed most), then by numeric strength.
const formRank = (f: string | null) => {
  const i = MED_FORMS.indexOf(f ?? "");
  return i === -1 ? MED_FORMS.length : i;
};
const strengthNum = (s: string | null) => parseFloat(s ?? "") || 0;
const byBrandFormStrength = (a: Med, b: Med) =>
  a.brand.localeCompare(b.brand) || formRank(a.form) - formRank(b.form) || strengthNum(a.strength) - strengthNum(b.strength);

export async function GET(req: NextRequest) {
  if (!(await getCurrentUser())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();
  const generic = (req.nextUrl.searchParams.get("generic") ?? "").trim().toLowerCase();
  const all = (await T.medicines.all()).filter((m) => m.active);
  const strip = ({ id, brand, generic, strength, form, manufacturer }: (typeof all)[number]) => ({ id, brand, generic, strength, form, manufacturer });

  if (generic) {
    // Brands for a generic: same form & strength first (true substitutes), then the rest.
    // A common generic has hundreds of products, so nothing is cut off alphabetically.
    const form = req.nextUrl.searchParams.get("form") ?? "";
    const strength = req.nextUrl.searchParams.get("strength") ?? "";
    const norm = (s: string | null) => (s ?? "").toLowerCase().replace(/\s+/g, "");
    const same = (m: Med) => !!form && norm(m.form) === norm(form) && norm(m.strength) === norm(strength);
    const list = all.filter((m) => m.generic.toLowerCase() === generic).sort(byBrandFormStrength);
    return NextResponse.json(
      [...list.filter(same), ...list.filter((m) => !same(m))].slice(0, 500).map((m) => ({ ...strip(m), same: same(m) })),
    );
  }
  if (!q) return NextResponse.json([]);

  // Brand prefix matches rank above generic prefix matches, which rank above substring matches.
  const b = (m: Med) => m.brand.toLowerCase();
  const g = (m: Med) => m.generic.toLowerCase();
  const brandStarts = all.filter((m) => b(m).startsWith(q));
  const genericStarts = all.filter((m) => g(m).startsWith(q));
  const contains = all.filter((m) => b(m).includes(q) || g(m).includes(q));
  const seen = new Set<string>();
  const merged = [brandStarts, genericStarts, contains]
    .flatMap((group) => group.sort(byBrandFormStrength))
    .filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
  return NextResponse.json(merged.slice(0, 25).map(strip));
}
