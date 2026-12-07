import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface FieldProps {
  label: ReactNode;
  /** Shown under the label; linked to the control with aria-describedby. */
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  className?: string;
  /** Render the label visually hidden (still read by screen readers). */
  hideLabel?: boolean;
  /** A single form control; it receives id, aria-describedby and aria-invalid. */
  children: ReactElement<{ id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean }>;
}

export function Field({ label, hint, error, optional, className, hideLabel, children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  const control = isValidElement(children)
    ? cloneElement(children, {
        id: children.props.id ?? id,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : undefined,
      })
    : children;
  const controlId = (isValidElement(children) && children.props.id) || id;

  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={controlId} className={cn("flex items-baseline justify-between gap-3 text-sm font-semibold", hideLabel && "sr-only")}>
        <span>{label}</span>
        {optional ? <span className="eyebrow font-normal text-muted">Optional</span> : null}
      </label>
      {hint ? (
        <p id={hintId} className="-mt-0.5 text-[0.8125rem] leading-snug text-muted">
          {hint}
        </p>
      ) : null}
      {control}
      {error ? (
        <p id={errorId} role="alert" className="text-[0.8125rem] font-medium text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** A fieldset with a legend styled like the section markers. */
export function FieldGroup({
  legend,
  description,
  children,
  className,
}: {
  legend: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <fieldset className={cn("grid gap-4", className)}>
      <legend className="mb-1 grid gap-1">
        <span className="text-base font-semibold">{legend}</span>
        {description ? <span className="text-sm text-muted">{description}</span> : null}
      </legend>
      {children}
    </fieldset>
  );
}
