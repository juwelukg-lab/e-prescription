"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Search, Trash2, ArrowUp, ArrowDown, Repeat, Plus, Pill, Eraser, X } from "lucide-react";
import { emptyLine, type DoseLine, type MedicineHit, type RxItem } from "@/lib/rx-types";
import { ComboInput } from "./combo-input";

type Lists = { doses: string[]; durations: string[]; instructions: string[]; others: string[] };
import { MED_FORMS } from "@/lib/catalog";

const key = () => Math.random().toString(36).slice(2, 10);

export function MedicinePanel({
  items,
  onChange,
  lists,
}: {
  items: RxItem[];
  onChange: (items: RxItem[]) => void;
  lists: Lists;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<MedicineHit[]>([]);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const focusKey = useRef<string | null>(null);
  const [dupe, setDupe] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const term = q.trim();
    if (!term) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/medicines?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((d) => {
          setResults(d);
          setHi(0);
        })
        .catch(() => {});
    }, 150);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q]);

  // After adding a medicine, jump straight to its dose field.
  useEffect(() => {
    if (!focusKey.current) return;
    document.querySelector<HTMLInputElement>(`[data-dose="${focusKey.current}"]`)?.focus();
    focusKey.current = null;
  }, [items]);

  function addMed(m: MedicineHit) {
    if (items.some((i) => i.medicineId === m.id)) {
      setDupe(`${m.brand} ${m.strength ?? ""} is already on this prescription.`);
      setTimeout(() => setDupe(null), 2500);
    }
    const k = key();
    onChange([
      ...items,
      { key: k, medicineId: m.id, form: m.form, brand: m.brand, generic: m.generic, strength: m.strength, lines: [emptyLine()] },
    ]);
    setQ("");
    setResults([]);
    focusKey.current = k;
  }

  function addCustom() {
    const raw = q.trim();
    if (!raw) return;
    const form = MED_FORMS.find((f) => raw.toLowerCase().startsWith(f.toLowerCase().replace(".", "")));
    const brand = form ? raw.slice(form.replace(".", "").length).replace(/^\.?\s*/, "") : raw;
    const k = key();
    onChange([...items, { key: k, form: form ?? "Tab.", brand: brand || raw, lines: [emptyLine()] }]);
    setQ("");
    focusKey.current = k;
  }

  function update(i: number, patch: Partial<RxItem>) {
    const next = [...items];
    next[i] = { ...next[i], ...patch };
    onChange(next);
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  }

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
        <input
          ref={searchRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => { clearTimeout(closeTimer.current); setOpen(true); }}
          onBlur={() => { closeTimer.current = setTimeout(() => setOpen(false), 150); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setHi((h) => Math.min(h + 1, results.length));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setHi((h) => Math.max(h - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (results[hi]) addMed(results[hi]);
              else addCustom();
            } else if (e.key === "Escape") setOpen(false);
          }}
          placeholder="Search medicine by brand or generic name…  (Enter to add)"
          className="input h-10 pl-9"
        />
        {open && q.trim() && (
          <div className="absolute z-40 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <ul className="max-h-80 overflow-auto py-1">
              {results.map((m, i) => (
                <li
                  key={m.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    addMed(m);
                  }}
                  onMouseEnter={() => setHi(i)}
                  className={clsx("grid cursor-pointer grid-cols-[1fr_auto] items-center gap-3 px-3 py-2", i === hi && "bg-brand-50")}
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] text-slate-800">
                      <span className="text-slate-500">{m.form} </span>
                      <span className="font-semibold">{m.brand}</span> <span className="text-slate-600">{m.strength}</span>
                    </p>
                    <p className="truncate text-xs text-slate-500">{m.generic}</p>
                  </div>
                  <span className="max-w-40 truncate text-[11px] text-slate-400">{m.manufacturer}</span>
                </li>
              ))}
              <li
                onMouseDown={(e) => {
                  e.preventDefault();
                  addCustom();
                }}
                onMouseEnter={() => setHi(results.length)}
                className={clsx(
                  "flex cursor-pointer items-center gap-2 border-t border-slate-100 px-3 py-2 text-[13px] text-brand-700",
                  hi === results.length && "bg-brand-50",
                )}
              >
                <Plus className="size-3.5" /> Add &ldquo;{q.trim()}&rdquo; as a medicine not in the list
              </li>
            </ul>
          </div>
        )}
      </div>
      {dupe && <p className="mt-2 rounded-md bg-amber-50 px-3 py-1.5 text-xs text-amber-800">{dupe}</p>}


      {items.length === 0 ? (
        <div className="mt-3 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-10 text-center">
          <Pill className="mb-2 size-6 text-slate-300" />
          <p className="text-sm text-slate-500">No medicines yet.</p>
          <p className="text-xs text-slate-400">Search above, or load a template.</p>
        </div>
      ) : (
        <>
        <div className="mt-3 mr-9 ml-11 hidden grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.2fr)_minmax(0,1fr)] gap-2 px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase sm:grid">
          <span>Dose</span>
          <span>Duration</span>
          <span>Instruction</span>
          <span>Others</span>
        </div>
        <ol className="mt-1 divide-y divide-slate-100 rounded-xl border border-slate-200">
          {items.map((it, i) => (
            <MedRow
              key={it.key}
              index={i}
              item={it}
              last={i === items.length - 1}
              lists={lists}
              onUpdate={(p) => update(i, p)}
              onRemove={() => onChange(items.filter((_, j) => j !== i))}
              onMove={(d) => move(i, d)}
              onEnterLast={() => searchRef.current?.focus()}
            />
          ))}
        </ol>
        </>
      )}
    </div>
  );
}

