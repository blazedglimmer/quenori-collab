import { ArrowUpRight, PlatformMark } from "@/components/icons";
import { DISCLOSURES } from "@/features/draft/types";
import { PLATFORMS } from "@/features/platforms/registry";
import { cn } from "@/lib/cn";
import { formatMoney, fromMinorUnits } from "@/lib/currency";
import { formatCount, formatMonth, formatPercent } from "@/lib/format";
import { displayUrl } from "@/lib/urls";
import {
  brandRoster,
  campaignTotals,
  sortedCollaborations,
  type KitCollaboration,
  type KitModel,
  type KitPost,
} from "../model";
import { MeterList } from "./charts";
import { KitImg } from "./kit-image";
import { Figure } from "./primitives";

const POST_LINK_REL = "noopener noreferrer nofollow ugc";

export function endorsementDisclaimer(name: string): string {
  return `Brands appear because ${name || "the creator"} reports working with them. Listing a brand doesn't mean it endorses this creator.`;
}

/** Brand names set as type, with uploaded logos where the creator added them. */
export function BrandRoster({ model, collaborations, className }: { model: KitModel; collaborations?: KitCollaboration[]; className?: string }) {
  const brands = brandRoster(collaborations ?? model.collaborations);
  if (brands.length === 0) return null;
  return (
    <div className={cn("grid gap-6", className)}>
      <ul className="flex flex-wrap items-center gap-x-[0.35em] gap-y-2 kit-display text-[clamp(1.75rem,6cqi,4.25rem)] leading-[1.05]">
        {brands.map((b, i) => (
          <li key={b.name} className="inline-flex items-center gap-[0.35em]">
            {b.logo ? (
              <span className="inline-flex h-[0.9em] items-center">
                <KitImg
                  image={b.logo}
                  alt={b.name}
                  preview={model.isPreview}
                  sizes="160px"
                  className="h-full w-auto max-w-[4em] object-contain"
                />
              </span>
            ) : (
              <span>{b.name}</span>
            )}
            {i < brands.length - 1 ? (
              <span aria-hidden className="text-kit-accent-ink">
                /
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="max-w-prose text-[0.75rem] leading-snug text-kit-muted">{endorsementDisclaimer(model.profile.displayName)}</p>
    </div>
  );
}

/** Totals across campaigns plus views per campaign. Shows only what was reported. */
export function CampaignPerformance({ collaborations, className }: { collaborations: KitCollaboration[]; className?: string }) {
  if (collaborations.length === 0) return null;
  const all = campaignTotals(collaborations.flatMap((c) => c.posts));
  const brands = new Set(collaborations.map((c) => c.brand.name.toLowerCase())).size;
  const perCampaign = collaborations
    .map((c) => ({ c, t: campaignTotals(c.posts) }))
    .filter(({ t }) => t.views !== null && t.views > 0)
    .sort((a, b) => (b.t.views ?? 0) - (a.t.views ?? 0));

  return (
    <div className={cn("grid gap-10 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]", className)}>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-8 self-start">
        <div className="grid gap-2">
          <dt className="order-2 text-[0.8125rem] text-kit-muted">Campaigns</dt>
          <dd className="order-1">
            <Figure value={collaborations.length} size="lg" />
          </dd>
        </div>
        <div className="grid gap-2">
          <dt className="order-2 text-[0.8125rem] text-kit-muted">Brands</dt>
          <dd className="order-1">
            <Figure value={brands} size="lg" />
          </dd>
        </div>
        {all.views !== null ? (
          <div className="grid gap-2">
            <dt className="order-2 text-[0.8125rem] text-kit-muted">Views across campaign posts</dt>
            <dd className="order-1">
              <Figure value={all.views} size="lg" />
            </dd>
          </div>
        ) : null}
        {all.engagementRate !== null ? (
          <div className="grid gap-2">
            <dt className="order-2 text-[0.8125rem] text-kit-muted">
              {all.rateIsComputed ? "Engagement (interactions ÷ views)" : "Average engagement rate"}
            </dt>
            <dd className="order-1">
              <Figure value={all.engagementRate} unit="percent" size="lg" />
            </dd>
          </div>
        ) : null}
      </dl>
      {perCampaign.length >= 2 ? (
        <div className="grid content-start gap-4">
          <h3 className="eyebrow text-kit-muted">Views by campaign</h3>
          <MeterList
            label="Views by campaign"
            max={0}
            limit={6}
            format={formatCount}
            rows={perCampaign.map(({ c, t }) => ({
              label: c.title ? `${c.brand.name} — ${c.title}` : c.brand.name,
              value: t.views ?? 0,
            }))}
          />
        </div>
      ) : null}
    </div>
  );
}

function PostMetrics({ post, className }: { post: KitPost; className?: string }) {
  const items: [string, string][] = [];
  if (post.views !== null) items.push(["views", formatCount(post.views)]);
  if (post.likes !== null) items.push(["likes", formatCount(post.likes)]);
  if (post.comments !== null) items.push(["comments", formatCount(post.comments)]);
  if (post.shares !== null) items.push(["shares", formatCount(post.shares)]);
  if (post.saves !== null) items.push(["saves", formatCount(post.saves)]);
  if (post.engagementRate !== null) items.push(["engagement", formatPercent(post.engagementRate)]);
  if (items.length === 0) return null;
  return (
    <dl className={cn("flex flex-wrap gap-x-4 gap-y-1 font-mono text-[0.75rem]", className)}>
      {items.map(([label, value]) => (
        <div key={label} className="flex items-baseline gap-1.5">
          <dd className="num font-semibold">{value}</dd>
          <dt className="text-kit-muted">{label}</dt>
        </div>
      ))}
    </dl>
  );
}

export function PostLink({ post, preview, index }: { post: KitPost; preview: boolean; index: number }) {
  if (post.removed) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[0.8125rem] text-kit-muted">
        <span aria-hidden className="inline-block size-1.5 rounded-full bg-kit-fg/40" />
        {post.label ?? `Post ${index + 1}`} · no longer available
      </span>
    );
  }
  return (
    <a
      href={post.url}
      target="_blank"
      rel={POST_LINK_REL}
      tabIndex={preview ? -1 : undefined}
      className="inline-flex items-center gap-1 text-[0.8125rem] font-semibold underline decoration-kit-fg/30 underline-offset-[3px] hover:decoration-kit-fg"
    >
      {post.label ?? `View post ${index + 1}`}
      <ArrowUpRight className="size-3.5" />
      <span className="sr-only">(opens {displayUrl(post.url)} in a new tab)</span>
    </a>
  );
}

function CollabMeta({ c, className }: { c: KitCollaboration; className?: string }) {
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[0.6875rem] uppercase tracking-wide text-kit-muted", className)}>
      <span className="inline-flex items-center gap-1">
        <PlatformMark platform={c.platform} className="size-3" />
        {PLATFORMS[c.platform].name}
      </span>
      <span aria-hidden>·</span>
      <span>{c.formatLabel}</span>
      <span aria-hidden>·</span>
      <span className="text-kit-fg">{DISCLOSURES[c.disclosure].label}</span>
    </p>
  );
}

function Fee({ c }: { c: KitCollaboration }) {
  if (!c.fee) return null;
  return (
    <p className="text-[0.8125rem]">
      <span className="text-kit-muted">Fee </span>
      <span className="font-semibold">{formatMoney(fromMinorUnits(c.fee.amountMinor, c.fee.currency), c.fee.currency)}</span>
    </p>
  );
}

function firstMedia(c: KitCollaboration) {
  return c.posts.find((p) => p.media)?.media ?? null;
}

/** Default campaign list: one ruled row per collaboration. */
export function CampaignList({ model, collaborations, className }: { model: KitModel; collaborations: KitCollaboration[]; className?: string }) {
  const items = sortedCollaborations(collaborations);
  if (items.length === 0) return null;
  return (
    <ol className={cn("grid", className)}>
      {items.map((c) => {
        const totals = campaignTotals(c.posts);
        const media = firstMedia(c);
        return (
          <li
            key={c.id}
            className="grid gap-x-8 gap-y-4 border-b border-kit-fg/20 py-8 first:pt-2 @3xl:grid-cols-[8rem_minmax(0,1fr)_minmax(0,16rem)]"
            data-print-avoid
          >
            <div className="grid content-start gap-2">
              <p className="num font-mono text-[0.75rem]">{formatMonth(c.campaignDate) ?? "Undated"}</p>
              {media ? (
                <KitImg image={media} alt={`${c.brand.name} campaign`} preview={model.isPreview} sizes="128px" className="hidden aspect-square object-cover @3xl:block" />
              ) : null}
            </div>
            <div className="grid content-start gap-3">
              <h3 className="kit-display text-[clamp(1.5rem,3.8cqi,2.5rem)] leading-none">{c.brand.name}</h3>
              <CollabMeta c={c} />
              {c.title ? <p className="text-[1.0625rem] font-semibold leading-snug">{c.title}</p> : null}
              {c.description ? <p className="max-w-prose whitespace-pre-line text-[0.9375rem] leading-relaxed text-kit-fg/85">{c.description}</p> : null}
              <Fee c={c} />
            </div>
            <div className="grid content-start gap-3">
              {totals.views !== null || totals.engagementRate !== null ? (
                <div className="flex flex-wrap gap-x-6 gap-y-3">
                  {totals.views !== null ? (
                    <div className="grid gap-1">
                      <Figure value={totals.views} size="md" />
                      <span className="text-[0.75rem] text-kit-muted">views</span>
                    </div>
                  ) : null}
                  {totals.engagementRate !== null ? (
                    <div className="grid gap-1">
                      <Figure value={totals.engagementRate} unit="percent" size="md" />
                      <span className="text-[0.75rem] text-kit-muted">{totals.rateIsComputed ? "engagement (computed)" : "engagement rate"}</span>
                    </div>
                  ) : null}
                </div>
              ) : null}
              <ul className="grid gap-2">
                {c.posts.map((p, i) => (
                  <li key={`${p.url}-${i}`} className="grid gap-1">
                    <PostLink post={p} preview={model.isPreview} index={i} />
                    {c.posts.length > 1 ? <PostMetrics post={p} /> : null}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Newspaper briefs for "The Dispatch". */
export function CampaignBriefs({ model, collaborations }: { model: KitModel; collaborations: KitCollaboration[] }) {
  const items = sortedCollaborations(collaborations);
  if (items.length === 0) return null;
  return (
    <ol className="grid divide-y divide-kit-fg/25">
      {items.map((c) => {
        const totals = campaignTotals(c.posts);
        return (
          <li key={c.id} className="grid gap-2 py-5 first:pt-0" data-print-avoid>
            <p className="text-[0.9375rem] leading-relaxed">
              <span className="font-mono text-[0.75rem] font-semibold uppercase tracking-wide">
                {formatMonth(c.campaignDate) ?? "Undated"} — {c.brand.name}.
              </span>{" "}
              <span className="font-semibold">{c.title ?? `${DISCLOSURES[c.disclosure].label} ${c.formatLabel.toLowerCase()}`}</span>
              {c.description ? <span className="text-kit-fg/85"> {c.description}</span> : null}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-mono text-[0.6875rem] uppercase tracking-wide text-kit-muted">
                {c.formatLabel} · {DISCLOSURES[c.disclosure].short}
              </span>
              {totals.views !== null ? <span className="num font-mono text-[0.75rem] font-semibold">{formatCount(totals.views)} views</span> : null}
              {totals.engagementRate !== null ? (
                <span className="num font-mono text-[0.75rem] font-semibold">{formatPercent(totals.engagementRate)} eng.</span>
              ) : null}
              {c.posts.map((p, i) => (
                <PostLink key={`${p.url}-${i}`} post={p} preview={model.isPreview} index={i} />
              ))}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** A table of partnerships for "The Report". */
export function CampaignTable({ model, collaborations }: { model: KitModel; collaborations: KitCollaboration[] }) {
  const items = sortedCollaborations(collaborations);
  if (items.length === 0) return null;
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[36rem] border-collapse text-left text-[0.875rem]">
        <thead>
          <tr className="border-b border-kit-rule font-mono text-[0.6875rem] uppercase tracking-wide text-kit-muted">
            <th scope="col" className="py-2 pr-4 font-medium">Partner</th>
            <th scope="col" className="py-2 pr-4 font-medium">Format</th>
            <th scope="col" className="py-2 pr-4 font-medium">Date</th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">Views</th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">Engagement</th>
            <th scope="col" className="py-2 font-medium">
              <span className="sr-only">Posts</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((c) => {
            const t = campaignTotals(c.posts);
            return (
              <tr key={c.id} className="border-b border-kit-fg/15 align-top">
                <th scope="row" className="py-3 pr-4 font-semibold">
                  {c.brand.name}
                  {c.title ? <span className="block font-normal text-kit-muted">{c.title}</span> : null}
                </th>
                <td className="py-3 pr-4">
                  {c.formatLabel}
                  <span className="block text-[0.75rem] text-kit-muted">{DISCLOSURES[c.disclosure].label}</span>
                </td>
                <td className="num py-3 pr-4 font-mono text-[0.8125rem]">{formatMonth(c.campaignDate) ?? "—"}</td>
                <td className="num py-3 pr-4 text-right font-mono text-[0.8125rem]">{t.views !== null ? formatCount(t.views) : "—"}</td>
                <td className="num py-3 pr-4 text-right font-mono text-[0.8125rem]">
                  {t.engagementRate !== null ? formatPercent(t.engagementRate) : "—"}
                </td>
                <td className="py-3">
                  <span className="grid gap-1">
                    {c.posts.map((p, i) => (
                      <PostLink key={`${p.url}-${i}`} post={p} preview={model.isPreview} index={i} />
                    ))}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const ASPECT_CLASS = { square: "aspect-[4/5]", portrait: "aspect-[9/16]", landscape: "aspect-video" } as const;

/** Image-led tiles for "The Gallery", "The Reel" and "The Channel". */
export function CampaignTiles({
  model,
  collaborations,
  aspect = "square",
}: {
  model: KitModel;
  collaborations: KitCollaboration[];
  aspect?: "square" | "portrait" | "landscape";
}) {
  const items = sortedCollaborations(collaborations);
  if (items.length === 0) return null;
  return (
    <ol className={cn("grid gap-x-5 gap-y-10", aspect === "portrait" ? "grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4" : "@xl:grid-cols-2 @4xl:grid-cols-3")}>
      {items.map((c) => {
        const media = firstMedia(c);
        const t = campaignTotals(c.posts);
        const link = c.posts.find((p) => !p.removed);
        return (
          <li key={c.id} className="grid content-start gap-3" data-print-avoid>
            <div className={cn("relative overflow-hidden bg-kit-surface", ASPECT_CLASS[aspect])}>
              {media ? (
                <KitImg image={media} alt={`${c.brand.name} — ${c.title ?? c.formatLabel}`} preview={model.isPreview} sizes="(min-width: 1024px) 30vw, 50vw" className="absolute inset-0 size-full object-cover" />
              ) : (
                <div className={cn("absolute inset-0 grid content-between p-4", aspect === "landscape" && t.views !== null && "pb-12")}>
                  <PlatformMark platform={c.platform} className="size-5 opacity-70" />
                  <p
                    className={cn(
                      "kit-display leading-[0.95] break-words",
                      // A 16:9 tile is short: keep the name clear of the views badge.
                      aspect === "landscape" ? "line-clamp-2 text-[clamp(1.25rem,3.5cqi,2rem)]" : "text-[clamp(1.5rem,5cqi,2.75rem)]",
                    )}
                  >
                    {c.brand.name}
                  </p>
                </div>
              )}
              {t.views !== null ? (
                <span className="num absolute bottom-3 left-3 bg-kit-bg px-2 py-1 font-mono text-[0.75rem] font-semibold">
                  {formatCount(t.views)} views
                </span>
              ) : null}
            </div>
            {/* Museum-label caption */}
            <div className="grid gap-1 text-[0.8125rem] leading-snug">
              <p className="font-semibold">{c.brand.name}</p>
              <p className="italic text-kit-fg/85">{c.title ?? c.formatLabel}</p>
              <p className="text-kit-muted">
                {c.formatLabel}, {formatMonth(c.campaignDate) ?? "undated"} · {DISCLOSURES[c.disclosure].label}
                {t.engagementRate !== null ? ` · ${formatPercent(t.engagementRate)} engagement` : ""}
              </p>
              {link ? <PostLink post={link} preview={model.isPreview} index={0} /> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function filterCollaborations(model: KitModel, platform?: KitCollaboration["platform"]): KitCollaboration[] {
  return platform ? model.collaborations.filter((c) => c.platform === platform) : model.collaborations;
}
