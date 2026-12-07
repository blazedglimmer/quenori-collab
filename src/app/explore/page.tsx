import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { buttonVariants } from "@/components/ui/button";
import { Directory } from "@/features/explore/directory";
import { getDirectory } from "@/server/kits/load";

export const metadata: Metadata = {
  title: "Explore creators",
  description:
    "Browse creators on X, Instagram, LinkedIn, TikTok and Facebook who chose to list their media kits. Audience insights, collaborations and rates in one place.",
  alternates: { canonical: "/explore" },
};

export default async function ExplorePage() {
  const entries = await getDirectory();
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto grid max-w-[88rem] gap-10 px-5 pb-24 pt-12 md:px-8 md:pt-16">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
          <div className="grid gap-4">
            <p className="eyebrow text-muted">Creator directory</p>
            <h1 className="display-serif text-display font-medium">Explore creators</h1>
          </div>
          <div className="grid gap-4 text-[0.9375rem] leading-relaxed text-ink-soft">
            <p>
              Every creator here chose to be listed. Follower counts are reported by each creator; open a kit to see where its
              numbers come from and how they&apos;re labelled.
            </p>
            <div>
              <Link href="/create" className={buttonVariants({ variant: "outline", size: "sm" })}>
                Create your own kit
                <ArrowRight />
              </Link>
            </div>
          </div>
        </div>
        <Directory entries={entries} />
      </main>
      <SiteFooter />
    </>
  );
}
