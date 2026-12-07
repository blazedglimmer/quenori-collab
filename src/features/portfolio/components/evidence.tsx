import { ArrowUpRight } from "@/components/icons";
import { PLATFORMS } from "@/features/platforms/registry";
import type { PlatformKey } from "@/features/platforms/types";
import type { KitAnalytics } from "../model";
import { KitImg } from "./kit-image";

/** Screenshots the creator explicitly chose to publish alongside their numbers. */
export function EvidenceStrip({
  platform,
  analytics,
  preview,
}: {
  platform: PlatformKey;
  analytics: KitAnalytics | null;
  preview: boolean;
}) {
  if (!analytics || analytics.publicEvidence.length === 0) return null;
  return (
    <div className="grid gap-4">
      <p className="max-w-prose text-[0.8125rem] leading-snug text-kit-muted">
        Screenshots from {PLATFORMS[platform].name} analytics, shared by the creator. They support the numbers above but
        aren&apos;t independently verified.
      </p>
      <ul className="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
        {analytics.publicEvidence.map((e) => (
          <li key={e.url}>
            <a
              href={e.url}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={preview ? -1 : undefined}
              className="group grid gap-2"
            >
              <span className="block max-h-80 overflow-hidden border border-kit-fg/20">
                <KitImg image={e} alt={e.context ?? `${PLATFORMS[platform].name} analytics screenshot`} preview={preview} sizes="(min-width: 768px) 25vw, 50vw" className="object-cover object-top" />
              </span>
              <span className="inline-flex items-center gap-1 text-[0.75rem] text-kit-muted group-hover:text-kit-fg">
                {e.context ?? "Analytics screenshot"}
                <ArrowUpRight className="size-3" />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
