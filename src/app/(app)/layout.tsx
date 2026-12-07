import { requireUser } from "@/lib/auth";
import { getHospital } from "@/lib/store";
import { Sidebar } from "@/components/sidebar";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const hospital = await getHospital();
  return (
    <div className="flex min-h-screen">
      <Sidebar
        hospitalName={hospital?.name ?? "Hospital"}
        user={{ name: user.name, role: user.role, designation: user.designation }}
      />
      <div className="print-root min-w-0 flex-1">{children}</div>
    </div>
  );
}
