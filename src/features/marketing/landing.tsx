import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, LockIcon, PlatformMark, ScanIcon, ShieldIcon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { getMetric, PLATFORMS } from "@/features/platforms/registry";
import { PLATFORM_KEYS, PLATFORM_SLUGS } from "@/features/platforms/types";
import { KitView } from "@/features/portfolio/kit-view";
import { TRUST } from "@/features/portfolio/model";
import { cn } from "@/lib/cn";
import { currencyName, formatMoney } from "@/lib/currency";
import { SITE } from "@/lib/site";
import { EXAMPLE_KIT, EXAMPLE_RATES } from "./example-kit";

function SectionMarker({ index, label, className, dark }: { index: string; label: string; className?: string; dark?: boolean }) {
  return (
    <p className={cn("flex items-center gap-3 font-mono text-[0.75rem] uppercase tracking-[0.08em]", className)}>
      <span className={dark ? "text-signal" : "text-signal-deep"}>§{index}</span>
      <span aria-hidden className="h-px w-10 bg-current opacity-40" />
      <span>{label}</span>
    </p>
  );
}

// ─── Hero ────────────────────────────────────────────────────────────────────

function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-ink">
      <div className="mx-auto grid max-w-[88rem] gap-12 px-5 pb-16 pt-12 md:px-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-10 lg:pb-24 lg:pt-20">
        <div className="grid content-start gap-8">
          <SectionMarker index="00" label="Media kits for creators · free" />
          <h1 className="anim-rise display-serif text-mega font-medium">
            Your audience is your{" "}
            <span className="display-wonk relative inline-block whitespace-nowrap">
              portfolio
              <span aria-hidden className="absolute -bottom-1 left-0 h-[0.08em] w-full bg-signal" />
            </span>
            .
          </h1>
          <p className="max-w-[46ch] text-[1.1875rem] leading-relaxed text-ink-soft md:text-[1.3125rem]">{SITE.description.replace(" Free to create. Easy to share.", "")}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/create" className={cn(buttonVariants({ variant: "signal", size: "lg" }), "group")}>
              Create your free media kit
              <ArrowRight className="transition-transform group-hover:translate-x-1" />
            </Link>
            <Link href="/explore" className={buttonVariants({ variant: "outline", size: "lg" })}>
              Explore creator profiles
            </Link>
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
            {["Free to create", "No password, just your email", "Easy to share: collab.quenori.com/@you"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <Check className="size-4 text-signal-deep" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <figure className="relative mx-auto w-full max-w-[34rem] lg:mt-4">
          <div aria-hidden className="absolute -right-3 -top-3 h-full w-full border border-ink bg-signal md:-right-5 md:-top-5" />
          <div className="relative h-[34rem] overflow-hidden border border-ink bg-paper shadow-[0_30px_60px_-30px_rgb(18_18_18/0.5)] md:h-[40rem]">
            <div inert aria-hidden className="pointer-events-none select-none">
              <KitView model={EXAMPLE_KIT} surface="index" embedded />
            </div>
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-paper to-transparent" />
          </div>
          <figcaption className="relative mt-4 font-mono text-[0.6875rem] uppercase tracking-wide text-muted">
            Example kit · fictional creator, illustrative numbers
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

// ─── Platform ticker ─────────────────────────────────────────────────────────

function PlatformTicker() {
  const items = PLATFORM_KEYS.map((k) => PLATFORMS[k]);
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-12 pr-12">
      {items.map((p) => (
        <li key={p.key} className="flex items-center gap-3 whitespace-nowrap">
          <PlatformMark platform={p.key} className="size-5" />
          <span className="text-lg font-semibold">{p.name}</span>
          <span className="display-wonk text-2xl">{p.layout.title}</span>
          <span aria-hidden className="text-signal">✶</span>
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label="Supported platforms" className="overflow-hidden border-b border-ink bg-ink py-5 text-paper">
      <div className="ticker flex w-max">
        {row(false)}
        {row(true)}
      </div>
    </section>
  );
}

// ─── Analytics from screenshots ──────────────────────────────────────────────

const READ_FIELDS = [
  { label: "Accounts reached", value: "412,000", source: "Read from screenshot", confidence: "High" },
  { label: "Accounts engaged", value: "31,800", source: "Read from screenshot", confidence: "High" },
  { label: "Followers", value: "86,400", source: "Read from screenshot", confidence: "High" },
  { label: "Reporting period", value: "Last 30 days", source: "Read from screenshot", confidence: "Check" },
  { label: "Engagement rate", value: "4.6%", source: "Typed by you", confidence: "—" },
];

function AnalyticsPreview() {
  return (
    <section id="analytics" aria-labelledby="analytics-title" className="border-b border-ink">
      <div className="mx-auto grid max-w-[88rem] gap-14 px-5 py-20 md:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-28">
        <div className="grid content-start gap-6">
          <SectionMarker index="01" label="Analytics" />
          <h2 id="analytics-title" className="display-serif text-display font-medium">
            Drop in a screenshot. <span className="display-wonk">Confirm</span> the numbers.
          </h2>
          <p className="max-w-[48ch] text-lg leading-relaxed text-ink-soft">
            Upload the analytics screens you already have. Quenori reads them right in your browser, maps each value to the
            right field for that platform, and shows you what it found. Nothing is published until you&apos;ve checked and
            confirmed every number.
          </p>
          <ul className="grid gap-3 text-[0.9375rem]">
            <li className="flex gap-3">
              <ScanIcon className="mt-0.5 size-5 shrink-0 text-signal-deep" />
              Text recognition runs on your device. Screenshots are only uploaded if you keep them as evidence.
            </li>
            <li className="flex gap-3">
              <LockIcon className="mt-0.5 size-5 shrink-0 text-signal-deep" />
              Evidence stays private by default. You choose, screenshot by screenshot, what brands can see.
            </li>
            <li className="flex gap-3">
              <Check className="mt-0.5 size-5 shrink-0 text-signal-deep" />
              Every field is optional and editable. Empty fields are left out, never filled with made-up numbers.
            </li>
          </ul>
        </div>

        <figure className="grid gap-4">
          <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-start">
            {/* A generic analytics screen, drawn for illustration */}
            <div aria-hidden className="relative overflow-hidden border border-ink bg-paper-bright p-5 font-sans">
              <div className="scanline pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-signal/25 to-transparent" />
              <p className="text-[0.6875rem] font-semibold uppercase tracking-wide text-muted">Insights</p>
              <p className="mt-1 text-sm font-semibold">Last 30 days</p>
              <div className="mt-5 grid gap-4">
                {[
                  ["412K", "Accounts reached"],
                  ["31.8K", "Accounts engaged"],
                  ["86,400", "Followers"],
                ].map(([v, l]) => (
                  <div key={l} className="border-b border-ink/10 pb-3">
                    <p className="text-2xl font-bold tracking-tight">{v}</p>
                    <p className="text-xs text-muted">{l}</p>
                  </div>
                ))}
                <div className="grid gap-1.5">
                  <p className="text-xs font-semibold">Top countries</p>
                  {[
                    ["United Arab Emirates", 24],
                    ["India", 18],
                    ["United Kingdom", 12],
                  ].map(([c, s]) => (
                    <div key={c} className="grid grid-cols-[1fr_auto] gap-2 text-xs">
                      <span>{c}</span>
                      <span>{s}%</span>
                      <span className="col-span-2 h-1 bg-ink/10">
                        <span className="block h-full bg-ink/60" style={{ width: `${s}%` }} />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid gap-3">
              <p className="font-mono text-[0.6875rem] uppercase tracking-wide text-muted">What Quenori found</p>
              <dl className="grid border-t border-ink">
                {READ_FIELDS.map((f) => (
                  <div key={f.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 border-b border-ink/20 py-3">
                    <dt className="text-sm font-semibold">{f.label}</dt>
                    <dd className="num text-right font-mono text-[0.9375rem] font-semibold">{f.value}</dd>
                    <dd className="col-span-2 flex gap-2 text-xs text-muted">
                      <span>{f.source}</span>
                      {f.confidence !== "—" ? (
                        <span className={cn(f.confidence === "Check" && "font-semibold text-signal-deep")}>
                          · {f.confidence === "Check" ? "please check" : "high confidence"}
                        </span>
                      ) : null}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="flex items-center gap-2 border border-ink bg-ink px-3 py-2.5 text-sm font-semibold text-paper">
                <Check className="size-4 text-signal" />I confirm these numbers are accurate for this period
              </p>
            </div>
          </div>
          <figcaption className="font-mono text-[0.6875rem] uppercase tracking-wide text-muted">Illustration of the confirmation step</figcaption>
        </figure>
      </div>

      {/* Trust states */}
      <div id="trust" className="border-t border-ink bg-paper-deep">
        <div className="mx-auto grid max-w-[88rem] gap-10 px-5 py-16 md:px-8">
          <div className="grid max-w-3xl gap-3">
            <h3 className="display-serif text-headline font-medium">Every number says where it came from.</h3>
            <p className="text-ink-soft">
              Brands see a clear label next to each platform&apos;s numbers, with the reporting period and the date you
              confirmed them. Uploading a screenshot supports your numbers; it doesn&apos;t verify them, and we say so.
            </p>
          </div>
          <ol className="grid gap-px border border-ink bg-ink md:grid-cols-3">
            {(["SELF_REPORTED", "SCREENSHOT_SUPPORTED", "PLATFORM_CONNECTED"] as const).map((level, i) => (
              <li key={level} className="grid content-start gap-3 bg-paper p-6">
                <p className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 border border-ink px-2 py-0.5 font-mono text-[0.6875rem] uppercase tracking-wide">
                    <ShieldIcon className="size-3.5" />
                    {TRUST[level].label}
                  </span>
                  <span className="font-mono text-xs text-muted">0{i + 1}</span>
                </p>
                <p className="text-[0.9375rem] leading-relaxed">{TRUST[level].description}</p>
                {level === "PLATFORM_CONNECTED" ? (
                  <p className="text-sm font-semibold text-signal-deep">Not available yet. Only official platform connections will ever carry this label.</p>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

// ─── Collaborations ──────────────────────────────────────────────────────────

function Collaborations() {
  const brands = EXAMPLE_KIT.collaborations.map((c) => c.brand.name);
  return (
    <section aria-labelledby="collabs-title" className="border-b border-ink">
      <div className="mx-auto grid max-w-[88rem] gap-12 px-5 py-20 md:px-8 lg:py-28">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
          <div className="grid gap-6">
            <SectionMarker index="02" label="Brand history" />
            <h2 id="collabs-title" className="display-serif text-display font-medium">
              Show the work, <span className="display-wonk">with receipts.</span>
            </h2>
          </div>
          <p className="max-w-[52ch] text-lg leading-relaxed text-ink-soft">
            List every brand you&apos;ve worked with, link the original posts and add the results. Each campaign carries an
            honest disclosure label: paid partnership, gifted, affiliate or organic. If a post comes down, your record stays,
            marked as no longer available.
          </p>
        </div>

        <p aria-label="Example brands" className="display-serif text-[clamp(2.25rem,6.5vw,5.5rem)] font-medium leading-[1.02]">
          {brands.map((b, i) => (
            <span key={b}>
              {b}
              {i < brands.length - 1 ? <span className="px-[0.25em] text-signal">/</span> : null}
            </span>
          ))}
        </p>

        <div className="grid gap-px border border-ink bg-ink md:grid-cols-3">
          {[
            { k: "Disclosure", v: "Paid · Gifted · Affiliate · Organic", d: "Shown on every campaign, so brands and audiences know what was paid for." },
            { k: "Results", v: "Views, likes, comments, shares, saves", d: "Per post, with totals and engagement rate computed for you." },
            { k: "No implied endorsement", v: "Your history, your words", d: "Adding a brand's name or logo never suggests the brand endorses you, and kits say so." },
          ].map((item) => (
            <div key={item.k} className="grid content-start gap-2 bg-paper p-6">
              <p className="eyebrow text-muted">{item.k}</p>
              <p className="text-lg font-semibold">{item.v}</p>
              <p className="text-sm leading-relaxed text-muted">{item.d}</p>
            </div>
          ))}
        </div>
        <p className="font-mono text-[0.6875rem] uppercase tracking-wide text-muted">Brand names above are fictional examples.</p>
      </div>
    </section>
  );
}

// ─── Platforms ───────────────────────────────────────────────────────────────

function Platforms() {
  return (
    <section id="platforms" aria-labelledby="platforms-title" className="border-b border-ink bg-ink text-paper">
      <div className="mx-auto grid max-w-[88rem] gap-12 px-5 py-20 md:px-8 lg:py-28">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:items-end">
          <div className="grid gap-6">
            <SectionMarker index="03" label="Platforms" className="text-paper/80" dark />
            <h2 id="platforms-title" className="display-serif text-display font-medium">
              Six platforms. <span className="display-wonk text-signal">Six layouts.</span>
            </h2>
          </div>
          <p className="max-w-[52ch] text-lg leading-relaxed text-paper/75">
            One link for everything at <span className="font-mono text-paper">/@you</span>, plus a page for each platform
            designed around what matters there: median impressions on X, reach on Instagram, job titles on LinkedIn, watch
            time on TikTok, community on Facebook and subscribers on YouTube.
          </p>
        </div>
        <ol className="grid gap-px bg-paper/20 md:grid-cols-2 lg:grid-cols-3">
          {PLATFORM_KEYS.map((key) => {
            const p = PLATFORMS[key];
            return (
              <li key={key} className="grid content-start gap-5 bg-ink p-6">
                <div className="flex items-center justify-between">
                  <PlatformMark platform={key} className="size-6" />
                  <span className="font-mono text-xs text-paper/60">/{PLATFORM_SLUGS[key]}/you</span>
                </div>
                <div className="grid gap-1">
                  <p className="display-wonk text-3xl">{p.layout.title}</p>
                  <p className="text-sm text-paper/60">
                    {p.name} · {p.layout.tagline}
                  </p>
                </div>
                <ul className="grid gap-1.5 border-t border-paper/20 pt-4 text-sm text-paper/80">
                  {p.primaryMetrics.slice(0, 3).map((m) => (
                    <li key={m}>{getMetric(key, m)?.label}</li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

// ─── Rates ───────────────────────────────────────────────────────────────────

function Rates() {
  return (
    <section id="rates" aria-labelledby="rates-title" className="border-b border-ink">
      <div className="mx-auto grid max-w-[88rem] gap-12 px-5 py-20 md:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-28">
        <div className="grid content-start gap-6">
          <SectionMarker index="04" label="Rates" />
          <h2 id="rates-title" className="display-serif text-display font-medium">
            Your rates, in your currency. <span className="display-wonk">Or not at all.</span>
          </h2>
          <p className="max-w-[46ch] text-lg leading-relaxed text-ink-soft">
            Price each deliverable per platform, add package discounts and mark what&apos;s available. Show prices, list
            deliverables as &ldquo;on request&rdquo;, or hide pricing entirely. You pick the currency; we never assume one.
          </p>
        </div>
        <figure className="grid gap-3">
          <ul className="grid border-t border-ink">
            {EXAMPLE_RATES.map((r) => (
              <li key={r.creator} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1 border-b border-ink/20 py-4">
                <PlatformMark platform={r.platform} className="size-5" />
                <div className="grid gap-0.5">
                  <p className="font-semibold">{r.deliverable}</p>
                  <p className="text-sm text-muted">
                    {r.creator} · {currencyName(r.currency)}
                  </p>
                </div>
                <p className="text-right text-2xl font-extrabold tracking-tight">{formatMoney(r.amount, r.currency)}</p>
              </li>
            ))}
          </ul>
          <figcaption className="font-mono text-[0.6875rem] uppercase tracking-wide text-muted">Illustrative rates from fictional creators</figcaption>
        </figure>
      </div>
    </section>
  );
}

// ─── How it works ────────────────────────────────────────────────────────────

const STEPS = [
  { t: "Pick your platforms", d: "Choose any of X, Instagram, LinkedIn, TikTok, Facebook and YouTube, and add your handles." },
  { t: "Drop in your analytics", d: "Upload screenshots or type your numbers. Check what was read, then confirm it." },
  { t: "Add brands and rates", d: "Link past campaigns with results. Add rates in your currency, or skip pricing." },
  { t: "Publish with your email", d: "No password. Verify with a link or a 6-digit code and your kit goes live." },
];

function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="border-b border-ink bg-paper-deep">
      <div className="mx-auto grid max-w-[88rem] gap-12 px-5 py-20 md:px-8 lg:py-28">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:items-end">
          <div className="grid gap-6">
            <SectionMarker index="05" label="How it works" />
            <h2 id="how-title" className="display-serif text-display font-medium">
              From first click to <span className="display-wonk">your link in bio.</span>
            </h2>
          </div>
          <p className="max-w-[48ch] text-lg leading-relaxed text-ink-soft">
            Start without an account. Your draft saves in your browser as you go, so a refresh never loses your work. You
            only need your email when you&apos;re ready to publish.
          </p>
        </div>
        <ol className="grid gap-px border border-ink bg-ink md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.t} className="reveal grid content-start gap-4 bg-paper p-6 lg:min-h-72">
              <span className="display-serif text-[4.5rem] font-medium leading-none text-signal-deep">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="text-xl font-semibold">{s.t}</h3>
              <p className="text-[0.9375rem] leading-relaxed text-muted">{s.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ─── Free ────────────────────────────────────────────────────────────────────

function FreeBand() {
  return (
    <section aria-labelledby="free-title" className="border-b border-ink bg-signal">
      <div className="mx-auto grid max-w-[88rem] gap-8 px-5 py-16 md:px-8 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:items-end lg:py-24">
        <h2 id="free-title" className="display-serif text-mega font-medium">
          Free to create. <span className="display-wonk">Easy to share.</span>
        </h2>
        <div className="grid gap-5">
          <p className="text-lg font-medium leading-relaxed">
            Building and publishing a kit costs nothing. No card, no trial clock. Put the link in your bio and send it to every
            brand that asks for your media kit.
          </p>
          <Link href="/create" className={cn(buttonVariants({ variant: "primary", size: "lg" }), "group w-fit")}>
            Create your free media kit
            <ArrowRight className="transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </section>
  );
}

// ─── FAQ ─────────────────────────────────────────────────────────────────────

const FAQ = [
  {
    q: "Is it really free?",
    a: "Yes. Creating, publishing, editing and sharing your media kit is free. There's no trial and you won't be asked for a card.",
  },
  {
    q: "Do I need an account to start?",
    a: "No. Build your kit first; it's saved in your browser as you go. When you publish, you verify your email with a link or a 6-digit code. There's no password to remember.",
  },
  {
    q: "Do you verify my numbers?",
    a: "No, and we say so on your kit. Numbers are self-reported unless you attach analytics screenshots, in which case they're labelled screenshot-supported. Screenshots support your numbers but aren't proof, so brands are told that too.",
  },
  {
    q: "What happens to my screenshots?",
    a: "Text recognition runs in your browser. If you keep a screenshot as evidence it's uploaded privately, with its metadata stripped. It only appears on your kit if you switch it on, and you can remove it any time.",
  },
  {
    q: "Can I hide my rates?",
    a: "Yes. Pricing is optional. You can show prices, list deliverables as available on request, or hide pricing for one platform or for your whole kit.",
  },
  {
    q: "Which platforms are supported?",
    a: "X, Instagram, LinkedIn, TikTok, Facebook and YouTube. Each has its own fields and its own page layout, plus one overview page that brings them together.",
  },
  {
    q: "How do brands contact me?",
    a: "Through the business email, website or X profile you choose to show. The email you sign in with stays private and is never shown on your kit.",
  },
  {
    q: "Will my kit be listed publicly?",
    a: "Your kit is public at its link once you publish. It only appears in Explore, our creator directory, and in search engines if you opt in. You can unpublish or delete your kit at any time.",
  },
];

function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="border-b border-ink">
      <div className="mx-auto grid max-w-[88rem] gap-12 px-5 py-20 md:px-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:py-28">
        <div className="grid content-start gap-6">
          <SectionMarker index="06" label="FAQ" />
          <h2 id="faq-title" className="display-serif text-display font-medium">
            Questions, <span className="display-wonk">answered.</span>
          </h2>
        </div>
        <div className="border-t border-ink">
          {FAQ.map((item) => (
            <details key={item.q} className="group border-b border-ink/25">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                {item.q}
                <span aria-hidden className="grid size-8 shrink-0 place-items-center border border-ink transition-transform duration-200 group-open:rotate-45">
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </span>
              </summary>
              <p className="max-w-[64ch] pb-6 text-[1.0625rem] leading-relaxed text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function ClosingCta() {
  return (
    <section aria-labelledby="closing-title">
      <div className="mx-auto grid max-w-[88rem] gap-8 px-5 py-20 md:px-8 lg:grid-cols-[minmax(0,8fr)_auto] lg:items-end lg:py-28">
        <h2 id="closing-title" className="display-serif text-display font-medium">
          Build something you&apos;ll be <span className="display-wonk">proud to put in your bio.</span>
        </h2>
        <div className="flex flex-wrap gap-3">
          <Link href="/create" className={cn(buttonVariants({ variant: "signal", size: "lg" }), "group")}>
            Create your free media kit
            <ArrowRight className="transition-transform group-hover:translate-x-1" />
          </Link>
          <Link href="/explore" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "group")}>
            Explore creators
            <ArrowUpRight />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function Landing() {
  return (
    <>
      <Hero />
      <PlatformTicker />
      <AnalyticsPreview />
      <Collaborations />
      <Platforms />
      <Rates />
      <HowItWorks />
      <FreeBand />
      <Faq />
      <ClosingCta />
    </>
  );
}
