import Image from "next/image";
import { cn } from "@/lib/cn";
import type { KitImage as KitImageData } from "../model";

/**
 * Images on a kit. Public pages go through Next's optimiser; the builder
 * preview shows private draft uploads, which the optimiser can't fetch, so
 * they load directly (authorised by the draft cookie).
 */
export function KitImg({
  image,
  alt,
  preview,
  sizes,
  className,
  priority,
}: {
  image: KitImageData;
  alt: string;
  preview: boolean;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={image.url}
      alt={alt}
      width={image.width || 800}
      height={image.height || 800}
      sizes={sizes}
      unoptimized={preview}
      preload={priority}
      className={cn("h-auto w-full", className)}
    />
  );
}
