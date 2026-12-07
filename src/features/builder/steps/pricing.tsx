"use client";

import Link from "next/link";
import { useId } from "react";
import { AlertIcon, InfoIcon, PlatformMark, Plus, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Segmented, Switch, SwitchRow } from "@/components/ui/controls";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import {
  AVAILABILITY,
  emptyRateCard,
  LIMITS,
  newId,
  PRICING_VISIBILITY,
  type AvailabilityKey,
  type DraftRateCard,
  type DraftRateItem,
  type PricingVisibilityKey,
} from "@/features/draft/types";
import { deliverableLabel, PLATFORMS } from "@/features/platforms/registry";
import type { PlatformKey } from "@/features/platforms/types";
import { formatMoney, isCurrency } from "@/lib/currency";
import { cn } from "@/lib/cn";
import { CurrencySelect } from "../currency-select";
import { NumberInput } from "../number-input";
import { stepHref, stepsFor } from "../steps";
import { useBuilder, useBuilderMode } from "../store";
import { IssueList, Notice, StepSection, useIssue, useIssuesUnder } from "../ui";

const NO_CARD = emptyRateCard();
const VISIBILITY_KEYS = Object.keys(PRICING_VISIBILITY) as PricingVisibilityKey[];

export function PricingStep() {
  const platforms = useBuilder((s) => s.draft.platforms);
  const enabled = useBuilder((s) => s.draft.pricing.enabled);
  const note = useBuilder((s) => s.draft.pricing.note);
  const patchPricing = useBuilder((s) => s.patchPricing);
  const noteError = useIssue("pricing.note");
  const mode = useBuilderMode();
  const switchId = useId();

  if (platforms.length === 0) {
    return (
      <Notice tone="warn" icon={<AlertIcon />}>
        Choose your platforms first.{" "}
        <Link href={stepHref(mode, stepsFor(mode)[0])} className="font-semibold underline underline-offset-2">
          Pick platforms
        </Link>
      </Notice>
    );
  }

  return (
    <div className="grid gap-10">
      <div className="grid gap-4 border border-ink bg-paper-bright p-4 sm:p-5">
        <SwitchRow
          id={switchId}
          label="Show rates on my kit"
          description="Off means no pricing appears anywhere on your kit. You can still prepare rates here privately."
          checked={enabled}
          onCheckedChange={(v) => patchPricing({ enabled: v })}
        />
      </div>

      {!enabled ? (
        <Notice icon={<InfoIcon />}>Pricing is off. Anything you add stays private until you switch it on.</Notice>
      ) : null}

      <Field
        label="A note for brands"
        optional
        hint="For example: rates are per deliverable and exclude paid usage rights."
        error={noteError}
      >
        <Textarea value={note} maxLength={LIMITS.pricingNote} rows={2} onChange={(e) => patchPricing({ note: e.target.value })} />
      </Field>

      {platforms.map((p, i) => (
        <RateCardEditor key={p} platform={p} marker={String(i + 1).padStart(2, "0")} />
      ))}
    </div>
  );
}

function RateCardEditor({ platform, marker }: { platform: PlatformKey; marker: string }) {
  const def = PLATFORMS[platform];
  const card = useBuilder((s) => s.draft.pricing.cards[platform] ?? NO_CARD);
  const updateRateCard = useBuilder((s) => s.updateRateCard);
  const currencyError = useIssue(`pricing.cards.${platform}.currency`);
  const listIssues = useIssuesUnder(`pricing.cards.${platform}.items`).filter((i) => i.path === `pricing.cards.${platform}.items`);

  const patch = (p: Partial<DraftRateCard>) => updateRateCard(platform, (c) => ({ ...c, ...p }));
  const setItems = (recipe: (items: DraftRateItem[]) => DraftRateItem[]) => updateRateCard(platform, (c) => ({ ...c, items: recipe(c.items) }));

  const addItem = (deliverable: string) => {
    const d = def.deliverables.find((x) => x.key === deliverable);
    setItems((items) => [
      ...items,
      {
        id: newId(),
        deliverable,
        customLabel: "",
        description: "",
        amount: null,
        quantity: d?.quantity ?? 1,
        discountPercent: null,
        availability: "AVAILABLE",
        isPublic: true,
      },
    ]);
  };

  const used = new Set(card.items.map((i) => i.deliverable));
  const quickAdd = def.deliverables.filter((d) => !used.has(d.key));
  const full = card.items.length >= LIMITS.rateItemsPerPlatform;

  return (
    <StepSection
      marker={marker}
      title={
        <span className="flex items-center gap-2.5">
          <PlatformMark platform={platform} className="size-5" />
          {def.longName}
        </span>
      }
      description={PRICING_VISIBILITY[card.visibility].description}
      aside={
        <Segmented
          label={`${def.name} pricing visibility`}
          size="sm"
          value={card.visibility}
          onValueChange={(visibility) => patch({ visibility })}
          options={VISIBILITY_KEYS.map((k) => ({ value: k, label: PRICING_VISIBILITY[k].label, description: PRICING_VISIBILITY[k].description }))}
        />
      }
    >
      {card.visibility !== "HIDDEN" ? (
        <>
          <Field
            label="Currency"
            hint="Choose the currency you invoice in. Nothing is converted."
            error={currencyError}
            className="max-w-sm"
          >
            <CurrencySelect value={card.currency} onCurrencyChange={(currency) => patch({ currency })} />
          </Field>

          {card.items.length > 0 ? (
            <ol className="grid gap-3">
              {card.items.map((item) => (
                <RateItemEditor
                  key={item.id}
                  platform={platform}
                  item={item}
                  currency={card.currency}
                  onRequest={card.visibility === "ON_REQUEST"}
                  onChange={(p) => setItems((items) => items.map((x) => (x.id === item.id ? { ...x, ...p } : x)))}
                  onRemove={() => setItems((items) => items.filter((x) => x.id !== item.id))}
                />
              ))}
            </ol>
          ) : null}
          <IssueList issues={listIssues} />

          <div className="flex flex-wrap items-center gap-2">
            {quickAdd.map((d) => (
              <Button key={d.key} variant="quiet" size="xs" disabled={full} onClick={() => addItem(d.key)}>
                <Plus />
                {d.label}
              </Button>
            ))}
            <Button variant="quiet" size="xs" disabled={full} onClick={() => addItem("custom")}>
              <Plus />
              Custom
            </Button>
          </div>
        </>
      ) : (
        <p className="text-sm text-muted">Nothing about pricing appears on your {def.name} page.</p>
      )}
    </StepSection>
  );
}

