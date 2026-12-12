// "The Index": the unified kit at /@username.

import { ArrowRight, PlatformMark } from "@/components/icons";
import { getMetric, PLATFORMS } from "@/features/platforms/registry";
import { formatDay, formatMetric } from "@/lib/format";
import { AudienceGrid, audienceHeadline, dimensionsWithData } from "../components/audience";
import { surfaceHref } from "../components/chrome";
import { BrandRoster, CampaignList, CampaignPerformance } from "../components/collaborations";
import { ContactBlock } from "../components/contact";
import { Avatar, Chip, Eyebrow, Figure, PreviewHint, SectionHead, TrustNote } from "../components/primitives";
import { RateCardView, RatesFootnote } from "../components/rates";
import { combinedFollowers, heroMetric, metricValue, visibleRateCards, type KitModel } from "../model";

/** "Followers on X", "Subscribers on YouTube", or a combined caption across platforms. */
function audienceCaption(model: KitModel, platformCount: number): string {
  const reporting = model.platforms.filter((p) => metricValue(p.analytics, "followers") !== null);
  const labels = [...new Set(reporting.map((p) => getMetric(p.key, "followers")?.label ?? "Followers"))];
  if (platformCount > 1) {
    const noun = labels.length > 1 ? "Followers and subscribers" : (labels[0] ?? "Followers");
    return `${noun} across ${platformCount} platforms (audiences may overlap)`;
  }
  const only = reporting[0];
  return only ? `${labels[0]} on ${PLATFORMS[only.key].name}` : "Followers";
}

