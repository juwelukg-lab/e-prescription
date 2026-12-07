"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { NewPatientDialog } from "@/components/rx/patient-picker";

export function RegisterPatientButton() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
        <UserPlus className="size-4" /> Register patient
      </button>
      {open && (
        <NewPatientDialog
          onClose={() => setOpen(false)}
          onCreated={(p) => {
            setOpen(false);
            router.push(`/patients/${p.id}`);
          }}
        />
      )}
    </>
  );
}
