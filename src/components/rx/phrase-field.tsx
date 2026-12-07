"use client";

import { useId, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { X, Plus, GripVertical } from "lucide-react";
import { addFavourite } from "@/app/actions/rx";
import type { Category } from "@/lib/catalog";

type Props = {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  suggestions: string[];
  placeholder?: string;
  tone?: "default" | "danger";
  compact?: boolean;
  numbered?: boolean;
  /** Text typed by hand and added (+ or Enter) is also saved to this quick-pick list. */
  saveTo?: { category: Category; label: string };
};

/**
 * Phrases saved from this page, per list. Kept outside the component so they are still
 * suggested after the field remounts (e.g. switching History tabs) until the page reloads.
 */
const savedThisSession = new Map<Category, string[]>();

/**
 * Chip list with typeahead. Enter adds the highlighted suggestion or the typed text.
 * Click a chip to edit it; drag the grip to reorder.
 */
export function PhraseField({ label, values, onChange, suggestions, placeholder, tone = "default", compact, numbered, saveTo }: Props) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1);
  const [editing, setEditing] = useState<number | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const listId = useId();
  const [saved, setSaved] = useState<string[]>(() => (saveTo && savedThisSession.get(saveTo.category)) || []);
  const [note, setNote] = useState<string | null>(null);
  const noteTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const lower = new Set(values.map((v) => v.toLowerCase()));
  // Lower-case, punctuation-free, with common abbreviations spelled out (USG = ultrasonogram, X-ray = xray).
  const norm = (s: string) =>
    ` ${s.toLowerCase().replace(/x-ray/g, "xray").replace(/[^\p{L}\p{N}]+/gu, " ")} `
      .replace(/ (usg|ultrasound|ultrasonography) /g, " ultrasonogram ")
      .replace(/ (ct scan|ct\.? scan) /g, " ct ")
      .trim();
  const matches = useMemo(() => {
    const q = text.trim().toLowerCase();
    const pool = [...suggestions, ...saved].filter((s) => !lower.has(s.toLowerCase()));
    if (!q) return pool.slice(0, 8);
    const starts = pool.filter((s) => s.toLowerCase().startsWith(q));
    const contains = pool.filter((s) => !s.toLowerCase().startsWith(q) && s.toLowerCase().includes(q));
    // Then every typed word anywhere, in any order ("usg whole" → "Ultrasonogram of Whole Abdomen").
    const words = norm(q).split(" ").filter(Boolean);
    const loose =
      words.length > 1 || starts.length + contains.length < 8
        ? pool.filter((s) => {
            if (s.toLowerCase().includes(q)) return false;
            const n = ` ${norm(s)}`;
            return words.every((w) => n.includes(` ${w}`)); // word starts: "abd" → abdomen, but "ct" ≠ "functional"
          }).sort((a, b) => a.length - b.length) // shortest = most general test first
        : [];
    return [...starts, ...contains, ...loose].slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, suggestions, saved, values]);
  const known = useMemo(() => new Set([...suggestions, ...saved].map((s) => s.toLowerCase())), [suggestions, saved]);

  function add(v: string) {
    const t = v.trim();
    if (!t) return;
    if (!lower.has(t.toLowerCase())) onChange([...values, t]);
    // New phrase typed by hand: keep it in the quick-pick list straight away (not only when the Rx is saved).
    if (saveTo && !known.has(t.toLowerCase())) {
      const next = [...(savedThisSession.get(saveTo.category) ?? []), t];
      savedThisSession.set(saveTo.category, next);
      setSaved(next);
      setNote(`Saved to ${saveTo.label} list`);
      clearTimeout(noteTimer.current);
      noteTimer.current = setTimeout(() => setNote(null), 2500);
      addFavourite(saveTo.category, t).then((r) => {
        if (!r.ok) setNote(`Could not save to ${saveTo.label} list`);
      }, () => setNote(`Could not save to ${saveTo.label} list`));
    }
    setText("");
    setHi(-1);
    setOpen(false); // reopens on typing or ↓, so the list never sits over the next section
    inputRef.current?.focus();
  }

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setHi((h) => Math.min(h + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHi((h) => Math.max(h - 1, -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      add(hi >= 0 && matches[hi] ? matches[hi] : text);
    } else if (e.key === "Escape") {
      setOpen(false);
      setHi(-1);
    } else if (e.key === "Backspace" && !text && values.length) {
      onChange(values.slice(0, -1));
    }
  }

  function commitEdit(i: number, v: string) {
    const t = v.trim();
    const next = [...values];
    if (t) next[i] = t;
    else next.splice(i, 1);
    onChange(next);
    setEditing(null);
  }

  function drop(to: number) {
    if (dragFrom === null || dragFrom === to) return;
    const next = [...values];
    const [m] = next.splice(dragFrom, 1);
    next.splice(to, 0, m);
    onChange(next);
    setDragFrom(null);
  }

  return (
    <div className="group/field">
      <div className="mb-1.5 flex items-center justify-between">
        <span className={clsx("text-[13px] font-semibold", tone === "danger" ? "text-rose-700" : "text-slate-700")}>{label}</span>
        {values.length > 0 && (
          <button type="button" onClick={() => onChange([])} className="text-[11px] text-slate-400 hover:text-rose-600">
            Clear
          </button>
        )}
      </div>

      {values.length > 0 && (
        <ul className={clsx("mb-2 flex gap-1.5", compact ? "flex-wrap" : "flex-col")}>
          {values.map((v, i) => (
            <li
              key={v + i}
              draggable={editing === null}
              onDragStart={() => setDragFrom(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => drop(i)}
              className={clsx(
                "chip group/chip",
                !compact && "w-full justify-between py-1",
                tone === "danger" && "border-rose-200 bg-rose-50 text-rose-800",
                dragFrom === i && "opacity-40",
              )}
            >
              {editing === i ? (
                <input
                  autoFocus
                  defaultValue={v}
                  className="w-full bg-transparent outline-none"
                  onBlur={(e) => commitEdit(i, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitEdit(i, (e.target as HTMLInputElement).value);
                    if (e.key === "Escape") setEditing(null);
                  }}
                />
              ) : (
                <span className="flex min-w-0 items-start gap-1">
                  {!compact && <GripVertical className="mt-0.5 size-3.5 shrink-0 cursor-grab text-slate-300 group-hover/chip:text-slate-400" />}
                  {numbered && <span className="text-slate-400 tabular-nums">{i + 1}.</span>}
                  <button type="button" className="min-w-0 text-left break-words" title="Click to edit" onClick={() => setEditing(i)}>
                    {v}
                  </button>
                </span>
              )}
              <button
                type="button"
                aria-label={`Remove ${v}`}
                onClick={() => onChange(values.filter((_, j) => j !== i))}
                className="grid size-5 shrink-0 place-items-center rounded text-slate-400 hover:bg-white hover:text-rose-600"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative">
        <div className="flex gap-1.5">
          <input
            ref={inputRef}
            value={text}
            placeholder={placeholder ?? `Add ${label.toLowerCase()}…`}
            className="input input-sm"
            role="combobox"
            aria-expanded={open && matches.length > 0}
            aria-controls={listId}
            onChange={(e) => {
              setText(e.target.value);
              setOpen(true);
              setHi(-1);
            }}
            onFocus={() => { clearTimeout(closeTimer.current); setOpen(true); }}
            onClick={() => setOpen(true)}
            onBlur={() => { closeTimer.current = setTimeout(() => setOpen(false), 120); }}
            onKeyDown={onKey}
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm px-2"
            onClick={() => add(text)}
            aria-label="Add"
            title={saveTo ? `Add (new entries are also saved to the ${saveTo.label} list)` : "Add"}
          >
            <Plus className="size-4" />
          </button>
        </div>
        {note && <p className="mt-1 text-[11px] text-emerald-700" role="status">{note}</p>}
        {open && matches.length > 0 && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
          >
            {matches.map((m, i) => (
              <li
                key={m}
                role="option"
                aria-selected={i === hi}
                onMouseDown={(e) => {
                  e.preventDefault();
                  add(m);
                }}
                onMouseEnter={() => setHi(i)}
                className={clsx("cursor-pointer px-3 py-1.5 text-[13px]", i === hi ? "bg-brand-50 text-brand-900" : "text-slate-700")}
              >
                {m}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
