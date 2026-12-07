import type { ReactNode } from "react";
import { KitShell, type KitSurface } from "./components/chrome";
import { OverviewLayout } from "./layouts/overview";
import { DispatchLayout, GalleryLayout, PageLayout, ReelLayout, ReportLayout } from "./layouts/platform-layouts";
import type { KitModel } from "./model";

/** Renders a kit surface: the overview, or one platform's own layout. */
export function KitView({
  model,
  surface,
  embedded = false,
  extras,
}: {
  model: KitModel;
  surface: KitSurface;
  embedded?: boolean;
  extras?: ReactNode;
}) {
  const platform = surface === "index" ? undefined : model.platforms.find((p) => p.key === surface);
  const effective: KitSurface = platform ? surface : "index";
  return (
    <KitShell model={model} surface={effective} embedded={embedded} extras={extras}>
      {!platform ? (
        <OverviewLayout model={model} />
      ) : platform.key === "x" ? (
        <DispatchLayout model={model} platform={platform} />
      ) : platform.key === "instagram" ? (
        <GalleryLayout model={model} platform={platform} />
      ) : platform.key === "linkedin" ? (
        <ReportLayout model={model} platform={platform} />
      ) : platform.key === "tiktok" ? (
        <ReelLayout model={model} platform={platform} />
      ) : (
        <PageLayout model={model} platform={platform} />
      )}
    </KitShell>
  );
}

export type { KitSurface };
