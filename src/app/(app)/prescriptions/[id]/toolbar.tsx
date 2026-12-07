"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Printer, Pencil, FilePlus2, Trash2, CheckCircle2 } from "lucide-react";
import { deletePrescription } from "@/app/actions/rx";

export function RxViewToolbar({ id, patientId, canEdit, autoPrint }: { id: string; patientId: string; canEdit: boolean; autoPrint: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(autoPrint);

  const printed = useRef(false);

  // Right after "Save & Print": open the print dialog once, then drop ?saved=1 so a
  // page refresh doesn't print again. The URL change must not cancel the print.
  useEffect(() => {
    if (!autoPrint || printed.current) return;
    printed.current = true;
    setTimeout(() => {
      window.print();
      router.replace(`/prescriptions/${id}`, { scroll: false });
    }, 400);
    setTimeout(() => setSaved(false), 4000);
  }, [autoPrint, id, router]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {saved && (
        <span className="flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 text-[13px] font-medium text-emerald-700">
          <CheckCircle2 className="size-4" /> Saved
        </span>
      )}
      {canEdit && (
        <button
          type="button"
          className="btn btn-danger btn-sm"
          disabled={pending}
          onClick={() => {
            if (!window.confirm("Delete this prescription permanently?")) return;
            start(async () => {
              const r = await deletePrescription(id);
              if (r.ok) router.push("/prescriptions");
              else alert(r.error);
            });
          }}
        >
          <Trash2 className="size-3.5" /> Delete
        </button>
      )}
      {canEdit && (
        <Link href={`/prescriptions/${id}/edit`} className="btn btn-secondary btn-sm">
          <Pencil className="size-3.5" /> Edit
        </Link>
      )}
      <Link href={`/prescriptions/new?patient=${patientId}&from=${id}`} className="btn btn-secondary btn-sm" title="New follow-up prescription based on this one">
        <FilePlus2 className="size-3.5" /> Follow-up Rx
      </Link>
      <button type="button" className="btn btn-primary" onClick={() => window.print()}>
        <Printer className="size-4" /> Print
      </button>
    </div>
  );
}
