// Shared rendering for the public kit routes: /@username (served by /u/[username])
// and the platform pages /x, /insta, /linkedin, /tiktok and /fb. Every route is
// fully static per username: data comes from tag-invalidated caches only, and
// anything request-specific (the owner pill, view counting) runs in the browser.

import "server-only";
import type { Metadata, Viewport } from "next";
import { notFound, redirect } from "next/navigation";
import { PLATFORMS } from "@/features/platforms/registry";
import type { PlatformKey } from "@/features/platforms/types";
import { absoluteUrl, kitPath, SITE } from "@/lib/site";
import { getPrerenderUsernames, getPublicKit } from "@/server/kits/load";
import { themeColor } from "./appearance";
import { OwnerPill, ViewBeacon } from "./components/kit-actions";
import { KitView, type KitSurface } from "./kit-view";
import { brandRoster, hasAnyAnalytics, visibleRateCards, type KitModel } from "./model";

export type KitRouteParams = Promise<{ username: string }>;

/**
 * Prerendered when no kit qualifies yet (Cache Components needs at least one
 * param). It can never be a username, so it renders "not found" without a query.
 */
const PLACEHOLDER = "~";

function platformOf(surface: KitSurface): PlatformKey | undefined {
  return surface === "index" ? undefined : surface;
}

/** Demo and discoverable kits are prerendered; every other kit renders on its first visit. */
export async function kitStaticParams(surface: KitSurface): Promise<{ username: string }[]> {
  try {
    const usernames = await getPrerenderUsernames(platformOf(surface));
    if (usernames.length > 0) return usernames.map((username) => ({ username }));
  } catch (error) {
    // The build still succeeds; kits then render on their first visit.
    console.warn(`[kits] Couldn't list kits to prerender: ${error instanceof Error ? error.message : String(error)}`);
  }
  return [{ username: PLACEHOLDER }];
}

type Loaded = { model: KitModel; indexable: boolean };

/** The kit for a route's metadata, or null when the page shouldn't exist. Never redirects. */
async function findKit(rawUsername: string, surface: KitSurface): Promise<Loaded | null> {
  if (rawUsername === PLACEHOLDER) return null;
  let result = await getPublicKit(rawUsername);
  // An old or look-alike link describes the kit it points to, so a link preview
  // fetched while the redirect is first being rendered still shows the right kit
  // and its canonical URL.
  if (result.status === "redirect") result = await getPublicKit(result.username);
  if (result.status !== "found") return null;
  const platform = platformOf(surface);
  if (platform && !result.model.platforms.some((p) => p.key === platform)) return null;
  // Search engines only see creators who opted in to discovery. Demo kits describe
  // fictional people, so they're never indexed.
  return { model: result.model, indexable: result.discoverable && !result.model.isDemo };
}

/** Resolves the kit for a page: redirects old or look-alike usernames, 404s the rest. */
async function loadKit(rawUsername: string, surface: KitSurface): Promise<Loaded> {
  if (rawUsername === PLACEHOLDER) notFound();
  const result = await getPublicKit(rawUsername);
  const platform = platformOf(surface);
  // Temporary redirects: a renamed username is released after its hold, so
  // browsers mustn't remember where it pointed.
  if (result.status === "redirect") redirect(kitPath(result.username, platform));
  if (result.status === "missing") notFound();

  let decoded = rawUsername;
  try {
    decoded = decodeURIComponent(rawUsername);
  } catch {
    notFound();
  }
  // One spelling per kit: /@Noor.Draws → /@noor.draws.
  if (decoded !== result.model.username) redirect(kitPath(result.model.username, platform));
  if (platform && !result.model.platforms.some((p) => p.key === platform)) notFound();
  return { model: result.model, indexable: result.discoverable && !result.model.isDemo };
}

// ─── Page ────────────────────────────────────────────────────────────────────

export async function PublicKit({ params, surface }: { params: KitRouteParams; surface: KitSurface }) {
  const { username } = await params;
  const { model, indexable } = await loadKit(username, surface);
  return (
    <>
      {indexable ? <KitJsonLd model={model} surface={surface} /> : null}
      <KitView
        model={model}
        surface={surface}
        extras={
          <>
            <ViewBeacon username={model.username} surface={surface} />
            <OwnerPill username={model.username} />
          </>
        }
      />
    </>
  );
}

