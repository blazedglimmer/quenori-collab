import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { Wordmark } from "./wordmark";

const NAV = [
  { href: "/explore", label: "Explore" },
  { href: "/#how", label: "How it works" },
  { href: "/#rates", label: "Rates" },
  { href: "/#faq", label: "FAQ" },
];

export function SiteHeader({ className, minimal = false }: { className?: string; minimal?: boolean }) {
  return (
    <header className={cn("relative z-30 border-b border-ink/15 bg-paper", className)}>
      <div className="mx-auto flex h-16 max-w-[88rem] items-center gap-6 px-5 md:px-8">
        <Wordmark />
        {minimal ? null : (
          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex items-center gap-1">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="px-3 py-2 text-sm font-medium text-ink/80 hover:text-ink">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Link href="/login" className="hidden px-3 py-2 text-sm font-semibold sm:inline-block">
            Sign in
          </Link>
          <Link href="/create" className={cn(buttonVariants({ variant: "primary", size: "sm" }), "group")}>
            Create your kit
            <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
          </Link>
          {minimal ? null : (
            <details className="relative md:hidden">
              <summary className="grid size-9 cursor-pointer list-none place-items-center border border-ink/25 [&::-webkit-details-marker]:hidden" aria-label="Menu">
                <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </summary>
              <nav aria-label="Main" className="absolute right-0 top-11 w-56 border border-ink bg-paper p-2 shadow-[5px_5px_0_rgb(18_18_18)]">
                <ul className="grid">
                  {[...NAV, { href: "/login", label: "Sign in" }].map((item) => (
                    <li key={item.href}>
                      <Link href={item.href} className="block px-3 py-2.5 text-sm font-medium hover:bg-ink/[0.06]">
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </details>
          )}
        </div>
      </div>
    </header>
  );
}
