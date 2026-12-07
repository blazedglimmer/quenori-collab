import { ArrowUpRight, DmIcon, GlobeIcon, MailIcon, PlatformMark } from "@/components/icons";
import { PLATFORMS } from "@/features/platforms/registry";
import { cn } from "@/lib/cn";
import { displayUrl } from "@/lib/urls";
import type { KitModel } from "../model";

const EXTERNAL_REL = "noopener noreferrer";

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function mailtoHref(email: string, displayName: string): string {
  const subject = `Collaboration inquiry for ${displayName}`;
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}

/** The closing call to action: email, website, X message and social profiles. */
export function ContactBlock({ model, className, heading }: { model: KitModel; className?: string; heading?: string }) {
  const { profile } = model;
  const name = profile.displayName || "this creator";
  const inert = model.isPreview ? { tabIndex: -1 } : {};
  return (
    <section id="contact" aria-labelledby="contact-title" className={cn("bg-kit-accent text-kit-on-accent", className)} data-print-avoid>
      <div className="mx-auto grid max-w-[90rem] gap-10 px-5 py-16 @3xl:px-10 @3xl:py-24 @5xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] @5xl:items-end">
        <div className="grid gap-5">
          <p className="eyebrow">Partnerships</p>
          <h2 id="contact-title" className="kit-display text-[clamp(2.75rem,10cqi,7.5rem)] leading-[0.9]">
            {heading ?? `Work with ${firstName(name)}.`}
          </h2>
          {profile.contactEmail ? (
            <a
              href={mailtoHref(profile.contactEmail, name)}
              {...inert}
              className="group inline-flex w-fit items-center gap-3 border-b-2 border-current pb-1 text-[clamp(1.125rem,2.6cqi,1.75rem)] font-semibold"
            >
              <MailIcon className="size-[1em]" />
              {profile.contactEmail}
              <ArrowUpRight className="size-[0.9em] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          ) : null}
        </div>
        <ul className="grid gap-3 text-[0.9375rem]">
          {profile.websiteUrl ? (
            <li>
              <a href={profile.websiteUrl} target="_blank" rel={EXTERNAL_REL} {...inert} className="inline-flex items-center gap-2 font-semibold underline decoration-current/40 underline-offset-4 hover:decoration-current">
                <GlobeIcon className="size-4" />
                {displayUrl(profile.websiteUrl)}
              </a>
            </li>
          ) : null}
          {profile.xDmUrl ? (
            <li>
              <a href={profile.xDmUrl} target="_blank" rel={EXTERNAL_REL} {...inert} className="inline-flex items-center gap-2 font-semibold underline decoration-current/40 underline-offset-4 hover:decoration-current">
                <DmIcon className="size-4" />
                Message on X
              </a>
            </li>
          ) : null}
          {model.platforms
            .filter((p) => p.profileUrl)
            .map((p) => (
              <li key={p.key}>
                <a href={p.profileUrl} target="_blank" rel={EXTERNAL_REL} {...inert} className="inline-flex items-center gap-2 underline decoration-current/40 underline-offset-4 hover:decoration-current">
                  <PlatformMark platform={p.key} className="size-4" />
                  {PLATFORMS[p.key].handlePrefix}
                  {p.handle}
                  <span className="sr-only">on {PLATFORMS[p.key].name}</span>
                </a>
              </li>
            ))}
        </ul>
      </div>
    </section>
  );
}
