"use client";

import { useId, useRef, useState } from "react";
import { ImageIcon, TrashIcon, Upload } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { DraftImage } from "@/features/draft/types";
import { cn } from "@/lib/cn";
import { useBuilderMode } from "./store";
import { ACCEPT_ATTR, processAndUpload, UploadError, type UploadKind } from "./upload";

/**
 * Upload control for a single image. Images are shown straight from the
 * authorising media route (no shared optimiser cache), so drafts stay private.
 */
export function ImageUpload({
  label,
  hint,
  kind,
  value,
  onChange,
  shape = "square",
  className,
}: {
  label: string;
  hint?: string;
  kind: UploadKind;
  value: DraftImage | null;
  onChange: (image: DraftImage | null) => void;
  shape?: "square" | "circle" | "wide";
  className?: string;
}) {
  const mode = useBuilderMode();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handle(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await processAndUpload(file, kind, mode === "create" ? "draft" : "studio"));
    } catch (e) {
      setError(e instanceof UploadError ? e.message : "The upload failed. Please try again.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className={cn("grid gap-2", className)}>
      <div className="grid gap-0.5">
        <label htmlFor={inputId} className="text-sm font-semibold">
          {label}
        </label>
        {hint ? <p className="text-[0.8125rem] leading-snug text-muted">{hint}</p> : null}
      </div>
      <div className="flex items-center gap-4">
        <div
          className={cn(
            "grid shrink-0 place-items-center overflow-hidden border border-ink/20 bg-paper-deep",
            shape === "circle" && "size-20 rounded-full",
            shape === "square" && "size-20",
            shape === "wide" && "h-20 w-32",
          )}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element -- private draft media: bypasses the shared optimiser cache on purpose
            <img src={value.url} alt="" className={cn("size-full", kind === "BRAND_LOGO" ? "object-contain p-2" : "object-cover")} />
          ) : (
            <ImageIcon className="size-6 text-faint" />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            id={inputId}
            type="file"
            accept={ACCEPT_ATTR}
            className="sr-only"
            onChange={(e) => handle(e.target.files?.[0])}
            disabled={busy}
          />
          <Button variant="quiet" size="sm" onClick={() => input.current?.click()} disabled={busy} aria-describedby={error ? `${inputId}-error` : undefined}>
            <Upload />
            {busy ? "Uploading…" : value ? "Replace" : "Upload"}
          </Button>
          {value && !busy ? (
            <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
              <TrashIcon />
              Remove
            </Button>
          ) : null}
        </div>
      </div>
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="text-[0.8125rem] font-medium text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}
