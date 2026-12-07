import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto grid min-h-[60dvh] max-w-[88rem] content-center gap-8 px-5 py-20 md:px-8">
        <p className="eyebrow text-muted">404</p>
        <h1 className="display-serif text-display font-medium">Nothing at this address.</h1>
        <p className="max-w-[58ch] text-[1.0625rem] leading-relaxed text-ink-soft">
          If you followed a link to a media kit, the creator may have taken it offline, changed their username or deleted
          their account. Check the link with whoever sent it.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/explore" className={buttonVariants({ variant: "outline" })}>
            Explore creators
          </Link>
          <Link href="/create" className={buttonVariants({ variant: "primary" })}>
            Create your own kit
            <ArrowRight />
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
