"use client";

import { Check, ChevronDown, ChevronUp, PlatformMark } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PLATFORMS } from "@/features/platforms/registry";
import { PLATFORM_KEYS, type PlatformKey } from "@/features/platforms/types";
import { cn } from "@/lib/cn";
import { useBuilder } from "../store";
import { useIssue } from "../ui";

export function PlatformsStep() {
  const selected = useBuilder((s) => s.draft.platforms);
  const setPlatforms = useBuilder((s) => s.setPlatforms);
  const error = useIssue("platforms");

  const toggle = (key: PlatformKey) =>
    setPlatforms(selected.includes(key) ? selected.filter((p) => p !== key) : [...selected, key]);

  const move = (key: PlatformKey, dir: -1 | 1) => {
    const i = selected.indexOf(key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= selected.length) return;
    const next = [...selected];
    [next[i], next[j]] = [next[j], next[i]];
    setPlatforms(next);
  };

  return (
    <div className="grid gap-10">
      <fieldset className="grid gap-3">
        <legend className="sr-only">Platforms on your kit</legend>
        <ul className="grid gap-3 sm:grid-cols-2">
          {PLATFORM_KEYS.map((key) => {
            const def = PLATFORMS[key];
            const order = selected.indexOf(key);
            const on = order >= 0;
            return (
              <li key={key}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(key)}
                  className={cn(
                    "group grid h-full w-full gap-4 border p-5 text-left transition-[background-color,color,border-color,transform] duration-200 ease-out-quint",
                    on ? "border-ink bg-ink text-paper" : "border-ink/25 bg-paper-bright hover:-translate-y-0.5 hover:border-ink",
                  )}
                >
                  <span className="flex items-start justify-between gap-4">
                    <PlatformMark platform={key} className="size-7" />
                    <span
                      className={cn(
                        "grid size-6 place-items-center border font-mono text-[0.6875rem]",
                        on ? "border-signal bg-signal text-ink" : "border-ink/30 text-transparent group-hover:text-ink/40",
                      )}
                      aria-hidden
                    >
                      {on ? order + 1 : <Check className="size-3.5" />}
                    </span>
                  </span>
                  <span className="grid gap-1">
                    <span className="text-lg font-semibold leading-tight">{def.longName}</span>
                    <span className={cn("text-[0.8125rem] leading-snug", on ? "text-paper/75" : "text-muted")}>
                      <span className="display-wonk text-[0.95rem]">{def.layout.title}</span> · {def.layout.tagline}
                    </span>
                  </span>
                  <span className={cn("font-mono text-[0.6875rem] uppercase tracking-wider", on ? "text-paper/60" : "text-faint")}>
                    {def.metrics
                      .slice(0, 3)
                      .map((m) => m.short)
                      .join(" · ")}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {error ? (
          <p role="alert" className="text-[0.875rem] font-medium text-bad">
            {error}
          </p>
        ) : null}
      </fieldset>

      {selected.length > 1 ? (
        <section className="grid gap-4 border-t border-ink pt-6">
          <div className="grid gap-1">
            <h2 className="text-lg font-semibold">Order on your kit</h2>
            <p className="text-sm text-muted">The first platform leads your overview page. Put your strongest audience first.</p>
          </div>
          <ol className="grid border border-ink/20">
            {selected.map((key, i) => (
              <li key={key} className="flex items-center gap-4 border-b border-ink/10 px-4 py-3 last:border-b-0">
                <span className="w-6 font-mono text-sm text-muted">{String(i + 1).padStart(2, "0")}</span>
                <PlatformMark platform={key} className="size-5" />
                <span className="flex-1 font-semibold">
                  {PLATFORMS[key].name}
                  {i === 0 ? <span className="eyebrow ml-3 text-signal-deep">Lead</span> : null}
                </span>
                <Button variant="ghost" size="icon-sm" onClick={() => move(key, -1)} disabled={i === 0} aria-label={`Move ${PLATFORMS[key].name} up`}>
                  <ChevronUp />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => move(key, 1)}
                  disabled={i === selected.length - 1}
                  aria-label={`Move ${PLATFORMS[key].name} down`}
                >
                  <ChevronDown />
                </Button>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <p className="max-w-prose text-[0.8125rem] leading-relaxed text-muted">
        Quenori doesn&apos;t connect to your accounts or post anything. You choose what to show, and every number is labelled
        with where it came from.
      </p>
    </div>
  );
}
