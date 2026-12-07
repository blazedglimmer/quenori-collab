"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { Close, Plus } from "@/components/icons";
import { cn } from "@/lib/cn";

/** Short tags (topics, languages): type and press Enter, or pick a suggestion. */
export function ChipsInput({
  label,
  hint,
  values,
  onChange,
  max,
  maxLength,
  suggestions = [],
  placeholder,
}: {
  label: string;
  hint?: string;
  values: string[];
  onChange: (values: string[]) => void;
  max: number;
  maxLength: number;
  suggestions?: readonly string[];
  placeholder?: string;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const full = values.length >= max;
  const lower = new Set(values.map((v) => v.toLowerCase()));

  const add = (raw: string) => {
    const v = raw.replace(/\s+/g, " ").trim().slice(0, maxLength);
    if (!v || full || lower.has(v.toLowerCase())) return;
    onChange([...values, v]);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add(text);
      setText("");
    } else if (e.key === "Backspace" && !text && values.length) {
      onChange(values.slice(0, -1));
    }
  };

  const open = suggestions.filter((s) => !lower.has(s.toLowerCase())).slice(0, 12);

  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        <span className="font-mono text-[0.6875rem] text-muted">
          {values.length}/{max}
        </span>
      </div>
      {hint ? <p className="-mt-1 text-[0.8125rem] leading-snug text-muted">{hint}</p> : null}
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 border border-ink/25 bg-paper-bright px-2 py-1.5 focus-within:border-ink focus-within:shadow-[0_0_0_3px_rgb(255_91_31/0.28)]">
        {values.map((v) => (
          <span key={v} className="inline-flex h-7 items-center gap-1 bg-ink pl-2.5 pr-1 text-[0.8125rem] font-medium text-paper">
            {v}
            <button
              type="button"
              onClick={() => onChange(values.filter((x) => x !== v))}
              className="grid size-5 place-items-center hover:bg-paper/20"
              aria-label={`Remove ${v}`}
            >
              <Close className="size-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => {
            add(text);
            setText("");
          }}
          disabled={full}
          placeholder={full ? "Limit reached" : placeholder}
          maxLength={maxLength}
          className="h-7 min-w-32 flex-1 bg-transparent px-1 text-[0.9375rem] placeholder:text-faint focus:outline-none"
        />
      </div>
      {open.length > 0 && !full ? (
        <div className="flex flex-wrap gap-1.5" aria-label={`Suggested ${label.toLowerCase()}`}>
          {open.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className={cn("inline-flex h-7 items-center gap-1 border border-ink/20 px-2 text-[0.8125rem] text-ink-soft hover:border-ink hover:text-ink")}
            >
              <Plus className="size-3" />
              {s}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