export function OverviewLayout({ model }: { model: KitModel }) {
  const { profile } = model;
  const combined = combinedFollowers(model);
  const audienceSource = [...model.platforms]
    .map((p) => ({ p, dims: dimensionsWithData(p.key, p.analytics).length }))
    .sort((a, b) => b.dims - a.dims)[0];
  const rates = visibleRateCards(model);
  const updated = formatDay(model.updatedAt);
  let section = 0;
  const next = () => String(++section).padStart(2, "0");

  return (
    <article>
      {/* Cover */}
      <section className="mx-auto grid max-w-[90rem] gap-10 px-5 pb-14 pt-10 @3xl:px-10 @3xl:pt-16 @5xl:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] @5xl:gap-16">
        <div className="grid content-start gap-7">
          <Eyebrow>Media kit{updated ? ` · ${updated}` : ""}</Eyebrow>
          <h1 className="anim-rise kit-display text-[clamp(3.25rem,12.5cqi,10.5rem)] leading-[0.86] break-words">
            {profile.displayName || <span className="text-kit-muted">Your name</span>}
          </h1>
          {profile.headline ? <p className="max-w-[38ch] text-[clamp(1.25rem,2.6cqi,1.875rem)] font-medium leading-tight">{profile.headline}</p> : null}
          {profile.bio ? <p className="max-w-prose whitespace-pre-line text-[1.0625rem] leading-relaxed text-kit-fg/85">{profile.bio}</p> : null}
          {profile.location || profile.categories.length || profile.languages.length ? (
            <div className="flex flex-wrap items-center gap-2">
              {profile.location ? <Chip>{profile.location}</Chip> : null}
              {profile.categories.map((c) => (
                <Chip key={c}>{c}</Chip>
              ))}
              {profile.languages.length ? <Chip>{profile.languages.join(" · ")}</Chip> : null}
            </div>
          ) : null}
          <a
            href="#contact"
            tabIndex={model.isPreview ? -1 : undefined}
            className="inline-flex w-fit items-center gap-2 bg-kit-accent px-5 py-3 font-semibold text-kit-on-accent hover:brightness-95"
            data-print-hide
          >
            Work with me
            <ArrowRight className="size-4" />
          </a>
        </div>
        <div className="grid content-start gap-6 @5xl:pt-10">
          <Avatar
            image={profile.avatar}
            name={profile.displayName}
            preview={model.isPreview}
            priority
            className="aspect-[4/5] w-full max-w-[22rem] shadow-[10px_10px_0_var(--kit-accent)] @5xl:max-w-none"
          />
          {combined ? (
            <div className="grid gap-2 border-t border-kit-rule pt-4">
              <Figure value={combined.total} size="xl" />
              <p className="text-[0.8125rem] text-kit-muted">
{audienceCaption(model, combined.platforms)}
              </p>
            </div>
          ) : null}
        </div>
      </section>

      {/* Platform index */}
      <section aria-labelledby="platforms-title" className="mx-auto max-w-[90rem] px-5 pb-16 @3xl:px-10">
        <SectionHead id="platforms-title" index={next()} title="Platforms" aside={`${model.platforms.length} channel${model.platforms.length === 1 ? "" : "s"}`} />
        <ol className="grid">
          {model.platforms.map((p) => {
            const def = PLATFORMS[p.key];
            const hero = heroMetric(p);
            const heroDef = hero ? getMetric(p.key, hero.key) : undefined;
            const er = metricValue(p.analytics, "engagement_rate");
            return (
              <li key={p.key} className="group grid items-center gap-x-8 gap-y-3 border-b border-kit-fg/20 py-6 @3xl:grid-cols-[minmax(0,4fr)_minmax(0,3fr)_minmax(0,2fr)_auto]">
                <div className="grid gap-1">
                  <p className="flex items-center gap-2 text-[1.0625rem] font-semibold">
                    <PlatformMark platform={p.key} className="size-5" />
                    {def.name}
                  </p>
                  <p className="font-mono text-[0.8125rem] text-kit-muted">
                    {def.handlePrefix}
                    {p.handle}
                  </p>
                </div>
                <div className="grid gap-1">
                  {hero && heroDef ? (
                    <>
                      <Figure value={hero.value} unit={heroDef.unit} size="md" />
                      <span className="text-[0.75rem] text-kit-muted">{heroDef.label}</span>
                    </>
                  ) : (
                    <span className="text-[0.8125rem] text-kit-muted">No analytics shared</span>
                  )}
                </div>
                <div className="grid gap-1">
                  {er !== null ? (
                    <>
                      <span className="text-[1.375rem] font-bold tracking-tight">{formatMetric(er, "percent")}</span>
                      <span className="text-[0.75rem] text-kit-muted">engagement rate</span>
                    </>
                  ) : null}
                </div>
                <a
                  href={surfaceHref(model, p.key)}
                  data-kit-surface={p.key}
                  className="inline-flex items-center gap-2 justify-self-start text-[0.875rem] font-semibold underline decoration-kit-fg/30 underline-offset-4 group-hover:decoration-kit-fg @3xl:justify-self-end"
                >
                  {def.layout.title}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </a>
                {p.analytics ? (
                  <div className="@3xl:col-span-4">
                    <TrustNote analytics={p.analytics} platform={p.key} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
        <PreviewHint show={model.isPreview && model.platforms.length === 0}>Choose your platforms to fill this index.</PreviewHint>
      </section>

      {/* Audience */}
      {audienceSource && audienceSource.dims > 0 && audienceSource.p.analytics ? (
        <section aria-labelledby="audience-title" className="bg-kit-surface">
          <div className="mx-auto grid max-w-[90rem] gap-10 px-5 py-16 @3xl:px-10">
            <SectionHead
              id="audience-title"
              index={next()}
              title="Audience"
              aside={
                <span className="inline-flex items-center gap-1.5">
                  <PlatformMark platform={audienceSource.p.key} className="size-3.5" />
                  From {PLATFORMS[audienceSource.p.key].name}
                  {audienceSource.p.analytics.periodLabel ? ` · ${audienceSource.p.analytics.periodLabel}` : ""}
                </span>
              }
            />
            {audienceHeadline(audienceSource.p.analytics) ? (
              <p className="reveal max-w-[22ch] kit-display text-[clamp(1.75rem,5cqi,3.5rem)] leading-[1.02]">{audienceHeadline(audienceSource.p.analytics)}.</p>
            ) : null}
            <AudienceGrid platform={audienceSource.p.key} analytics={audienceSource.p.analytics} />
          </div>
        </section>
      ) : null}

      {/* Brands & campaigns */}
      {model.collaborations.length > 0 ? (
        <>
          <section aria-labelledby="brands-title" className="mx-auto grid max-w-[90rem] gap-8 px-5 py-16 @3xl:px-10">
            <SectionHead id="brands-title" index={next()} title="Brands" aside="Past collaborations" />
            <BrandRoster model={model} />
          </section>
          <section aria-labelledby="campaigns-title" className="mx-auto grid max-w-[90rem] gap-12 px-5 pb-16 @3xl:px-10">
            <SectionHead id="campaigns-title" index={next()} title="Campaigns" aside="Results as reported by the creator" />
            <CampaignPerformance collaborations={model.collaborations} />
            <CampaignList model={model} collaborations={model.collaborations} />
          </section>
        </>
      ) : (
        <div className="mx-auto max-w-[90rem] px-5 @3xl:px-10">
          <PreviewHint show={model.isPreview}>Add collaborations to show your brand history and campaign results here.</PreviewHint>
        </div>
      )}

      {/* Rates */}
      {rates.length > 0 ? (
        <section aria-labelledby="rates-title" className="mx-auto grid max-w-[90rem] gap-10 px-5 pb-20 @3xl:px-10">
          <SectionHead id="rates-title" index={next()} title="Rates" />
          <div className="grid gap-10 @3xl:grid-cols-2 @6xl:grid-cols-3">
            {rates.map(({ platform, card }) => (
              <RateCardView key={platform} platform={platform} card={card} />
            ))}
          </div>
          <RatesFootnote note={model.pricing.note} />
        </section>
      ) : null}

      <ContactBlock model={model} />
    </article>
  );
}
