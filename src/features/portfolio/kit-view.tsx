import type { ReactNode } from "react";
import type { PlatformKey } from "@/features/platforms/types";
import { KitShell, type KitSurface } from "./components/chrome";
import { OverviewLayout } from "./layouts/overview";
import { ChannelLayout, DispatchLayout, GalleryLayout, PageLayout, ReelLayout, ReportLayout } from "./layouts/platform-layouts";
import type { KitModel, KitPlatform } from "./model";

/**
 * One layout per platform. A Record (not a fallthrough chain) so that adding a
 * platform key fails to compile until it has its own layout.
 */
const LAYOUTS: Record<PlatformKey, (props: { model: KitModel; platform: KitPlatform }) => ReactNode> = {
  x: DispatchLayout,
  instagram: GalleryLayout,
  linkedin: ReportLayout,
  tiktok: ReelLayout,
  facebook: PageLayout,
  youtube: ChannelLayout,
};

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
  const Layout = platform ? LAYOUTS[platform.key] : null;
  return (
    <KitShell model={model} surface={effective} embedded={embedded} extras={extras}>
      {platform && Layout ? <Layout model={model} platform={platform} /> : <OverviewLayout model={model} />}
    </KitShell>
  );
}

export type { KitSurface };
