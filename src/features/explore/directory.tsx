"use client";

import Image from "next/image";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { ArrowUpRight, PlatformMark } from "@/components/icons";
import { Segmented } from "@/components/ui/controls";
import { Input } from "@/components/ui/input";
import { PLATFORMS } from "@/features/platforms/registry";
import { PLATFORM_KEYS, type PlatformKey } from "@/features/platforms/types";
import { formatCount, initials } from "@/lib/format";
import { kitPath } from "@/lib/site";
import type { DirectoryEntry } from "@/server/kits/load";

type Filter = "all" | PlatformKey;

function matches(entry: DirectoryEntry, query: string, platform: Filter): boolean {
  if (platform !== "all" && !entry.platforms.some((p) => p.key === platform)) return false;
  if (!query) return true;
  const haystack = [entry.displayName, entry.username, entry.headline ?? "", entry.location ?? "", ...entry.categories]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

/** Searchable list of creators who opted in, with clearly separated demo profiles. */
export function Directory({ entries }: { entries: DirectoryEntry[] }) {
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState<Filter>("all");
  const deferredQuery = useDeferredValue(query.trim());

  const { creators, demos } = useMemo(() => {
    const visible = entries.filter((e) => matches(e, deferredQuery, platform));
    return { creators: visible.filter((e) => !e.isDemo), demos: visible.filter((e) => e.isDemo) };
  }, [entries, deferredQuery, platform]);

  const listed = entries.filter((e) => !e.isDemo).length;
  const filtering = Boolean(deferredQuery) || platform !== "all";

  return (
    <div className="grid gap-10">
      <div className="grid gap-4 border-y border-ink py-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <label className="grid gap-1.5">
          <span className="sr-only">Search creators</span>
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, niche or location"
            autoComplete="off"
            className="h-11"
          />
        </label>
        <Segmented<Filter>
          label="Platform"
          size="sm"
          value={platform}
          onValueChange={setPlatform}
          options={[
            { value: "all", label: "All" },
            ...PLATFORM_KEYS.map((key) => ({
              value: key,
              label: (
                <span className="inline-flex items-center gap-1.5">
                  <PlatformMark platform={key} className="size-3.5" />
                  {PLATFORMS[key].name}
                </span>
              ),
            })),
          ]}
        />
      </div>

      <p role="status" aria-live="polite" className="text-sm text-muted">
        {filtering
          ? `${creators.length} ${creators.length === 1 ? "creator" : "creators"} match${creators.length === 1 ? "es" : ""}`
          : `${listed} ${listed === 1 ? "creator" : "creators"} listed`}
        {demos.length > 0 ? ` · ${demos.length} demo ${demos.length === 1 ? "profile" : "profiles"}` : ""}
      </p>

      {creators.length > 0 ? (
        <ul className="grid gap-px border border-ink bg-ink sm:grid-cols-2 xl:grid-cols-3">
          {creators.map((entry) => (
            <CreatorCard key={entry.username} entry={entry} />
          ))}
        </ul>
      ) : (
        <div className="grid gap-2 border border-dashed border-ink/40 p-8">
          <p className="font-semibold">{filtering ? "No creators match." : "No creators are listed yet."}</p>
          <p className="max-w-prose text-sm leading-relaxed text-muted">
            {filtering
              ? "Try a different word or platform."
              : "Creators appear here only when they choose to from their studio. Kits are still public at their own links."}
          </p>
        </div>
      )}

      {demos.length > 0 ? (
        <section aria-labelledby="demo-title" className="grid gap-5">
          <div className="grid gap-1.5">
            <h2 id="demo-title" className="text-lg font-semibold">
              Demo profiles
            </h2>
            <p className="max-w-prose text-sm leading-relaxed text-muted">
              Fictional creators with illustrative numbers, so you can see what a kit looks like. They don&apos;t describe real
              people or brand deals.
            </p>
          </div>
          <ul className="grid gap-px border border-ink bg-ink sm:grid-cols-2 xl:grid-cols-3">
            {demos.map((entry) => (
              <CreatorCard key={entry.username} entry={entry} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function CreatorCard({ entry }: { entry: DirectoryEntry }) {
  return (
    <li className="bg-paper">
      <Link
        href={kitPath(entry.username)}
        className="group grid h-full content-start gap-5 p-5 transition-colors hover:bg-paper-bright focus-visible:bg-paper-bright sm:p-6"
      >
        <div className="flex items-start gap-4">
          {entry.avatar ? (
            <Image
              src={entry.avatar.url}
              alt=""
              width={entry.avatar.width || 112}
              height={entry.avatar.height || 112}
              sizes="56px"
              className="size-14 shrink-0 object-cover"
            />
          ) : (
            <span aria-hidden className="grid size-14 shrink-0 place-items-center bg-ink font-mono text-sm text-paper">
              {initials(entry.displayName) || "·"}
            </span>
          )}
          <div className="grid min-w-0 gap-1">
            <p className="flex flex-wrap items-center gap-2">
              <span className="truncate text-lg font-semibold leading-tight">{entry.displayName}</span>
              {entry.isDemo ? (
                <span className="border border-ink px-1.5 py-0.5 font-mono text-[0.625rem] uppercase tracking-wider">Demo</span>
              ) : null}
            </p>
            <p className="truncate font-mono text-[0.75rem] text-muted">@{entry.username}</p>
          </div>
          <ArrowUpRight aria-hidden className="ml-auto size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
        </div>

        {entry.headline ? <p className="line-clamp-2 text-[0.9375rem] leading-snug">{entry.headline}</p> : null}

        {entry.location || entry.categories.length > 0 ? (
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-[0.8125rem] text-muted">
            {entry.location ? <span>{entry.location}</span> : null}
            {entry.categories.slice(0, 3).map((c) => (
              <span key={c}>{c}</span>
            ))}
          </p>
        ) : null}

        <div className="mt-auto grid gap-2 border-t border-ink/15 pt-4">
          <ul className="flex flex-wrap gap-x-4 gap-y-2" aria-label="Platforms">
            {entry.platforms.map((p) => (
              <li key={p.key} className="inline-flex items-center gap-1.5 text-[0.8125rem]">
                <PlatformMark platform={p.key} className="size-3.5" title={PLATFORMS[p.key].name} />
                {p.followers !== null ? (
                  <span className="font-mono">
                    {formatCount(p.followers)}
                    <span className="sr-only"> followers on {PLATFORMS[p.key].name}</span>
                  </span>
                ) : (
                  <span className="sr-only">{PLATFORMS[p.key].name}</span>
                )}
              </li>
            ))}
          </ul>
          {entry.brands > 0 ? (
            <p className="text-[0.8125rem] text-muted">
              Lists collaborations with {entry.brands} {entry.brands === 1 ? "brand" : "brands"}
            </p>
          ) : null}
        </div>
      </Link>
    </li>
  );
}