function MedRow({
  index,
  item,
  last,
  lists,
  onUpdate,
  onRemove,
  onMove,
  onEnterLast,
}: {
  index: number;
  item: RxItem;
  last: boolean;
  lists: Lists;
  onUpdate: (p: Partial<RxItem>) => void;
  onRemove: () => void;
  onMove: (d: -1 | 1) => void;
  onEnterLast: () => void;
}) {
  const [alts, setAlts] = useState<MedicineHit[] | null>(null);

  async function loadAlts() {
    if (alts) {
      setAlts(null);
      return;
    }
    if (!item.generic) return;
    const r = await fetch(`/api/medicines?generic=${encodeURIComponent(item.generic)}`);
    setAlts(r.ok ? await r.json() : []);
  }

  const rowRef = useRef<HTMLLIElement>(null);
  const lines = item.lines.length ? item.lines : [emptyLine()];

  /** Enter moves to the next dosage field of this medicine, then to the medicine search. */
  function focusNext(from: HTMLElement | null) {
    const inputs = Array.from(rowRef.current?.querySelectorAll<HTMLInputElement>("input[data-cell]") ?? []);
    const idx = from ? inputs.indexOf(from as HTMLInputElement) : -1;
    if (idx >= 0 && idx < inputs.length - 1) inputs[idx + 1].focus();
    else if (last) onEnterLast();
  }

  function setLine(n: number, patch: Partial<DoseLine>) {
    onUpdate({ lines: lines.map((l, j) => (j === n ? { ...l, ...patch } : l)) });
  }

  function addLine() {
    onUpdate({ lines: [...lines, emptyLine()] });
    setTimeout(() => {
      const doses = rowRef.current?.querySelectorAll<HTMLInputElement>("input[data-line-dose]");
      doses?.[doses.length - 1]?.focus();
    }, 0);
  }

  return (
    <li ref={rowRef} className="group px-3 py-2.5">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-brand-50 text-xs font-semibold text-brand-700 tabular-nums">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] leading-tight text-slate-900">
            <select
              value={item.form ?? ""}
              onChange={(e) => onUpdate({ form: e.target.value })}
              className="mr-1 cursor-pointer appearance-none rounded border-0 bg-transparent px-0.5 text-slate-500 underline decoration-slate-300 decoration-dotted underline-offset-4 hover:bg-slate-100 focus:ring-0"
              title="Change dosage form"
              aria-label="Dosage form"
            >
              {[item.form ?? "", ...MED_FORMS.filter((f) => f !== item.form)].map((f) => (
                <option key={f} value={f}>
                  {f || "—"}
                </option>
              ))}
            </select>
            <span className="font-semibold">{item.brand}</span> <span className="text-slate-600">{item.strength}</span>
          </p>
          {item.generic && <p className="truncate text-xs text-slate-500">{item.generic}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100">
          {item.generic && (
            <button type="button" onClick={loadAlts} className="btn btn-ghost btn-sm px-1.5" title="Replace with another brand of the same generic">
              <Repeat className="size-3.5" />
            </button>
          )}
          <button type="button" onClick={() => onMove(-1)} className="btn btn-ghost btn-sm px-1.5" title="Move up">
            <ArrowUp className="size-3.5" />
          </button>
          <button type="button" onClick={() => onMove(1)} className="btn btn-ghost btn-sm px-1.5" title="Move down">
            <ArrowDown className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onUpdate({ lines: [emptyLine()], note: "" })}
            className="btn btn-ghost btn-sm px-1.5"
            title="Clear dose, duration, instruction & others"
          >
            <Eraser className="size-3.5" />
          </button>
          <button type="button" onClick={onRemove} className="btn btn-ghost btn-sm px-1.5 hover:text-rose-600" title="Remove">
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>

      {alts && (
        <div className="mt-2 ml-8 flex flex-wrap gap-1.5 rounded-lg bg-slate-50 p-2">
          {alts.length <= 1 && <span className="text-xs text-slate-500">No other brands for this generic.</span>}
          {alts
            .filter((a) => !(a.brand === item.brand && a.strength === item.strength))
            .map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  onUpdate({ medicineId: a.id, brand: a.brand, strength: a.strength, form: a.form });
                  setAlts(null);
                }}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs hover:border-brand-400 hover:bg-brand-50"
                title={a.manufacturer ?? ""}
              >
                {a.form} <b>{a.brand}</b> {a.strength}
              </button>
            ))}
        </div>
      )}

      <div className="mt-2 ml-8 space-y-1.5">
        {lines.map((l, n) => (
          <div key={n} className="flex items-start gap-1.5">
            <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.2fr)_minmax(0,1fr)]">
              <ComboInput
                label="Dose"
                value={l.dose}
                onChange={(v) => setLine(n, { dose: v })}
                options={lists.doses}
                placeholder="Dose  1+0+1"
                onEnter={() => focusNext(document.activeElement as HTMLElement)}
                inputProps={{ "data-cell": true, "data-line-dose": true, ...(n === 0 ? { "data-dose": item.key } : {}), className: "input input-sm pr-7 font-medium" }}
              />
              <ComboInput
                label="Duration"
                value={l.duration}
                onChange={(v) => setLine(n, { duration: v })}
                options={lists.durations}
                placeholder="Duration"
                onEnter={() => focusNext(document.activeElement as HTMLElement)}
                inputProps={{ "data-cell": true }}
              />
              <ComboInput
                label="Instruction"
                value={l.instruction}
                onChange={(v) => setLine(n, { instruction: v })}
                options={lists.instructions}
                placeholder="Instruction  খাবার পরে"
                onEnter={() => focusNext(document.activeElement as HTMLElement)}
                inputProps={{ "data-cell": true }}
              />
              <ComboInput
                label="Others"
                value={l.others}
                onChange={(v) => setLine(n, { others: v })}
                options={lists.others}
                placeholder="Others"
                onEnter={() => focusNext(document.activeElement as HTMLElement)}
                inputProps={{ "data-cell": true }}
              />
            </div>
            {lines.length > 1 ? (
              <button
                type="button"
                onClick={() => onUpdate({ lines: lines.filter((_, j) => j !== n) })}
                className="btn btn-ghost btn-sm mt-0.5 size-7 shrink-0 px-0 hover:text-rose-600"
                title="Remove this dosage line"
              >
                <X className="size-3.5" />
              </button>
            ) : (
              <span className="w-7 shrink-0" />
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={addLine}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-brand-700 hover:bg-brand-50"
          title="Add another dosage line, e.g. a tapering course"
        >
          <Plus className="size-3" /> Add dosage line
        </button>
      </div>
    </li>
  );
}
