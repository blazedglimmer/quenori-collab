"use client";

import { useId, useState } from "react";
import { ChevronDown, ChevronUp, InfoIcon, PencilIcon, PlatformMark, Plus, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Checkbox, Switch } from "@/components/ui/controls";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import {
  DISCLOSURE_KEYS,
  DISCLOSURES,
  emptyCollaboration,
  emptyPost,
  LIMITS,
  type DisclosureKey,
  type DraftCollaboration,
  type DraftPost,
} from "@/features/draft/types";
import { formatLabel, PLATFORMS } from "@/features/platforms/registry";
import { PLATFORM_KEYS, type PlatformKey } from "@/features/platforms/types";
import { cn } from "@/lib/cn";
import { CurrencySelect } from "../currency-select";
import { ImageUpload } from "../image-upload";
import { NumberInput } from "../number-input";
import { useBuilder } from "../store";
import { IssueList, Notice, useIssue, useIssuesUnder } from "../ui";

const POST_URL_EXAMPLE: Record<PlatformKey, string> = {
  x: "https://x.com/you/status/…",
  instagram: "https://www.instagram.com/p/…",
  linkedin: "https://www.linkedin.com/posts/…",
  tiktok: "https://www.tiktok.com/@you/video/…",
  facebook: "https://www.facebook.com/…",
  youtube: "https://www.youtube.com/watch?v=…",
};

const POST_NUMBERS = [
  ["views", "Views"],
  ["likes", "Likes"],
  ["comments", "Comments"],
  ["shares", "Shares"],
  ["saves", "Saves"],
] as const;

