"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Search, Trash2, ArrowUp, ArrowDown, Repeat, Plus, Pill, Eraser } from "lucide-react";
import type { MedicineHit, RxItem } from "@/lib/rx-types";
import { MED_FORMS } from "@/lib/catalog";

const key = () => Math.random().toString(36).slice(2, 10);

export function MedicinePanel({
  items,
  onChange,
  doses,
  durations,
  instructions,
}: {
  items: RxItem[];
  onChange: (items: RxItem[]) => void;
  doses: string[];
  durations: string[];
  instructions: string[];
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
      { key: k, medicineId: m.id, form: m.form, brand: m.brand, generic: m.generic, strength: m.strength, dose: "", duration: "", instruction: "" },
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
    onChange([...items, { key: k, form: form ?? "Tab.", brand: brand || raw, dose: "", duration: "", instruction: "" }]);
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

      <datalist id="dl-dose">{doses.map((d) => <option key={d} value={d} />)}</datalist>
      <datalist id="dl-duration">{durations.map((d) => <option key={d} value={d} />)}</datalist>
      <datalist id="dl-instruction">{instructions.map((d) => <option key={d} value={d} />)}</datalist>

      {items.length === 0 ? (
        <div className="mt-3 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-10 text-center">
          <Pill className="mb-2 size-6 text-slate-300" />
          <p className="text-sm text-slate-500">No medicines yet.</p>
          <p className="text-xs text-slate-400">Search above, or load a template.</p>
        </div>
      ) : (
        <ol className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
          {items.map((it, i) => (
            <MedRow
              key={it.key}
              index={i}
              item={it}
              last={i === items.length - 1}
              onUpdate={(p) => update(i, p)}
              onRemove={() => onChange(items.filter((_, j) => j !== i))}
              onMove={(d) => move(i, d)}
              onEnterLast={() => searchRef.current?.focus()}
            />
          ))}
        </ol>
      )}
    </div>
  );
}

function MedRow({
  index,
  item,
  last,
  onUpdate,
  onRemove,
  onMove,
  onEnterLast,
}: {
  index: number;
  item: RxItem;
  last: boolean;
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

  const enterNext = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const row = (e.target as HTMLElement).closest("li");
    const inputs = Array.from(row?.querySelectorAll<HTMLInputElement>("input[data-cell]") ?? []);
    const idx = inputs.indexOf(e.target as HTMLInputElement);
    if (idx >= 0 && idx < inputs.length - 1) inputs[idx + 1].focus();
    else if (last) onEnterLast();
  };

  return (
    <li className="group px-3 py-2.5">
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
            onClick={() => onUpdate({ dose: "", duration: "", instruction: "", note: "" })}
            className="btn btn-ghost btn-sm px-1.5"
            title="Clear dose, duration & instruction"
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

      <div className="mt-2 ml-8 grid grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.3fr)] gap-2">
        <input
          data-cell
          data-dose={item.key}
          list="dl-dose"
          value={item.dose ?? ""}
          onChange={(e) => onUpdate({ dose: e.target.value })}
          onKeyDown={enterNext}
          placeholder="Dose  e.g. 1+0+1"
          className="input input-sm font-medium"
        />
        <input
          data-cell
          list="dl-duration"
          value={item.duration ?? ""}
          onChange={(e) => onUpdate({ duration: e.target.value })}
          onKeyDown={enterNext}
          placeholder="Duration"
          className="input input-sm"
        />
        <input
          data-cell
          list="dl-instruction"
          value={item.instruction ?? ""}
          onChange={(e) => onUpdate({ instruction: e.target.value })}
          onKeyDown={enterNext}
          placeholder="Instruction  e.g. খাবার পরে"
          className="input input-sm"
        />
      </div>
    </li>
  );
}
