// Platform pages. Each platform gets its own composition of the shared
// sections: X "The Dispatch", Instagram "The Gallery", LinkedIn "The Report",
// TikTok "The Reel", Facebook "The Page", YouTube "The Channel".

import { PlatformMark } from "@/components/icons";
import { getMetric, PLATFORMS } from "@/features/platforms/registry";
import { cn } from "@/lib/cn";
import { formatDay } from "@/lib/format";
import { AudienceGrid, audienceHeadline, dimensionsWithData } from "../components/audience";
import {
  BrandRoster,
  CampaignBriefs,
  CampaignList,
  CampaignPerformance,
  CampaignTable,
  CampaignTiles,
  filterCollaborations,
} from "../components/collaborations";
import { ContactBlock } from "../components/contact";
import { EvidenceStrip } from "../components/evidence";
import { Avatar, Chip, Eyebrow, Figure, MetricStat, periodFromDates, PreviewHint, SectionHead, TrustNote } from "../components/primitives";
import { RateCardView, RatesFootnote } from "../components/rates";
import { heroMetric, visibleRateCards, type KitModel, type KitPlatform } from "../model";

interface LayoutProps {
  model: KitModel;
  platform: KitPlatform;
}

function secondaryMetrics(platform: KitPlatform, exclude: string | undefined, max = 4): string[] {
  const def = PLATFORMS[platform.key];
  const keys = [...def.primaryMetrics, ...def.metrics.map((m) => m.key)];
  const present = new Set(platform.analytics?.metrics.map((m) => m.key));
  return [...new Set(keys)].filter((k) => k !== exclude && present.has(k)).slice(0, max);
}

function NoAnalytics({ model, platform }: LayoutProps) {
  return (
    <PreviewHint show={model.isPreview}>
      Add {PLATFORMS[platform.key].name} numbers in the Analytics step to fill this page.
    </PreviewHint>
  );
}

function intro(model: KitModel, platform: KitPlatform): string | null {
  return platform.intro ?? model.profile.bio;
}

function RatesSection({ model, platform, title, index }: LayoutProps & { title: string; index?: string }) {
  const rates = visibleRateCards(model, platform.key);
  if (rates.length === 0) return null;
  const card = rates[0]!.card;
  return (
    <section aria-labelledby="rates-title" className="mx-auto grid max-w-[90rem] gap-8 px-5 py-16 @3xl:px-10">
      <SectionHead
        id="rates-title"
        index={index}
        title={title}
        aside={card.visibility === "ON_REQUEST" ? "Rates on request" : `Quoted in ${card.currency}`}
      />
      <div className="max-w-3xl">
        <RateCardView platform={platform.key} card={card} showPlatform={false} />
      </div>
      <RatesFootnote note={model.pricing.note} currency={card.currency} />
    </section>
  );
}

function EvidenceSection({ model, platform, index, title = "Source material" }: LayoutProps & { index?: string; title?: string }) {
  if (!platform.analytics?.publicEvidence.length) return null;
  return (
    <section aria-labelledby="evidence-title" className="grid gap-6 py-12">
      <SectionHead id="evidence-title" index={index} title={title} />
      <EvidenceStrip platform={platform.key} analytics={platform.analytics} preview={model.isPreview} />
    </section>
  );
}

// ─── X: The Dispatch ─────────────────────────────────────────────────────────

