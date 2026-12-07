"use client";

import { Checkbox as CheckboxPrimitive, Switch as SwitchPrimitive, ToggleGroup } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center border border-ink bg-paper-bright p-0.5 transition-colors duration-150",
        "data-[state=checked]:bg-ink disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "block size-[1.125rem] bg-ink transition-transform duration-200 ease-out-quint",
          "data-[state=checked]:translate-x-5 data-[state=checked]:bg-signal",
        )}
      />
    </SwitchPrimitive.Root>
  );
}

/** A switch with a label and optional description, laid out as one row. */
export function SwitchRow({
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
  id,
}: {
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  id: string;
}) {
  return (
    <div className="flex items-start justify-between gap-6">
      <div className="grid gap-0.5">
        <label htmlFor={id} className="cursor-pointer text-sm font-semibold">
          {label}
        </label>
        {description ? <p className="text-[0.8125rem] leading-snug text-muted">{description}</p> : null}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} />
    </div>
  );
}

export function Checkbox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer grid size-5 shrink-0 place-items-center border border-ink bg-paper-bright transition-colors",
        "data-[state=checked]:bg-ink data-[state=checked]:text-paper disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator>
        <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  description?: string;
}

/** Single-choice segmented control (radio semantics via Radix ToggleGroup). */
export function Segmented<T extends string>({
  value,
  onValueChange,
  options,
  label,
  className,
  size = "md",
}: {
  value: T;
  onValueChange: (value: T) => void;
  options: SegmentedOption<T>[];
  label: string;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={value}
      onValueChange={(v) => {
        if (v) onValueChange(v as T);
      }}
      className={cn("inline-flex flex-wrap border border-ink", className)}
    >
      {options.map((o) => (
        <ToggleGroup.Item
          key={o.value}
          value={o.value}
          title={o.description}
          className={cn(
            "-ml-px border-l border-ink first:ml-0 first:border-l-0 font-semibold transition-colors duration-150",
            "hover:bg-ink/[0.06] data-[state=on]:bg-ink data-[state=on]:text-paper",
            size === "sm" ? "h-8 px-3 text-[0.8125rem]" : "h-10 px-4 text-sm",
          )}
        >
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