// ─── Metadata ────────────────────────────────────────────────────────────────

function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–—-]+$/, "")}…`;
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** What the page offers, stated without any numbers: those live on the page with their sources. */
function describeKit(model: KitModel, platform: PlatformKey | undefined): string {
  const name = model.profile.displayName || model.username;
  const lead = model.profile.headline || model.profile.bio || "";
  const parts: string[] = [];
  if (hasAnyAnalytics(model)) parts.push("audience insights");
  const brands = brandRoster(platform ? model.collaborations.filter((c) => c.platform === platform) : model.collaborations).length;
  if (brands > 0) parts.push(brands === 1 ? "a brand collaboration" : `${brands} brand collaborations`);
  if (visibleRateCards(model, platform).length > 0) parts.push("rates");
  const offers = parts.length > 0 ? ` with ${listNames(parts)}` : "";
  const where = platform
    ? ` on ${PLATFORMS[platform].name}`
    : model.platforms.length > 0
      ? ` across ${listNames(model.platforms.map((p) => PLATFORMS[p.key].name))}`
      : "";
  const summary = `${name}'s media kit${where}${offers}.`;
  return truncate(lead ? `${lead.replace(/[.!?]?\s*$/, ".")} ${summary}` : summary, 200);
}

export async function kitMetadata(params: KitRouteParams, surface: KitSurface): Promise<Metadata> {
  const { username } = await params;
  const loaded = await findKit(username, surface);
  if (!loaded) return { title: "Media kit not found", robots: { index: false, follow: false } };

  const { model, indexable } = loaded;
  const platform = platformOf(surface);
  const name = model.profile.displayName || model.username;
  const title = platform ? `${name} on ${PLATFORMS[platform].name}: media kit` : `${name}: media kit`;
  const description = describeKit(model, platform);
  const path = kitPath(model.username, platform);

  return {
    title: { absolute: `${title} · ${SITE.name}` },
    description,
    alternates: { canonical: path },
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      type: "profile",
      title,
      description,
      url: path,
      siteName: SITE.name,
      username: model.username,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export async function kitViewport(params: KitRouteParams, surface: KitSurface): Promise<Viewport> {
  const { username } = await params;
  const loaded = await findKit(username, surface);
  return loaded ? { themeColor: themeColor(loaded.model.appearance) } : {};
}

// ─── Structured data ─────────────────────────────────────────────────────────

/** schema.org ProfilePage. Audience numbers are left out: they're the creator's own report. */
function KitJsonLd({ model, surface }: { model: KitModel; surface: KitSurface }) {
  const platform = platformOf(surface);
  const name = model.profile.displayName || model.username;
  const sameAs = [...model.platforms.map((p) => p.profileUrl), ...(model.profile.websiteUrl ? [model.profile.websiteUrl] : [])];
  const data = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: absoluteUrl(kitPath(model.username, platform)),
    name: platform ? `${name} on ${PLATFORMS[platform].name}: media kit` : `${name}: media kit`,
    ...(model.publishedAt ? { dateCreated: model.publishedAt } : {}),
    ...(model.updatedAt ? { dateModified: model.updatedAt } : {}),
    isPartOf: { "@type": "WebSite", name: SITE.name, url: SITE.url },
    mainEntity: {
      "@type": "Person",
      name,
      alternateName: `@${model.username}`,
      url: absoluteUrl(kitPath(model.username)),
      ...(model.profile.headline ? { description: model.profile.headline } : {}),
      ...(model.profile.avatar ? { image: absoluteUrl(model.profile.avatar.url) } : {}),
      ...(model.profile.languages.length > 0 ? { knowsLanguage: model.profile.languages } : {}),
      ...(sameAs.length > 0 ? { sameAs } : {}),
    },
  };
  return (
    <script
      type="application/ld+json"
      // Escaping "<" keeps creator text from closing the script element.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