export function DispatchLayout({ model, platform }: LayoutProps) {
  const def = PLATFORMS.x;
  const hero = heroMetric(platform);
  const heroDef = hero ? getMetric("x", hero.key) : undefined;
  const others = secondaryMetrics(platform, hero?.key, 4);
  const collabs = filterCollaborations(model, "x");
  const confirmed = formatDay(platform.analytics?.confirmedAt);
  const text = intro(model, platform);
  return (
    <article className="mx-auto max-w-[90rem] px-5 pb-4 pt-8 @3xl:px-10">
      <header className="grid gap-3 border-y-4 border-double border-kit-rule py-4 text-center">
        <p className="kit-display text-[clamp(3rem,13cqi,10rem)] uppercase leading-[0.82]">The Dispatch</p>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-kit-rule py-2 font-mono text-[0.6875rem] uppercase tracking-wide">
        <span className="inline-flex items-center gap-1.5">
          <PlatformMark platform="x" className="size-3" />@{platform.handle}
        </span>
        <span>{model.profile.displayName}</span>
        <span>{platform.analytics?.periodLabel ?? (confirmed ? `Confirmed ${confirmed}` : def.layout.tagline)}</span>
      </div>

      {platform.analytics ? (
        <section className="grid gap-8 border-b border-kit-rule py-10 @4xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] @4xl:gap-12">
          {hero && heroDef ? (
            <div className="grid content-start gap-3">
              <Figure value={hero.value} unit={heroDef.unit} size="hero" />
              <p className="text-[1rem] font-semibold">{heroDef.label}</p>
            </div>
          ) : null}
          <div className="grid content-start gap-5 @4xl:border-l @4xl:border-kit-rule @4xl:pl-10">
            <h1 className="kit-display text-[clamp(2rem,5.4cqi,3.75rem)] leading-[0.98]">
              {model.profile.headline ?? `${model.profile.displayName || "This creator"} on X.`}
            </h1>
            <TrustNote analytics={platform.analytics} platform="x" />
          </div>
        </section>
      ) : (
        <div className="grid gap-4 py-10">
          <h1 className="kit-display text-[clamp(2rem,5.4cqi,3.75rem)] leading-[0.98]">{model.profile.displayName}</h1>
          <NoAnalytics model={model} platform={platform} />
        </div>
      )}

      {others.length > 0 ? (
        <dl className="grid grid-cols-2 border-b border-kit-rule @3xl:grid-cols-4">
          {others.map((key) => (
            <div key={key} className="py-6 pr-4 @3xl:[&:not(:first-child)]:border-l @3xl:[&:not(:first-child)]:border-kit-rule @3xl:[&:not(:first-child)]:pl-6">
              <dt className="sr-only">{getMetric("x", key)?.label}</dt>
              <dd>
                <MetricStat platform="x" metricKey={key} analytics={platform.analytics} size="md" />
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className="grid gap-10 py-10 @4xl:grid-cols-3 @4xl:divide-x @4xl:divide-kit-rule">
        <section className="grid content-start gap-4 @4xl:pr-8" aria-labelledby="author-title">
          <h2 id="author-title" className="eyebrow border-b border-kit-rule pb-2">
            From the author
          </h2>
          <Avatar
            image={model.profile.avatar}
            name={model.profile.displayName}
            preview={model.isPreview}
            className="aspect-square w-28 grayscale-[35%]"
            sizes="112px"
          />
          {text ? (
            <p className="whitespace-pre-line text-[0.9375rem] leading-relaxed first-letter:float-left first-letter:mr-2 first-letter:font-kit-display first-letter:text-[3.25rem] first-letter:font-bold first-letter:leading-[0.85]">
              {text}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {model.profile.categories.map((c) => (
              <Chip key={c}>{c}</Chip>
            ))}
          </div>
        </section>
        <section className="grid content-start gap-6 @4xl:px-8" aria-labelledby="readership-title">
          <h2 id="readership-title" className="eyebrow border-b border-kit-rule pb-2">
            Readership
          </h2>
          {audienceHeadline(platform.analytics) ? (
            <p className="kit-display text-[1.625rem] leading-tight">{audienceHeadline(platform.analytics)}.</p>
          ) : null}
          <AudienceGrid platform="x" analytics={platform.analytics} stacked limit={5} />
          {dimensionsWithData("x", platform.analytics).length === 0 ? <NoAnalytics model={model} platform={platform} /> : null}
        </section>
        <section className="grid content-start gap-4 @4xl:pl-8" aria-labelledby="dispatches-title">
          <h2 id="dispatches-title" className="eyebrow border-b border-kit-rule pb-2">
            Sponsored dispatches
          </h2>
          {collabs.length ? (
            <CampaignBriefs model={model} collaborations={collabs} />
          ) : (
            <p className="text-[0.875rem] text-kit-muted">No X campaigns listed yet.</p>
          )}
        </section>
      </div>

      <EvidenceSection model={model} platform={platform} />
      <div className="-mx-5 @3xl:-mx-10">
        <RatesSection model={model} platform={platform} title="Classifieds" />
        <ContactBlock model={model} heading="Pitch a story." />
      </div>
    </article>
  );
}

// ─── Instagram: The Gallery ──────────────────────────────────────────────────

export function GalleryLayout({ model, platform }: LayoutProps) {
  const hero = heroMetric(platform);
  const stats = [hero?.key, ...secondaryMetrics(platform, hero?.key, 5)].filter((k): k is string => Boolean(k));
  const collabs = filterCollaborations(model, "instagram");
  const text = intro(model, platform);
  return (
    <article>
      <section className="mx-auto grid max-w-[90rem] gap-12 px-5 pb-16 pt-12 @3xl:px-10 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] @4xl:items-end">
        <div className="grid gap-6">
          <Eyebrow>The Gallery · Instagram @{platform.handle}</Eyebrow>
          <h1 className="kit-display text-[clamp(3rem,11cqi,8.5rem)] leading-[0.88]">{model.profile.displayName || "Your name"}</h1>
          {model.profile.headline ? <p className="max-w-[34ch] text-[1.25rem] italic leading-snug">{model.profile.headline}</p> : null}
          {text ? <p className="max-w-prose whitespace-pre-line leading-relaxed text-kit-fg/85">{text}</p> : null}
        </div>
        <div className="border-[14px] border-kit-surface bg-kit-surface">
          <Avatar
            image={model.profile.avatar}
            name={model.profile.displayName}
            preview={model.isPreview}
            priority
            className="aspect-[4/3] w-full"
            sizes="(min-width: 1024px) 55vw, 100vw"
          />
        </div>
      </section>

      <section aria-label="Key figures" className="mx-auto max-w-[90rem] px-5 pb-16 @3xl:px-10">
        {platform.analytics ? (
          <div className="grid gap-8">
            <dl className="grid grid-cols-2 gap-x-8 gap-y-10 @3xl:grid-cols-3">
              {stats.map((key) => {
                const def = getMetric("instagram", key);
                const value = platform.analytics?.metrics.find((m) => m.key === key)?.value;
                if (!def || value === undefined) return null;
                return (
                  <div key={key} className="grid content-start gap-3 border-t border-kit-rule pt-4">
                    <dt className="order-2 grid gap-0.5 text-[0.8125rem]">
                      <span className="font-semibold">{def.label}</span>
                      <span className="text-kit-muted">{platform.analytics?.periodLabel ?? "Instagram Insights"}</span>
                    </dt>
                    <dd className="order-1">
                      <Figure value={value} unit={def.unit} size="lg" />
                    </dd>
                  </div>
                );
              })}
            </dl>
            <TrustNote analytics={platform.analytics} platform="instagram" />
          </div>
        ) : (
          <NoAnalytics model={model} platform={platform} />
        )}
      </section>

      {collabs.length ? (
        <section aria-labelledby="collection-title" className="mx-auto grid max-w-[90rem] gap-10 px-5 pb-16 @3xl:px-10">
          <SectionHead id="collection-title" title="The collection" aside={`${collabs.length} campaign${collabs.length === 1 ? "" : "s"}`} />
          <CampaignTiles model={model} collaborations={collabs} />
          <BrandRoster model={model} collaborations={collabs} className="pt-6" />
        </section>
      ) : null}

      {dimensionsWithData("instagram", platform.analytics).length ? (
        <section aria-labelledby="visitors-title" className="bg-kit-surface">
          <div className="mx-auto grid max-w-[90rem] gap-10 px-5 py-16 @3xl:px-10">
            <SectionHead id="visitors-title" title="Visitors" aside="Who follows along" />
            <AudienceGrid platform="instagram" analytics={platform.analytics} />
          </div>
        </section>
      ) : null}

      <div className="mx-auto max-w-[90rem] px-5 @3xl:px-10">
        <EvidenceSection model={model} platform={platform} title="Archive" />
      </div>
      <RatesSection model={model} platform={platform} title="Commissions" />
      <ContactBlock model={model} />
    </article>
  );
}

// ─── LinkedIn: The Report ────────────────────────────────────────────────────

export function ReportLayout({ model, platform }: LayoutProps) {
  const metrics = platform.analytics?.metrics ?? [];
  const collabs = filterCollaborations(model, "linkedin");
  const year = (platform.analytics?.periodEnd ?? model.updatedAt ?? "").slice(0, 4) || null;
  const hasRates = visibleRateCards(model, "linkedin").length > 0;
  const contents = ["Summary", "Audience", "Partnerships", ...(hasRates ? ["Rates"] : []), "Contact"];
  const text = intro(model, platform);
  return (
    <article>
      <div className="mx-auto max-w-[90rem] px-5 @3xl:px-10">
        <section className="grid gap-10 border-b border-kit-rule pb-14 pt-12 @4xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="grid content-start gap-6">
            <Eyebrow>LinkedIn · Audience report{year ? ` ${year}` : ""}</Eyebrow>
            <h1 className="kit-display text-[clamp(2.75rem,9cqi,7rem)] leading-[0.9]">{model.profile.displayName || "Your name"}</h1>
            {model.profile.headline ? <p className="max-w-[40ch] text-[1.25rem] leading-snug">{model.profile.headline}</p> : null}
            <p className="font-mono text-[0.8125rem] text-kit-muted">linkedin.com/in/{platform.handle}</p>
          </div>
          <aside className="grid content-start gap-4 border border-kit-rule p-6">
            <p className="eyebrow">Contents</p>
            <ol className="grid gap-2 text-[0.9375rem]">
              {contents.map((t, i) => (
                <li key={t} className="flex items-baseline gap-3 border-b border-kit-fg/15 pb-2 last:border-0">
                  <span className="num font-mono text-[0.75rem] text-kit-accent-ink">{i + 1}.0</span>
                  {t}
                </li>
              ))}
            </ol>
          </aside>
        </section>

        <section aria-labelledby="summary-title" className="grid gap-8 py-14">
          <SectionHead id="summary-title" index="1.0" title="Summary" />
          {text ? <p className="max-w-[65ch] whitespace-pre-line text-[1.0625rem] leading-relaxed">{text}</p> : null}
          {metrics.length ? (
            <>
              <dl className="grid grid-cols-2 gap-px bg-kit-fg/20 @3xl:grid-cols-4">
                {metrics.map((m) => {
                  const def = getMetric("linkedin", m.key);
                  if (!def) return null;
                  return (
                    <div key={m.key} className="grid content-start gap-3 bg-kit-bg p-5">
                      <dt className="order-2 text-[0.8125rem] text-kit-muted">{def.label}</dt>
                      <dd className="order-1">
                        <Figure value={m.value} unit={def.unit} size="md" />
                      </dd>
                    </div>
                  );
                })}
              </dl>
              {platform.analytics ? <TrustNote analytics={platform.analytics} platform="linkedin" /> : null}
            </>
          ) : (
            <NoAnalytics model={model} platform={platform} />
          )}
        </section>

        {dimensionsWithData("linkedin", platform.analytics).length ? (
          <section aria-labelledby="audience-title" className="grid gap-10 border-t border-kit-rule py-14">
            <SectionHead id="audience-title" index="2.0" title="Audience" aside="Who reads, by role and company" />
            <AudienceGrid platform="linkedin" analytics={platform.analytics} limit={8} />
          </section>
        ) : null}

        <section aria-labelledby="partners-title" className="grid gap-10 border-t border-kit-rule py-14">
          <SectionHead id="partners-title" index="3.0" title="Partnerships" />
          {collabs.length ? (
            <>
              <CampaignPerformance collaborations={collabs} />
              <CampaignTable model={model} collaborations={collabs} />
              <BrandRoster model={model} collaborations={collabs} />
            </>
          ) : (
            <p className="text-[0.9375rem] text-kit-muted">No LinkedIn partnerships listed yet.</p>
          )}
        </section>

        <EvidenceSection model={model} platform={platform} title="Appendix: source screenshots" />
      </div>
      <RatesSection model={model} platform={platform} title="Rates" index="4.0" />
      <ContactBlock model={model} />
    </article>
  );
}

// ─── TikTok: The Reel ────────────────────────────────────────────────────────

export function ReelLayout({ model, platform }: LayoutProps) {
  const hero = heroMetric(platform);
  const heroDef = hero ? getMetric("tiktok", hero.key) : undefined;
  const frames = secondaryMetrics(platform, hero?.key, 5);
  const collabs = filterCollaborations(model, "tiktok");
  const text = intro(model, platform);
  return (
    <article>
      <section className="bg-kit-fg text-kit-bg">
        <div className="mx-auto grid max-w-[90rem] gap-10 px-5 py-14 @3xl:px-10 @4xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] @4xl:items-end">
          <div className="grid gap-6">
            <p className="eyebrow inline-flex items-center gap-2">
              <PlatformMark platform="tiktok" className="size-3.5" /> The Reel · @{platform.handle}
            </p>
            {hero && heroDef ? (
              <div className="grid gap-3">
                <Figure value={hero.value} unit={heroDef.unit} size="hero" />
                <p className="text-[1.125rem] font-semibold">{heroDef.label}</p>
              </div>
            ) : null}
          </div>
          <div className="grid gap-4 @4xl:border-l-4 @4xl:border-kit-accent @4xl:pl-8">
            <h1 className="kit-display text-[clamp(2.5rem,8cqi,5.5rem)] leading-[0.88]">{model.profile.displayName || "Your name"}</h1>
            {model.profile.headline ? <p className="text-[1.125rem] leading-snug opacity-85">{model.profile.headline}</p> : null}
          </div>
        </div>
      </section>

      {platform.analytics ? (
        <section aria-label="Key figures" className="mx-auto max-w-[90rem] px-5 @3xl:px-10">
          <ol className="grid">
            {frames.map((key, i) => {
              const def = getMetric("tiktok", key);
              const value = platform.analytics?.metrics.find((m) => m.key === key)?.value;
              if (!def || value === undefined) return null;
              return (
                <li
                  key={key}
                  className={cn(
                    "reveal flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 border-b border-kit-fg/20 py-6",
                    i % 2 === 1 && "@3xl:flex-row-reverse",
                  )}
                >
                  <Figure value={value} unit={def.unit} size="xl" />
                  <span className="text-[1.125rem] font-semibold">{def.label}</span>
                </li>
              );
            })}
          </ol>
          <div className="py-6">
            <TrustNote analytics={platform.analytics} platform="tiktok" />
          </div>
        </section>
      ) : (
        <div className="mx-auto max-w-[90rem] px-5 py-10 @3xl:px-10">
          <NoAnalytics model={model} platform={platform} />
        </div>
      )}

      {text ? (
        <section className="mx-auto max-w-[90rem] px-5 py-10 @3xl:px-10">
          <p className="max-w-[30ch] whitespace-pre-line kit-display text-[clamp(1.75rem,5cqi,3.25rem)] leading-[1.02]">{text}</p>
        </section>
      ) : null}

      {collabs.length ? (
        <section aria-labelledby="frames-title" className="mx-auto grid max-w-[90rem] gap-10 px-5 py-14 @3xl:px-10">
          <SectionHead id="frames-title" title="Campaign frames" aside={`${collabs.length} campaign${collabs.length === 1 ? "" : "s"}`} />
          <CampaignTiles model={model} collaborations={collabs} aspect="portrait" />
        </section>
      ) : null}

      {dimensionsWithData("tiktok", platform.analytics).length ? (
        <section aria-labelledby="viewers-title" className="bg-kit-surface">
          <div className="mx-auto grid max-w-[90rem] gap-10 px-5 py-16 @3xl:px-10">
            <SectionHead id="viewers-title" title="Who's watching" />
            <AudienceGrid platform="tiktok" analytics={platform.analytics} />
          </div>
        </section>
      ) : null}

      <div className="mx-auto max-w-[90rem] px-5 @3xl:px-10">
        <EvidenceSection model={model} platform={platform} />
      </div>
      <RatesSection model={model} platform={platform} title="Rates" />
      <ContactBlock model={model} heading="Make something together." />
    </article>
  );
}

// ─── Facebook: The Page ──────────────────────────────────────────────────────

export function PageLayout({ model, platform }: LayoutProps) {
  const hero = heroMetric(platform);
  const stats = [hero?.key, ...secondaryMetrics(platform, hero?.key, 3)].filter((k): k is string => Boolean(k));
  const collabs = filterCollaborations(model, "facebook");
  const text = intro(model, platform);
  return (
    <article>
      <section className="mx-auto grid max-w-[90rem] gap-10 px-5 pb-14 pt-12 @3xl:px-10 @4xl:grid-cols-[auto_minmax(0,1fr)] @4xl:items-center">
        <Avatar
          image={model.profile.avatar}
          name={model.profile.displayName}
          preview={model.isPreview}
          priority
          className="aspect-square w-36 rounded-full @4xl:w-48"
          sizes="192px"
        />
        <div className="grid gap-4">
          <Eyebrow>The Page · facebook.com/{platform.handle}</Eyebrow>
          <h1 className="kit-display text-[clamp(2.75rem,9cqi,7rem)] leading-[0.9]">{model.profile.displayName || "Your name"}</h1>
          {model.profile.headline ? <p className="max-w-[44ch] text-[1.1875rem] leading-snug">{model.profile.headline}</p> : null}
        </div>
      </section>

      <section aria-label="Key figures" className="border-y border-kit-rule bg-kit-surface">
        <div className="mx-auto max-w-[90rem] px-5 py-10 @3xl:px-10">
          {platform.analytics ? (
            <div className="grid gap-8">
              <dl className="grid grid-cols-2 gap-8 @3xl:grid-cols-4">
                {stats.map((key, i) => {
                  const def = getMetric("facebook", key);
                  const value = platform.analytics?.metrics.find((m) => m.key === key)?.value;
                  if (!def || value === undefined) return null;
                  return (
                    <div key={key} className="grid content-start gap-2">
                      <dt className="order-2 text-[0.8125rem] text-kit-muted">{def.label}</dt>
                      <dd className="order-1">
                        <Figure value={value} unit={def.unit} size={i === 0 ? "xl" : "lg"} />
                      </dd>
                    </div>
                  );
                })}
              </dl>
              <TrustNote analytics={platform.analytics} platform="facebook" />
            </div>
          ) : (
            <NoAnalytics model={model} platform={platform} />
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-[90rem] gap-14 px-5 py-16 @3xl:px-10 @5xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <section aria-labelledby="notices-title" className="grid content-start gap-8">
          <SectionHead id="notices-title" title="Notices" aside="Campaigns on Facebook" />
          {text ? <p className="max-w-prose whitespace-pre-line leading-relaxed">{text}</p> : null}
          {collabs.length ? (
            <>
              <CampaignPerformance collaborations={collabs} className="@4xl:grid-cols-1" />
              <CampaignList model={model} collaborations={collabs} />
            </>
          ) : (
            <p className="text-[0.9375rem] text-kit-muted">No Facebook campaigns listed yet.</p>
          )}
        </section>
        <section aria-labelledby="community-title" className="grid content-start gap-8">
          <SectionHead id="community-title" title="Community" />
          {audienceHeadline(platform.analytics) ? (
            <p className="kit-display text-[1.75rem] leading-tight">{audienceHeadline(platform.analytics)}.</p>
          ) : null}
          <AudienceGrid platform="facebook" analytics={platform.analytics} stacked />
        </section>
      </div>

      <div className="mx-auto max-w-[90rem] px-5 @3xl:px-10">
        <EvidenceSection model={model} platform={platform} />
      </div>
      <RatesSection model={model} platform={platform} title="Rates" />
      <ContactBlock model={model} />
    </article>
  );
}

// ─── YouTube: The Channel ────────────────────────────────────────────────────

export function ChannelLayout({ model, platform }: LayoutProps) {
  const def = PLATFORMS.youtube;
  const hero = heroMetric(platform);
  const heroDef = hero ? getMetric("youtube", hero.key) : undefined;
  const listings = secondaryMetrics(platform, hero?.key, 5);
  const collabs = filterCollaborations(model, "youtube");
  const text = intro(model, platform);
  const analytics = platform.analytics;
  const period = analytics ? (analytics.periodLabel ?? periodFromDates(analytics.periodStart, analytics.periodEnd)) : null;
  return (
    <article>
      {/* Masthead: the channel art on a 16:9 screen, the programme details beside it. */}
      <section className="mx-auto grid max-w-[90rem] gap-10 px-5 pb-14 pt-12 @3xl:px-10 @4xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] @4xl:items-end">
        <figure className="grid">
          <div className="border-[10px] border-kit-fg bg-kit-fg">
            <Avatar
              image={model.profile.avatar}
              name={model.profile.displayName}
              preview={model.isPreview}
              priority
              className="aspect-video w-full"
              sizes="(min-width: 1024px) 55vw, 100vw"
            />
          </div>
          {/* Scrub bar: a decorative rule, not a statistic. */}
          <div aria-hidden className="flex h-1.5 bg-kit-fg/15">
            <span className="w-3/5 bg-kit-accent" />
          </div>
          <figcaption className="flex flex-wrap items-center justify-between gap-2 pt-3 font-mono text-[0.6875rem] uppercase tracking-wide text-kit-muted">
            <span className="inline-flex items-center gap-1.5 normal-case">
              <PlatformMark platform="youtube" className="size-3.5" />
              youtube.com/@{platform.handle}
            </span>
            <span>{period ?? def.layout.tagline}</span>
          </figcaption>
        </figure>
        <div className="grid content-end gap-5">
          <Eyebrow>The Channel · Now showing</Eyebrow>
          <h1 className="kit-display text-[clamp(2.75rem,8cqi,6rem)] leading-[0.9]">{model.profile.displayName || "Your name"}</h1>
          {model.profile.headline ? <p className="max-w-[40ch] text-[1.1875rem] leading-snug">{model.profile.headline}</p> : null}
          {hero && heroDef ? (
            <div className="grid gap-2 border-t border-kit-rule pt-4">
              <Figure value={hero.value} unit={heroDef.unit} size="xl" />
              <p className="text-[1rem] font-semibold">{heroDef.label}</p>
            </div>
          ) : null}
        </div>
      </section>

      {/* Programme notes: the remaining figures as a listings column with dotted leaders. */}
      <section aria-labelledby="programme-title" className="border-y border-kit-rule bg-kit-surface">
        <div className="mx-auto grid max-w-[90rem] gap-10 px-5 py-12 @3xl:px-10 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="grid content-start gap-4">
            <h2 id="programme-title" className="kit-display text-[clamp(1.75rem,4cqi,2.75rem)] leading-tight">
              Programme notes
            </h2>
            {text ? <p className="max-w-prose whitespace-pre-line leading-relaxed">{text}</p> : null}
          </div>
          {analytics ? (
            <div className="grid content-start gap-6">
              {listings.length ? (
                <dl className="grid">
                  {listings.map((key) => {
                    const metric = getMetric("youtube", key);
                    const value = analytics.metrics.find((m) => m.key === key)?.value;
                    if (!metric || value === undefined) return null;
                    return (
                      <div key={key} className="flex items-baseline gap-3 border-b border-kit-fg/20 py-4">
                        <dt className="flex min-w-0 flex-1 items-baseline gap-3 text-[1rem] font-semibold after:min-w-6 after:flex-1 after:border-b after:border-dotted after:border-kit-fg/40 after:content-['']">
                          {metric.label}
                        </dt>
                        <dd>
                          <Figure value={value} unit={metric.unit} size="lg" />
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              ) : null}
              <TrustNote analytics={analytics} platform="youtube" />
            </div>
          ) : (
            <NoAnalytics model={model} platform={platform} />
          )}
        </div>
      </section>

      {collabs.length ? (
        <section aria-labelledby="segments-title" className="mx-auto grid max-w-[90rem] gap-10 px-5 py-14 @3xl:px-10">
          <SectionHead id="segments-title" title="Sponsored segments" aside={`${collabs.length} campaign${collabs.length === 1 ? "" : "s"}`} />
          <CampaignPerformance collaborations={collabs} />
          <CampaignTiles model={model} collaborations={collabs} aspect="landscape" />
          <BrandRoster model={model} collaborations={collabs} className="pt-6" />
        </section>
      ) : null}

      {dimensionsWithData("youtube", analytics).length ? (
        <section aria-labelledby="tuning-title" className="mx-auto grid max-w-[90rem] gap-10 px-5 py-14 @3xl:px-10">
          <SectionHead id="tuning-title" title="Who's tuning in" aside={audienceHeadline(analytics) ?? undefined} />
          <AudienceGrid platform="youtube" analytics={analytics} />
        </section>
      ) : null}

      <div className="mx-auto max-w-[90rem] px-5 @3xl:px-10">
        <EvidenceSection model={model} platform={platform} title="Studio captures" />
      </div>
      <RatesSection model={model} platform={platform} title="Airtime" />
      <ContactBlock model={model} heading="Book a segment." />
    </article>
  );
}
