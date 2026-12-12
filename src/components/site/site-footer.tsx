import Link from "next/link";
import { SITE } from "@/lib/site";
import { Wordmark } from "./wordmark";

export function SiteFooter() {
  return (
    <footer className="border-t border-ink bg-paper">
      <div className="mx-auto grid max-w-[88rem] gap-10 px-5 py-14 md:grid-cols-[minmax(0,1fr)_auto] md:px-8">
        <div className="grid max-w-md content-start gap-4">
          <Wordmark />
          <p className="text-sm leading-relaxed text-muted">
            Professional media kits for creators on X, Instagram, LinkedIn, TikTok, Facebook and YouTube. Free to create, easy to share.
          </p>
          <p className="text-sm text-muted">
            A{" "}
            <a href={SITE.parentUrl} className="link-quiet font-semibold text-ink">
              {SITE.parentName}
            </a>{" "}
            product.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-14 gap-y-3 text-sm sm:grid-cols-3">
          <div className="grid content-start gap-2.5">
            <p className="eyebrow text-muted">Product</p>
            <Link href="/create" className="hover:underline">Create a kit</Link>
            <Link href="/explore" className="hover:underline">Explore creators</Link>
            <Link href="/login" className="hover:underline">Sign in</Link>
          </div>
          <div className="grid content-start gap-2.5">
            <p className="eyebrow text-muted">Learn</p>
            <Link href="/#how" className="hover:underline">How it works</Link>
            <Link href="/#trust" className="hover:underline">How numbers are labelled</Link>
            <Link href="/#faq" className="hover:underline">FAQ</Link>
          </div>
          <div className="grid content-start gap-2.5">
            <p className="eyebrow text-muted">Legal</p>
            <Link href="/privacy" className="hover:underline">Privacy</Link>
            <Link href="/terms" className="hover:underline">Terms</Link>
          </div>
        </nav>
      </div>
    </footer>
  );
}
