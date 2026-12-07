import { PlatformMark } from "@/components/icons";
import { AVAILABILITY } from "@/features/draft/types";
import { PLATFORMS } from "@/features/platforms/registry";
import type { PlatformKey } from "@/features/platforms/types";
import { cn } from "@/lib/cn";
import { formatMoney, fromMinorUnits, type CurrencyCode } from "@/lib/currency";
import type { KitRateCard, KitRateItem } from "../model";

export function priceLines(item: KitRateItem, currency: CurrencyCode): { main: string | null; detail: string | null } {
  if (item.amountMinor === null) return { main: null, detail: item.quantity > 1 ? `${item.quantity} per package` : null };
  const unit = fromMinorUnits(item.amountMinor, currency);
  if (item.quantity <= 1) return { main: formatMoney(unit, currency), detail: null };
  const gross = unit * item.quantity;
  if (item.discountPercent) {
    const net = Math.round(gross * (1 - item.discountPercent / 100) * 100) / 100;
    return {
      main: formatMoney(net, currency),
      detail: `${item.quantity} × ${formatMoney(unit, currency)}, save ${item.discountPercent}%`,
    };
  }
  return { main: formatMoney(gross, currency), detail: `${item.quantity} × ${formatMoney(unit, currency)}` };
}

/** One platform's rate card as a ruled list with prices aligned right. */
export function RateCardView({
  platform,
  card,
  showPlatform = true,
  className,
}: {
  platform: PlatformKey;
  card: KitRateCard;
  showPlatform?: boolean;
  className?: string;
}) {
  return (
    <section className={cn("grid content-start gap-3", className)} data-print-avoid>
      {showPlatform ? (
        <h3 className="flex items-center gap-2 text-[0.9375rem] font-semibold">
          <PlatformMark platform={platform} className="size-4" />
          {PLATFORMS[platform].name}
          {card.visibility === "ON_REQUEST" ? <span className="eyebrow ml-auto font-normal text-kit-muted">Rates on request</span> : null}
        </h3>
      ) : null}
      <ul className="grid">
        {card.items.map((item, i) => {
          const price = priceLines(item, card.currency);
          return (
            <li key={`${item.label}-${i}`} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1 border-t border-kit-fg/20 py-3">
              <div className="grid gap-0.5">
                <p className="font-semibold leading-snug">
                  {item.quantity > 1 && item.amountMinor === null ? `${item.quantity} × ` : ""}
                  {item.label}
                </p>
                {item.description ? <p className="text-[0.8125rem] leading-snug text-kit-muted">{item.description}</p> : null}
                {item.availability !== "AVAILABLE" ? (
                  <p className="font-mono text-[0.6875rem] uppercase tracking-wide text-kit-accent-ink">{AVAILABILITY[item.availability]}</p>
                ) : null}
              </div>
              <div className="grid content-start justify-items-end gap-0.5 text-right">
                <p className="text-[1.0625rem] font-bold">{price.main ?? <span className="text-[0.8125rem] font-medium text-kit-muted">On request</span>}</p>
                {price.detail ? <p className="num font-mono text-[0.6875rem] text-kit-muted">{price.detail}</p> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function RatesFootnote({ note, currency }: { note: string | null; currency?: CurrencyCode }) {
  return (
    <div className="grid gap-1 text-[0.8125rem] leading-snug text-kit-muted">
      {note ? <p className="whitespace-pre-line text-kit-fg/85">{note}</p> : null}
      <p>
        Rates are set by the creator{currency ? ` and quoted in ${currency}` : ""}. Final terms, usage rights and timelines are agreed
        directly with them.
      </p>
    </div>
  );
}
