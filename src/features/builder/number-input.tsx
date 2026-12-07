"use client";

import { useState, type ComponentProps } from "react";
import { AffixInput, Input } from "@/components/ui/input";
import { parseLooseNumber } from "./ui";

const grouping = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });

function display(value: number | null): string {
  return value === null || !Number.isFinite(value) ? "" : grouping.format(value);
}

type Props = Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "prefix"> & {
  value: number | null;
  onValueChange: (value: number | null) => void;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
};

/**
 * A text field for numbers that accepts the ways people actually write them
 * ("12.4K", "1,200", "3.1%"), keeps empty as null, and never invents a value.
 */
export function NumberInput({ value, onValueChange, prefix, suffix, onBlur, className, ...props }: Props) {
  const [text, setText] = useState(() => display(value));
  const [synced, setSynced] = useState<number | null>(value);
  const [invalid, setInvalid] = useState(false);

  // An outside change (autofill from a screenshot, a reset) replaces the text.
  if (!Object.is(value, synced)) {
    setSynced(value);
    setText(display(value));
    setInvalid(false);
  }

  const shared = {
    ...props,
    inputMode: "decimal" as const,
    autoComplete: "off",
    value: text,
    "aria-invalid": invalid || props["aria-invalid"] ? true : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const next = e.target.value;
      setText(next);
      const parsed = parseLooseNumber(next);
      if (parsed === null) {
        setInvalid(false);
        setSynced(null);
        onValueChange(null);
      } else if (Number.isFinite(parsed) && parsed >= 0) {
        setInvalid(false);
        setSynced(parsed);
        onValueChange(parsed);
      } else {
        setInvalid(true);
      }
    },
    onBlur: (e: React.FocusEvent<HTMLInputElement>) => {
      setText(display(value));
      setInvalid(false);
      onBlur?.(e);
    },
  };

  if (prefix || suffix) return <AffixInput prefix={prefix} suffix={suffix} className={className} {...shared} />;
  return <Input className={className} {...shared} />;
}
