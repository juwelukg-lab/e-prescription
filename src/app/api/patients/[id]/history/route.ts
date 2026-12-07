import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prescriptionsOf, usersById } from "@/lib/store";
import { normaliseRx } from "@/lib/rx-data";

export async function GET(_req: Request, ctx: RouteContext<"/api/patients/[id]/history">) {
  if (!(await getCurrentUser())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const [list, users] = await Promise.all([prescriptionsOf(id), usersById()]);
  return NextResponse.json(
    list.slice(0, 20).map(normaliseRx).map((r) => ({
      id: r.id,
      rxNo: r.rxNo,
      createdAt: r.createdAt,
      doctor: users.get(r.doctorId)?.name ?? "—",
      diagnosis: r.diagnosis,
      history: r.history,
      items: r.items,
      investigations: r.investigations,
      advice: r.advice,
    })),
  );
}
