import type { ReactNode } from "react";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/** Long-form page (privacy notice, terms): a readable measure with a sticky contents list. */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: ReactNode;
  sections: { id: string; title: string; body: ReactNode }[];
}) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto grid max-w-[88rem] gap-12 px-5 pb-24 pt-12 md:px-8 md:pt-16 lg:grid-cols-[minmax(0,3fr)_minmax(0,8fr)]">
        <div className="grid content-start gap-4 lg:sticky lg:top-8 lg:self-start">
          <p className="eyebrow text-muted">Updated {updated}</p>
          <h1 className="display-serif text-headline">{title}</h1>
          <nav aria-label="On this page" className="hidden lg:block">
            <ol className="grid gap-1.5 border-t border-ink/20 pt-4 text-sm">
              {sections.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="grid grid-cols-[2rem_1fr] text-ink-soft hover:text-ink hover:underline">
                    <span className="font-mono text-[0.75rem] text-muted">{String(i + 1).padStart(2, "0")}</span>
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
        <article className="grid max-w-[68ch] content-start gap-10">
          <div className="grid gap-4 text-[1.0625rem] leading-relaxed">{intro}</div>
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="grid scroll-mt-8 gap-3 border-t border-ink/20 pt-6">
              <h2 id={`${s.id}-title`} className="flex items-baseline gap-3 text-xl font-semibold">
                <span className="font-mono text-[0.75rem] font-normal text-muted">{String(i + 1).padStart(2, "0")}</span>
                {s.title}
              </h2>
              <div className="grid gap-3 text-[0.9875rem] leading-relaxed text-ink-soft">{s.body}</div>
            </section>
          ))}
        </article>
      </main>
      <SiteFooter />
    </>
  );
}

export function LegalList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="grid list-disc gap-2 pl-5 marker:text-muted">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}
