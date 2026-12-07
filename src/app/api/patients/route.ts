import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { searchPatients } from "@/lib/store";
import { toPatientSummary } from "@/lib/rx-data";

export async function GET(req: NextRequest) {
  if (!(await getCurrentUser())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 2) return NextResponse.json([]);
  return NextResponse.json((await searchPatients(q)).slice(0, 12).map(toPatientSummary));
}
