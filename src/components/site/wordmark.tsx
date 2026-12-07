import Link from "next/link";
import { cn } from "@/lib/cn";

export function Wordmark({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)} aria-label="Quenori Collab, home">
      <span aria-hidden className="grid size-7 place-items-center bg-ink text-paper transition-colors group-hover:bg-signal group-hover:text-ink">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m15.5 15.5 4.5 4.5" />
        </svg>
      </span>
      <span className="flex items-baseline gap-1.5 leading-none">
        <span className="text-[0.95rem] font-bold tracking-tight">Quenori</span>
        <span className="display-wonk text-[1.15rem] font-medium leading-none">Collab</span>
      </span>
    </Link>
  );
}
