import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const control = [
  "w-full min-w-0 border border-ink/25 bg-paper-bright text-ink placeholder:text-faint",
  "transition-[border-color,box-shadow] duration-150 ease-out-quint",
  "hover:border-ink/50 focus-visible:border-ink focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgb(255_91_31/0.28)]",
  "disabled:cursor-not-allowed disabled:opacity-55",
  "aria-invalid:border-bad aria-invalid:focus-visible:shadow-[0_0_0_3px_rgb(179_38_30/0.22)]",
].join(" ");

export function Input({ className, type = "text", ...props }: ComponentProps<"input">) {
  return <input type={type} data-slot="input" className={cn(control, "h-11 px-3.5 text-[0.9375rem]", className)} {...props} />;
}

export function Textarea({ className, rows = 4, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      rows={rows}
      data-slot="textarea"
      className={cn(control, "field-sizing-content min-h-24 resize-y px-3.5 py-2.5 text-[0.9375rem] leading-relaxed", className)}
      {...props}
    />
  );
}

/** Native select: accessible, mobile-friendly, and works with form libraries as-is. */
export function NativeSelect({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        data-slot="select"
        className={cn(control, "h-11 appearance-none pl-3.5 pr-10 text-[0.9375rem]", className)}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink/70"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </div>
  );
}

/** An input with a fixed prefix or suffix (currency symbol, "@", "%"). */
export function AffixInput({
  prefix,
  suffix,
  className,
  inputClassName,
  ...props
}: Omit<ComponentProps<"input">, "prefix"> & { prefix?: React.ReactNode; suffix?: React.ReactNode; inputClassName?: string }) {
  return (
    <div
      className={cn(
        "flex h-11 items-stretch border border-ink/25 bg-paper-bright transition-[border-color,box-shadow] duration-150",
        "hover:border-ink/50 focus-within:border-ink focus-within:shadow-[0_0_0_3px_rgb(255_91_31/0.28)]",
        "has-[input[aria-invalid=true]]:border-bad",
        className,
      )}
    >
      {prefix ? <span className="flex items-center pl-3.5 pr-1 font-mono text-sm text-muted select-none">{prefix}</span> : null}
      <input
        data-slot="input"
        className={cn(
          "w-full min-w-0 bg-transparent px-3.5 text-[0.9375rem] text-ink placeholder:text-faint focus:outline-none",
          prefix ? "pl-1" : null,
          suffix ? "pr-1" : null,
          inputClassName,
        )}
        {...props}
      />
      {suffix ? <span className="flex items-center pl-1 pr-3.5 font-mono text-sm text-muted select-none">{suffix}</span> : null}
    </div>
  );
}
