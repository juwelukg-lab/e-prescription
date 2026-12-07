"use client";

import { useState, useTransition, type FormEvent } from "react";

type State = { ok?: boolean; error?: string; message?: string };

/**
 * Submits a form to a server action without React's automatic form reset,
 * so a validation error never wipes what the user typed.
 */
export function useFormAction<S extends State>(
  action: (prev: S, fd: FormData) => Promise<S>,
  opts: { resetOnSuccess?: boolean } = {},
) {
  const [state, setState] = useState<S>({} as S);
  const [pending, start] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    start(async () => {
      const next = await action(state, fd);
      setState(next);
      if (next.ok && opts.resetOnSuccess) form.reset();
    });
  }

  return [state, onSubmit, pending] as const;
}