function RateItemEditor({
  platform,
  item,
  currency,
  onRequest,
  onChange,
  onRemove,
}: {
  platform: PlatformKey;
  item: DraftRateItem;
  currency: string;
  onRequest: boolean;
  onChange: (patch: Partial<DraftRateItem>) => void;
  onRemove: () => void;
}) {
  const def = PLATFORMS[platform];
  const error = useIssue(`pricing.cards.${platform}.items.${item.id}`);
  const publicId = useId();
  const label = deliverableLabel(platform, item.deliverable, item.customLabel);
  const money = isCurrency(currency) ? currency : null;

  const setDeliverable = (deliverable: string) => {
    const previousDefault = def.deliverables.find((d) => d.key === item.deliverable)?.quantity ?? 1;
    const nextDefault = def.deliverables.find((d) => d.key === deliverable)?.quantity ?? 1;
    onChange({ deliverable, quantity: item.quantity === previousDefault ? nextDefault : item.quantity });
  };

  let packagePrice: string | null = null;
  if (money && item.amount !== null && item.quantity > 1) {
    const total = item.amount * item.quantity;
    const discounted = item.discountPercent ? total * (1 - item.discountPercent / 100) : total;
    packagePrice = item.discountPercent
      ? `${item.quantity} × ${formatMoney(item.amount, money)} = ${formatMoney(Math.round(discounted * 100) / 100, money)} with ${item.discountPercent}% off`
      : `${item.quantity} × ${formatMoney(item.amount, money)} = ${formatMoney(total, money)}`;
  }

  return (
    <li className={cn("grid gap-4 border bg-paper-bright p-4", error ? "border-bad/70" : "border-ink/20", !item.isPublic && "bg-paper")}>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_6rem]">
        <Field label="Deliverable">
          <NativeSelect value={item.deliverable} onChange={(e) => setDeliverable(e.target.value)}>
            {def.deliverables.map((d) => (
              <option key={d.key} value={d.key}>
                {d.label}
              </option>
            ))}
            <option value="custom">Custom…</option>
          </NativeSelect>
        </Field>
        <Field label={onRequest ? "Price (optional)" : "Price"} hint={onRequest ? "Kept private while on request." : undefined}>
          <NumberInput value={item.amount} onValueChange={(amount) => onChange({ amount })} suffix={money ?? undefined} placeholder="—" />
        </Field>
        <Field label="Qty">
          <NumberInput
            value={item.quantity}
            onValueChange={(q) => onChange({ quantity: q === null ? 1 : Math.min(50, Math.max(1, Math.round(q))) })}
          />
        </Field>
        {item.deliverable === "custom" ? (
          <Field label="Name" className="sm:col-span-3">
            <Input
              value={item.customLabel}
              maxLength={LIMITS.customDeliverable}
              placeholder="e.g. Usage rights, 30 days"
              onChange={(e) => onChange({ customLabel: e.target.value })}
            />
          </Field>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_6rem]">
        <Field label="Details" optional hint={def.deliverables.find((d) => d.key === item.deliverable)?.help}>
          <Input
            value={item.description}
            maxLength={LIMITS.rateDescription}
            placeholder="Length, revisions, usage…"
            onChange={(e) => onChange({ description: e.target.value })}
          />
        </Field>
        <Field label="Availability">
          <NativeSelect value={item.availability} onChange={(e) => onChange({ availability: e.target.value as AvailabilityKey })}>
            {(Object.keys(AVAILABILITY) as AvailabilityKey[]).map((a) => (
              <option key={a} value={a}>
                {AVAILABILITY[a]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Discount" optional>
          <NumberInput value={item.discountPercent} onValueChange={(discountPercent) => onChange({ discountPercent })} suffix="%" placeholder="—" />
        </Field>
      </div>

      {packagePrice ? <p className="font-mono text-[0.75rem] text-muted">Package: {packagePrice}</p> : null}
      {error ? (
        <p role="alert" className="text-[0.8125rem] font-medium text-bad">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-3">
        <span className="flex items-center gap-2">
          <Switch id={publicId} checked={item.isPublic} onCheckedChange={(isPublic) => onChange({ isPublic })} />
          <label htmlFor={publicId} className="cursor-pointer text-[0.8125rem] font-semibold">
            Show {label} on my kit
          </label>
        </span>
        <Button variant="ghost" size="xs" onClick={onRemove}>
          <TrashIcon />
          Remove
        </Button>
      </div>
    </li>
  );
}
