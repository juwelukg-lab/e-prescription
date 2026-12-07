"use client";

import { forwardRef, useId, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { ChevronDown } from "lucide-react";

type Props = {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder?: string;
  label: string;
  /** Called on Enter when no list item is being picked (move to the next field). */
  onEnter?: () => void;
  className?: string;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement> & Record<`data-${string}`, string | boolean>;
};

/**
 * Text field with its own pick list: type to filter, click ▾ (or press ↓) to open the
 * full list, ↑/↓ + Enter to choose. Free text is always allowed.
 */
export const ComboInput = forwardRef<HTMLInputElement, Props>(function ComboInput(
  { value, onChange, options, placeholder, label, onEnter, className, inputProps },
  ref,
) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [hi, setHi] = useState(-1);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const listId = useId();

  const list = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q || showAll) return options.slice(0, 40);
    const starts = options.filter((o) => o.toLowerCase().startsWith(q));
    const contains = options.filter((o) => !o.toLowerCase().startsWith(q) && o.toLowerCase().includes(q));
    return [...starts, ...contains].slice(0, 40);
  }, [value, options, showAll]);

  const visible = open && list.length > 0;

  function pick(v: string) {
    onChange(v);
    setOpen(false);
    setShowAll(false);
    setHi(-1);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setShowAll(true);
        setHi(0);
      } else setHi((h) => Math.min(h + 1, list.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHi((h) => Math.max(h - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (visible && hi >= 0 && list[hi]) pick(list[hi]);
      else {
        setOpen(false);
        onEnter?.();
      }
    } else if (e.key === "Escape") {
      setOpen(false);
      setHi(-1);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div className={clsx("relative", className)}>
      <input
        ref={ref}
        value={value}
        placeholder={placeholder}
        aria-label={label}
        role="combobox"
        aria-expanded={visible}
        aria-controls={listId}
        autoComplete="off"
        className="input input-sm pr-7"
        onChange={(e) => {
          onChange(e.target.value);
          setShowAll(false);
          setOpen(true);
          setHi(-1); // typing never auto-picks; use ↓ then Enter to choose from the list
        }}
        onFocus={() => clearTimeout(closeTimer.current)}
        onBlur={() => {
          closeTimer.current = setTimeout(() => setOpen(false), 120);
        }}
        onKeyDown={onKeyDown}
        {...inputProps}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Show ${label.toLowerCase()} list`}
        title={`Show ${label.toLowerCase()} list (↓)`}
        onMouseDown={(e) => {
          e.preventDefault();
          const input = (e.currentTarget.previousSibling as HTMLInputElement | null) ?? null;
          input?.focus();
          setShowAll(true);
          setOpen((o) => !o);
          setHi(-1);
        }}
        className="absolute top-1/2 right-1 grid size-6 -translate-y-1/2 place-items-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        <ChevronDown className={clsx("size-3.5 transition-transform", visible && "rotate-180")} />
      </button>
      {visible && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-40 mt-1 max-h-60 w-full min-w-40 overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {list.map((o, i) => (
            <li
              key={o}
              role="option"
              aria-selected={i === hi}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(o);
              }}
              onMouseEnter={() => setHi(i)}
              className={clsx(
                "cursor-pointer px-2.5 py-1.5 text-[13px]",
                i === hi ? "bg-brand-50 text-brand-900" : "text-slate-700",
                o === value && "font-semibold",
              )}
            >
              {o}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});
