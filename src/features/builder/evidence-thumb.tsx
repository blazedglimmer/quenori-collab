"use client";

import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import type { DraftImage } from "@/features/draft/types";
import { cn } from "@/lib/cn";

/**
 * A screenshot thumbnail that opens the full image, so the creator can check
 * values against what the screen actually says. Private media: plain <img>.
 */
export function EvidenceThumb({
  image,
  label,
  className,
}: {
  image: DraftImage;
  /** Accessible name and dialog title, e.g. the file name. */
  label: string;
  className?: string;
}) {
  return (
    <Dialog>
      <DialogTrigger
        className={cn(
          "group relative block shrink-0 overflow-hidden border border-ink/20 bg-paper-deep transition-colors hover:border-ink",
          className ?? "h-24 w-16",
        )}
        aria-label={`View screenshot: ${label}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- private draft media: bypasses the shared optimiser cache on purpose */}
        <img src={image.url} alt="" className="size-full object-cover object-top" loading="lazy" decoding="async" />
      </DialogTrigger>
      <DialogContent title={label} description="Compare the numbers with what your analytics show." className="max-w-2xl">
        <div className="max-h-[70dvh] overflow-y-auto border border-ink/20 bg-paper-deep">
          {/* eslint-disable-next-line @next/next/no-img-element -- private draft media */}
          <img src={image.url} alt={`Screenshot: ${label}`} width={image.width} height={image.height} className="h-auto w-full" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
