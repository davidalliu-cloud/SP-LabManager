"use client";

import { useEffect, useState, type ReactNode } from "react";
import { fmt, isNum, parseNum, type Num } from "@/lib/geotech/math";

/**
 * Building blocks for the soil worksheets. The worksheets are controlled: each
 * keystroke updates the record in memory and every derived value on the sheet
 * recomputes at once, the way the lab's Excel sheets do, and nothing reaches
 * the shared register until "Ruaj" is pressed.
 */

/** A number box that keeps what is typed ("2," "0.0") while exposing a number. */
export function NumInput({
  value,
  onChange,
  disabled,
  className = "",
  placeholder,
  ariaLabel
}: {
  value: Num;
  onChange: (value: Num) => void;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const [text, setText] = useState(isNum(value) ? String(value) : "");
  // Follow the value when it changes from outside (a row removed, a reset),
  // but not while the box already reads as that number.
  useEffect(() => {
    if (parseNum(text) !== value) setText(isNum(value) ? String(value) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      type="text"
      inputMode="decimal"
      value={text}
      disabled={disabled}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={(event) => {
        setText(event.target.value);
        onChange(parseNum(event.target.value));
      }}
      className={`input h-8 px-1 text-center ${className}`}
    />
  );
}

export function TextInput({
  value,
  onChange,
  disabled,
  className = "",
  placeholder,
  type = "text"
}: {
  value?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  type?: "text" | "date";
}) {
  return (
    <input
      type={type}
      value={value ?? ""}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className={`input ${className}`}
    />
  );
}

export function GField({ label, children, className = "" }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block text-sm font-medium text-ink ${className}`}>
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

/** A computed value, shown in the grey "calculated" style. */
export function Derived({ value, digits = 2, unit, className = "" }: { value: Num; digits?: number; unit?: string; className?: string }) {
  return (
    <div className={`flex h-8 items-center justify-center rounded-md bg-lab-porcelain px-1 text-sm font-semibold text-ink ${className}`}>
      {fmt(value, digits)}
      {unit && isNum(value) ? <span className="ml-1 text-xs font-normal text-muted">{unit}</span> : null}
    </div>
  );
}

/** A labelled result tile under a table. */
export function ResultTile({ label, value, digits = 2, unit }: { label: ReactNode; value: Num | string; digits?: number; unit?: string }) {
  const shown = typeof value === "string" ? value || "-" : fmt(value, digits);
  return (
    <div className="rounded-md border border-line px-3 py-2">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 text-base font-semibold text-ink">
        {shown}
        {unit && shown !== "-" ? <span className="ml-1 text-xs font-normal text-muted">{unit}</span> : null}
      </div>
    </div>
  );
}

export function Section({ title, hint, actions, children }: { title: ReactNode; hint?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="border-b border-line p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">{title}</h3>
          {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
        </div>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </div>
      <div className="mt-4">{children}</div>
    </div>
  );
}

/** "Shto rresht" / "Hiq të fundit" pair for a variable-length table. */
export function RowButtons({
  count,
  min = 1,
  disabled,
  onAdd,
  onRemove,
  addLabel = "Shto rresht"
}: {
  count: number;
  min?: number;
  disabled?: boolean;
  onAdd: () => void;
  onRemove: () => void;
  addLabel?: string;
}) {
  return (
    <>
      <button type="button" className="btn-secondary px-3" onClick={onRemove} disabled={disabled || count <= min}>
        Hiq të fundit
      </button>
      <button type="button" className="btn-secondary px-3" onClick={onAdd} disabled={disabled}>
        {addLabel}
      </button>
    </>
  );
}

export const th = "border-b border-line px-2 py-1 text-center text-xs font-medium text-muted";
export const thLeft = "border-b border-line px-2 py-1 text-left text-xs font-medium text-muted";
export const td = "border-b border-line px-1 py-1";
export const tdLabel = "border-b border-line px-2 py-1 text-xs text-ink";

/** Immutable update of one item in a list. */
export function updateAt<T>(list: T[], index: number, patch: Partial<T>): T[] {
  return list.map((item, i) => (i === index ? { ...item, ...patch } : item));
}

/** Props every soil-test editor receives. */
export interface GeotechEditorProps<D, R> {
  data: D;
  results: R;
  onChange: (data: D) => void;
  disabled: boolean;
}
