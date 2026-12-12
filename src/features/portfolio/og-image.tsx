// Link-preview images (Open Graph / X cards) for kits and the site. Rendered with
// next/og; colours come from the kit's own theme so a shared link looks like the kit.

import "server-only";
import { ImageResponse } from "next/og";
import { getMetric, PLATFORMS } from "@/features/platforms/registry";
import { formatMetric, initials } from "@/lib/format";
import { displayKitUrl, SITE } from "@/lib/site";
import { getPublicKit } from "@/server/kits/load";
import { ACCENTS, THEMES } from "./appearance";
import type { KitSurface } from "./components/chrome";
import { heroMetric, metricValue, type KitModel } from "./model";

export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_CONTENT_TYPE = "image/png";

interface Palette {
  bg: string;
  fg: string;
  accent: string;
  muted: string;
  rule: string;
  onAccent: string;
}

function rgba(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Relative luminance, to pick readable text on the accent colour. */
function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

function palette(model: KitModel | null): Palette {
  const theme = THEMES[model?.appearance.theme ?? "newsprint"];
  const [bg, fg] = theme.swatch;
  const fill = ACCENTS[model?.appearance.accent ?? "vermilion"].fill;
  const accent = fill === "currentColor" ? fg : fill;
  return {
    bg,
    fg,
    accent,
    muted: rgba(fg, 0.68),
    rule: rgba(fg, 0.22),
    onAccent: luminance(accent) > 0.4 ? "#121212" : "#ffffff",
  };
}

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

function nameSize(name: string): number {
  if (name.length <= 12) return 128;
  if (name.length <= 18) return 104;
  if (name.length <= 26) return 84;
  return 68;
}

interface Stat {
  value: string;
  label: string;
}

/** Up to three of the creator's own confirmed numbers, labelled by platform and metric. */
function stats(model: KitModel, surface: KitSurface): Stat[] {
  if (surface !== "index") {
    const platform = model.platforms.find((p) => p.key === surface);
    if (!platform?.analytics) return [];
    return PLATFORMS[surface].primaryMetrics.flatMap((key) => {
      const value = metricValue(platform.analytics, key);
      const def = getMetric(surface, key);
      return value !== null && def ? [{ value: formatMetric(value, def.unit), label: def.label }] : [];
    }).slice(0, 3);
  }
  return model.platforms
    .flatMap((p) => {
      const hero = heroMetric(p);
      const def = hero ? getMetric(p.key, hero.key) : undefined;
      return hero && def ? [{ value: formatMetric(hero.value, def.unit), label: `${PLATFORMS[p.key].name} ${def.short.toLowerCase()}` }] : [];
    })
    .slice(0, 3);
}

function KitCard({ model, surface }: { model: KitModel; surface: KitSurface }) {
  const c = palette(model);
  const name = clip(model.profile.displayName || model.username, 40);
  const headline = model.profile.headline ? clip(model.profile.headline, 120) : null;
  const numbers = stats(model, surface);
  const label = surface === "index" ? "MEDIA KIT" : `MEDIA KIT · ${PLATFORMS[surface].name.toUpperCase()}`;
  const url = displayKitUrl(model.username, surface === "index" ? undefined : surface);

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: c.bg, color: c.fg, padding: "56px 64px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 20, height: 20, background: c.accent }} />
          <div style={{ fontSize: 22, letterSpacing: 4 }}>{label}</div>
        </div>
        {model.isDemo ? (
          <div style={{ display: "flex", fontSize: 20, letterSpacing: 3, padding: "8px 14px", border: `2px solid ${c.fg}` }}>
            DEMO PROFILE · FICTIONAL
          </div>
        ) : null}
      </div>

      <div style={{ display: "flex", flexGrow: 1, alignItems: "center", gap: 48 }}>
        <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, maxWidth: numbers.length > 0 ? 1072 : 900 }}>
          <div style={{ fontSize: nameSize(name), lineHeight: 0.95, letterSpacing: -3 }}>{name}</div>
          {headline ? <div style={{ marginTop: 28, fontSize: 34, lineHeight: 1.25, color: c.muted, maxWidth: 940 }}>{headline}</div> : null}
        </div>
        {numbers.length === 0 ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 168,
              height: 168,
              flexShrink: 0,
              background: c.accent,
              color: c.onAccent,
              fontSize: 64,
              letterSpacing: -1,
            }}
          >
            {initials(name) || "·"}
          </div>
        ) : null}
      </div>

      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", borderTop: `2px solid ${c.rule}`, paddingTop: 28 }}>
        {numbers.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", gap: 56 }}>
              {numbers.map((s) => (
                <div key={s.label} style={{ display: "flex", flexDirection: "column" }}>
                  <div style={{ fontSize: 56, lineHeight: 1, letterSpacing: -1 }}>{s.value}</div>
                  <div style={{ marginTop: 8, fontSize: 20, color: c.muted }}>{s.label}</div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: 16, color: c.muted }}>Figures reported by the creator</div>
          </div>
        ) : (
          <div style={{ fontSize: 22, color: c.muted }}>{SITE.name}</div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 22 }}>
          <div style={{ width: 10, height: 10, background: c.accent }} />
          {url}
        </div>
      </div>
    </div>
  );
}

function SiteCard() {
  const c = palette(null);
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: c.bg, color: c.fg, padding: "56px 64px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ width: 20, height: 20, background: c.accent }} />
        <div style={{ fontSize: 22, letterSpacing: 4 }}>{SITE.name.toUpperCase()}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "center" }}>
        <div style={{ fontSize: 112, lineHeight: 0.95, letterSpacing: -4, maxWidth: 1000 }}>{SITE.tagline}</div>
        <div style={{ marginTop: 32, fontSize: 32, lineHeight: 1.3, color: c.muted, maxWidth: 900 }}>
          Free media kits for creators on X, Instagram, LinkedIn, TikTok, Facebook and YouTube.
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", borderTop: `2px solid ${c.rule}`, paddingTop: 28, fontSize: 22 }}>
        <div style={{ color: c.muted }}>{`A ${SITE.parentName} product`}</div>
        <div>{SITE.url.replace(/^https?:\/\//, "")}</div>
      </div>
    </div>
  );
}

export function siteOgImage(): ImageResponse {
  return new ImageResponse(<SiteCard />, OG_SIZE);
}

/** The preview image for a kit page; falls back to the site card when there's no live kit. */
export async function kitOgImage(params: Promise<{ username: string }>, surface: KitSurface): Promise<ImageResponse> {
  const { username } = await params;
  let result = await getPublicKit(username).catch(() => null);
  // Old and look-alike links preview the kit they redirect to.
  if (result?.status === "redirect") result = await getPublicKit(result.username).catch(() => null);
  if (result?.status !== "found") return siteOgImage();
  if (surface !== "index" && !result.model.platforms.some((p) => p.key === surface)) return siteOgImage();
  return new ImageResponse(<KitCard model={result.model} surface={surface} />, OG_SIZE);
}