function monthLabel(month: string): string | null {
  if (!/^\d{4}-\d{2}$/.test(month)) return null;
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, 1)).toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function CollaborationsStep() {
  const collaborations = useBuilder((s) => s.draft.collaborations);
  const platforms = useBuilder((s) => s.draft.platforms);
  const setCollaborations = useBuilder((s) => s.setCollaborations);
  const [openId, setOpenId] = useState<string | null>(null);
  const listIssues = useIssuesUnder("collaborations").filter((i) => i.path === "collaborations");
  const full = collaborations.length >= LIMITS.collaborations;

  const add = () => {
    const platform = platforms[0] ?? "instagram";
    const created = emptyCollaboration(platform, PLATFORMS[platform].formats[0]!.key);
    setCollaborations((list) => [created, ...list]);
    setOpenId(created.id);
  };

  const move = (id: string, dir: -1 | 1) =>
    setCollaborations((list) => {
      const i = list.findIndex((c) => c.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });

  const remove = (id: string) => {
    setCollaborations((list) => list.filter((c) => c.id !== id));
    if (openId === id) setOpenId(null);
  };

  return (
    <div className="grid gap-8">
      <Notice icon={<InfoIcon />}>
        Listing a brand says you worked together, in your words. It never suggests the brand endorses you, and your kit says
        so. Only upload logos and images you&apos;re allowed to use.
      </Notice>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {collaborations.length === 0
            ? "No collaborations yet."
            : `${collaborations.length} ${collaborations.length === 1 ? "collaboration" : "collaborations"} · shown newest first on your kit`}
        </p>
        <Button variant="primary" size="sm" onClick={add} disabled={full}>
          <Plus />
          Add a collaboration
        </Button>
      </div>
      <IssueList issues={listIssues} />

      {collaborations.length > 0 ? (
        <ol className="grid gap-3">
          {collaborations.map((c, i) => (
            <CollaborationItem
              key={c.id}
              collaboration={c}
              open={openId === c.id}
              onToggle={() => setOpenId(openId === c.id ? null : c.id)}
              onMove={(dir) => move(c.id, dir)}
              onRemove={() => remove(c.id)}
              first={i === 0}
              last={i === collaborations.length - 1}
              platforms={platforms}
            />
          ))}
        </ol>
      ) : (
        <div className="grid justify-items-start gap-2 border border-dashed border-ink/40 bg-paper-bright p-6">
          <p className="font-semibold">Show brands the work, not just the logos.</p>
          <p className="max-w-prose text-sm text-muted">
            Add a partnership with links to the posts and the results they got. Skip this step if you&apos;re just starting out:
            your audience is your portfolio.
          </p>
        </div>
      )}
    </div>
  );
}

function CollaborationItem({
  collaboration: c,
  open,
  onToggle,
  onMove,
  onRemove,
  first,
  last,
  platforms,
}: {
  collaboration: DraftCollaboration;
  open: boolean;
  onToggle: () => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  first: boolean;
  last: boolean;
  platforms: PlatformKey[];
}) {
  const issues = useIssuesUnder(`collaborations.${c.id}`);
  const editorId = useId();
  const name = c.brandName.trim() || "Untitled collaboration";
  const posts = c.posts.filter((p) => p.url.trim()).length;
  const month = monthLabel(c.campaignMonth);

  return (
    <li className={cn("border bg-paper-bright", issues.length ? "border-bad/70" : "border-ink/25", open && "border-ink")}>
      <div className="flex items-center gap-3 p-3 sm:p-4">
        <span className="grid size-11 shrink-0 place-items-center overflow-hidden border border-ink/15 bg-paper">
          {c.brandLogo ? (
            // eslint-disable-next-line @next/next/no-img-element -- private draft media
            <img src={c.brandLogo.url} alt="" className="size-full object-contain p-1" />
          ) : (
            <span className="font-mono text-sm font-semibold text-muted">{name.slice(0, 2).toUpperCase()}</span>
          )}
        </span>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={editorId}
          className="grid min-w-0 flex-1 gap-0.5 text-left"
        >
          <span className="truncate font-semibold">{name}</span>
          <span className="flex flex-wrap items-center gap-x-2 text-[0.8125rem] text-muted">
            <PlatformMark platform={c.platform} className="size-3.5" />
            {formatLabel(c.platform, c.format)} · {DISCLOSURES[c.disclosure].short}
            {month ? ` · ${month}` : null}
            {posts ? ` · ${posts} ${posts === 1 ? "post" : "posts"}` : null}
            {issues.length ? <span className="font-semibold text-bad">· Needs attention</span> : null}
          </span>
        </button>
        <div className="flex shrink-0 items-center">
          <Button variant="ghost" size="icon-sm" onClick={() => onMove(-1)} disabled={first} aria-label={`Move ${name} up`}>
            <ChevronUp />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={() => onMove(1)} disabled={last} aria-label={`Move ${name} down`}>
            <ChevronDown />
          </Button>
          <Button variant={open ? "outline" : "ghost"} size="sm" onClick={onToggle} aria-label={open ? `Close ${name}` : `Edit ${name}`}>
            <PencilIcon />
            <span className="hidden sm:inline">{open ? "Done" : "Edit"}</span>
          </Button>
        </div>
      </div>
      {open ? (
        <div id={editorId} className="border-t border-ink/15 p-4 sm:p-6">
          <CollaborationEditor collaboration={c} platforms={platforms} onRemove={onRemove} />
        </div>
      ) : null}
    </li>
  );
}

function CollaborationEditor({
  collaboration: c,
  platforms,
  onRemove,
}: {
  collaboration: DraftCollaboration;
  platforms: PlatformKey[];
  onRemove: () => void;
}) {
  const setCollaborations = useBuilder((s) => s.setCollaborations);
  const base = `collaborations.${c.id}`;
  const errors = {
    brandName: useIssue(`${base}.brandName`),
    brandWebsite: useIssue(`${base}.brandWebsite`),
    format: useIssue(`${base}.format`),
    title: useIssue(`${base}.title`),
    description: useIssue(`${base}.description`),
    campaignMonth: useIssue(`${base}.campaignMonth`),
    feeAmount: useIssue(`${base}.feeAmount`),
    feeCurrency: useIssue(`${base}.feeCurrency`),
    posts: useIssue(`${base}.posts`),
  };
  const feeSwitchId = useId();

  const patch = (p: Partial<DraftCollaboration>) =>
    setCollaborations((list) => list.map((x) => (x.id === c.id ? { ...x, ...p } : x)));

  const setPlatform = (platform: PlatformKey) => {
    const formats = PLATFORMS[platform].formats;
    patch({ platform, format: formats.some((f) => f.key === c.format) ? c.format : formats[0]!.key });
  };

  const patchPost = (id: string, p: Partial<DraftPost>) => patch({ posts: c.posts.map((post) => (post.id === id ? { ...post, ...p } : post)) });

  // Selected platforms first, then the rest.
  const platformOptions = [...platforms, ...PLATFORM_KEYS.filter((p) => !platforms.includes(p))];

  return (
    <div className="grid gap-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Brand" error={errors.brandName}>
          <Input value={c.brandName} maxLength={LIMITS.brandName} placeholder="Brand name" onChange={(e) => patch({ brandName: e.target.value })} />
        </Field>
        <Field label="Brand website" optional error={errors.brandWebsite}>
          <Input
            type="url"
            inputMode="url"
            value={c.brandWebsite}
            placeholder="https://brand.com"
            onChange={(e) => patch({ brandWebsite: e.target.value })}
          />
        </Field>
        <ImageUpload
          label="Brand logo"
          hint="Optional. Square works best."
          kind="BRAND_LOGO"
          value={c.brandLogo}
          onChange={(brandLogo) => patch({ brandLogo })}
          className="sm:col-span-2"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Platform">
          <NativeSelect value={c.platform} onChange={(e) => setPlatform(e.target.value as PlatformKey)}>
            {platformOptions.map((p) => (
              <option key={p} value={p}>
                {PLATFORMS[p].name}
                {platforms.includes(p) ? "" : " (not on your kit)"}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="What you made" error={errors.format}>
          <NativeSelect value={c.format} onChange={(e) => patch({ format: e.target.value })}>
            {PLATFORMS[c.platform].formats.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Disclosure" hint="How the partnership was disclosed to your audience.">
          <NativeSelect value={c.disclosure} onChange={(e) => patch({ disclosure: e.target.value as DisclosureKey })}>
            {DISCLOSURE_KEYS.map((d) => (
              <option key={d} value={d}>
                {DISCLOSURES[d].label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Month" optional error={errors.campaignMonth}>
          <Input type="month" value={c.campaignMonth} onChange={(e) => patch({ campaignMonth: e.target.value })} />
        </Field>
        <Field label="Campaign title" optional error={errors.title} className="sm:col-span-2">
          <Input value={c.title} maxLength={LIMITS.collabTitle} placeholder="Spring launch" onChange={(e) => patch({ title: e.target.value })} />
        </Field>
        <Field
          label="What you did"
          optional
          hint="The brief, your idea, and anything the brand said about the results."
          error={errors.description}
          className="sm:col-span-2"
        >
          <Textarea
            value={c.description}
            maxLength={LIMITS.collabDescription}
            rows={3}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </Field>
      </div>

      <section className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid gap-0.5">
            <h3 className="font-semibold">Posts</h3>
            <p className="text-[0.8125rem] text-muted">Link the posts and add the results they got.</p>
          </div>
          <Button
            variant="quiet"
            size="xs"
            disabled={c.posts.length >= LIMITS.postsPerCollaboration}
            onClick={() => patch({ posts: [...c.posts, emptyPost()] })}
          >
            <Plus />
            Add a post
          </Button>
        </div>
        {errors.posts ? (
          <p role="alert" className="text-[0.8125rem] font-medium text-bad">
            {errors.posts}
          </p>
        ) : null}
        <ol className="grid gap-4">
          {c.posts.map((post, i) => (
            <PostEditor
              key={post.id}
              index={i}
              post={post}
              platform={c.platform}
              base={`${base}.posts.${post.id}`}
              onChange={(p) => patchPost(post.id, p)}
              onRemove={() => patch({ posts: c.posts.filter((x) => x.id !== post.id) })}
            />
          ))}
        </ol>
      </section>

      <section className="grid gap-4 border-t border-ink/15 pt-6">
        <div className="grid gap-0.5">
          <h3 className="font-semibold">Fee</h3>
          <p className="text-[0.8125rem] text-muted">Optional and private unless you choose to show it.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount" optional error={errors.feeAmount}>
            <NumberInput value={c.feeAmount} onValueChange={(feeAmount) => patch({ feeAmount })} placeholder="—" />
          </Field>
          <Field label="Currency" error={errors.feeCurrency}>
            <CurrencySelect value={c.feeCurrency} onCurrencyChange={(feeCurrency) => patch({ feeCurrency })} />
          </Field>
        </div>
        <div className="flex items-start justify-between gap-6">
          <label htmlFor={feeSwitchId} className="grid cursor-pointer gap-0.5">
            <span className="text-sm font-semibold">Show the fee on my kit</span>
            <span className="text-[0.8125rem] text-muted">Off by default. Brands see it next to this collaboration.</span>
          </label>
          <Switch id={feeSwitchId} checked={c.feePublic} onCheckedChange={(feePublic) => patch({ feePublic })} />
        </div>
      </section>

      <div className="flex justify-end border-t border-ink/15 pt-4">
        <Button variant="danger" size="sm" onClick={onRemove}>
          <TrashIcon />
          Remove collaboration
        </Button>
      </div>
    </div>
  );
}

function PostEditor({
  index,
  post,
  platform,
  base,
  onChange,
  onRemove,
}: {
  index: number;
  post: DraftPost;
  platform: PlatformKey;
  base: string;
  onChange: (patch: Partial<DraftPost>) => void;
  onRemove: () => void;
}) {
  const urlError = useIssue(`${base}.url`);
  const numbersError = useIssue(`${base}.numbers`);
  const rateError = useIssue(`${base}.engagementRate`);
  const removedId = useId();

  return (
    <li className="grid gap-4 border border-ink/15 bg-paper p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow text-muted">Post {String(index + 1).padStart(2, "0")}</p>
        <Button variant="ghost" size="xs" onClick={onRemove}>
          <TrashIcon />
          Remove post
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Field label="Link" error={urlError}>
          <Input
            type="url"
            inputMode="url"
            value={post.url}
            placeholder={POST_URL_EXAMPLE[platform]}
            onChange={(e) => onChange({ url: e.target.value })}
          />
        </Field>
        <Field label="Label" optional>
          <Input value={post.label} maxLength={LIMITS.postLabel} placeholder="Launch Reel" onChange={(e) => onChange({ label: e.target.value })} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {POST_NUMBERS.map(([key, label]) => (
          <Field key={key} label={label} optional>
            <NumberInput value={post[key]} onValueChange={(v) => onChange({ [key]: v } as Pick<DraftPost, typeof key>)} placeholder="—" />
          </Field>
        ))}
        <Field label="Eng. rate" optional error={rateError}>
          <NumberInput value={post.engagementRate} onValueChange={(engagementRate) => onChange({ engagementRate })} suffix="%" placeholder="—" />
        </Field>
      </div>
      {numbersError ? (
        <p role="alert" className="text-[0.8125rem] font-medium text-bad">
          {numbersError}
        </p>
      ) : null}
      <ImageUpload
        label="Cover image"
        hint="Optional. A still from the post."
        kind="CAMPAIGN_MEDIA"
        value={post.media}
        onChange={(media) => onChange({ media })}
        shape="wide"
      />
      <div className="flex items-start gap-3">
        <Checkbox id={removedId} checked={post.removed} onCheckedChange={(v) => onChange({ removed: v === true })} className="mt-0.5" />
        <label htmlFor={removedId} className="grid cursor-pointer gap-0.5">
          <span className="text-sm font-semibold">This post was removed or made private</span>
          <span className="text-[0.8125rem] text-muted">It stays in your history with its results, without a link.</span>
        </label>
      </div>
    </li>
  );
}
