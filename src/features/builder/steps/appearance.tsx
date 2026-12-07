"use client";

import { useId, type ReactNode } from "react";
import {
  ACCENT_KEYS,
  ACCENTS,
  HEADLINE_FONT_KEYS,
  HEADLINE_FONTS,
  THEME_KEYS,
  THEMES,
  type AccentKey,
  type HeadlineFontKey,
  type ThemeKey,
} from "@/features/portfolio/appearance";
import { cn } from "@/lib/cn";
import { useBuilder } from "../store";
import { StepSection } from "../ui";

const FONT_CLASS: Record<HeadlineFontKey, string> = {
  serif: "font-display",
  grotesk: "font-sans font-semibold tracking-tight",
  mono: "font-mono tracking-tight",
};

export function AppearanceStep() {
  const appearance = useBuilder((s) => s.draft.appearance);
  const displayName = useBuilder((s) => s.draft.profile.displayName);
  const patchAppearance = useBuilder((s) => s.patchAppearance);
  const accentFill = (key: AccentKey, theme: ThemeKey) =>
    ACCENTS[key].fill === "currentColor" ? THEMES[theme].swatch[1] : ACCENTS[key].fill;

  return (
    <div className="grid gap-10">
      <StepSection marker="01" title="Theme" description="The paper your kit is printed on.">
        <RadioGrid label="Theme" className="grid-cols-2 sm:grid-cols-3 xl:grid-cols-5">
          {THEME_KEYS.map((key) => {
            const [bg, fg] = THEMES[key].swatch;
            return (
              <RadioCard
                key={key}
                name="theme"
                checked={appearance.theme === key}
                onSelect={() => patchAppearance({ theme: key })}
                label={THEMES[key].label}
                detail={THEMES[key].tone === "dark" ? "Dark" : "Light"}
              >
                <span className="flex h-20 items-end justify-between p-3" style={{ backgroundColor: bg, color: fg }}>
                  <span className={cn("text-2xl leading-none", FONT_CLASS[appearance.headlineFont])}>Aa</span>
                  <span aria-hidden className="size-3 rounded-full" style={{ backgroundColor: accentFill(appearance.accent, key) }} />
                </span>
              </RadioCard>
            );
          })}
        </RadioGrid>
      </StepSection>

      <StepSection marker="02" title="Accent" description="Used for highlights and charts. Text colours adjust so everything stays readable.">
        <RadioGrid label="Accent colour" className="grid-cols-3 sm:grid-cols-6">
          {ACCENT_KEYS.map((key) => (
            <RadioCard
              key={key}
              name="accent"
              checked={appearance.accent === key}
              onSelect={() => patchAppearance({ accent: key })}
              label={ACCENTS[key].label}
            >
              <span className="grid h-14 place-items-center" style={{ backgroundColor: THEMES[appearance.theme].swatch[0] }}>
                <span aria-hidden className="size-7 rounded-full border border-black/10" style={{ backgroundColor: accentFill(key, appearance.theme) }} />
              </span>
            </RadioCard>
          ))}
        </RadioGrid>
      </StepSection>

      <StepSection marker="03" title="Headline face" description="For your name and the big numbers.">
        <RadioGrid label="Headline face" className="sm:grid-cols-3">
          {HEADLINE_FONT_KEYS.map((key) => (
            <RadioCard
              key={key}
              name="headline-font"
              checked={appearance.headlineFont === key}
              onSelect={() => patchAppearance({ headlineFont: key })}
              label={HEADLINE_FONTS[key].label}
              detail={HEADLINE_FONTS[key].sample}
            >
              <span className="block px-4 py-5">
                <span className={cn("block truncate text-[1.75rem] leading-tight", FONT_CLASS[key])}>{displayName.trim() || "Your name"}</span>
                <span aria-hidden className={cn("mt-1 block text-xl leading-none text-muted", FONT_CLASS[key])}>
                  0123456789
                </span>
              </span>
            </RadioCard>
          ))}
        </RadioGrid>
      </StepSection>
    </div>
  );
}

function RadioGrid({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("grid gap-3", className)}>
      {children}
    </div>
  );
}

function RadioCard({
  name,
  checked,
  onSelect,
  label,
  detail,
  children,
}: {
  name: string;
  checked: boolean;
  onSelect: () => void;
  label: string;
  detail?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cn(
        "group relative grid cursor-pointer overflow-hidden border bg-paper-bright transition-[border-color,box-shadow,transform] duration-200 ease-out-quint",
        "has-[:focus-visible]:shadow-[0_0_0_3px_rgb(255_91_31/0.35)]",
        checked ? "border-ink shadow-[4px_4px_0_rgb(18_18_18)]" : "border-ink/25 hover:-translate-y-0.5 hover:border-ink",
      )}
    >
      <input id={id} type="radio" name={name} checked={checked} onChange={onSelect} className="sr-only" />
      {children}
      <span className="flex items-baseline justify-between gap-2 border-t border-ink/15 px-3 py-2">
        <span className="text-[0.8125rem] font-semibold">{label}</span>
        {detail ? <span className="font-mono text-[0.6875rem] uppercase tracking-wider text-muted">{detail}</span> : null}
      </span>
      {checked ? <span aria-hidden className="absolute right-2 top-2 size-2.5 bg-signal" /> : null}
    </label>
  );
}
