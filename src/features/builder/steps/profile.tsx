"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, PlatformMark } from "@/components/icons";
import { SwitchRow } from "@/components/ui/controls";
import { Field } from "@/components/ui/field";
import { AffixInput, Input, Textarea } from "@/components/ui/input";
import { LIMITS } from "@/features/draft/types";
import { parseHandle } from "@/features/platforms/handles";
import { PLATFORMS } from "@/features/platforms/registry";
import type { PlatformKey } from "@/features/platforms/types";
import { checkUsername } from "@/features/publish/actions";
import { cn } from "@/lib/cn";
import { SITE } from "@/lib/site";
import { suggestUsername, validateUsername } from "@/lib/usernames";
import { ChipsInput } from "../chips-input";
import { ImageUpload } from "../image-upload";
import { useBuilder, useBuilderMode } from "../store";
import { StepSection, useIssue } from "../ui";

const TOPICS = [
  "Tech", "Design", "Beauty", "Fashion", "Food", "Travel", "Fitness", "Gaming", "Finance", "Education",
  "Parenting", "Lifestyle", "Business", "Music", "Comedy", "Sports", "Health", "Home", "Photography", "Cars",
] as const;

const LANGUAGES = ["English", "Hindi", "Spanish", "Arabic", "Portuguese", "French", "German", "Indonesian", "Urdu", "Bengali", "Swahili", "Japanese"] as const;

const siteHost = SITE.url.replace(/^https?:\/\//, "");

export function ProfileStep() {
  const profile = useBuilder((s) => s.draft.profile);
  const platforms = useBuilder((s) => s.draft.platforms);
  const patch = useBuilder((s) => s.patchProfile);

  const nameError = useIssue("profile.displayName");
  const headlineError = useIssue("profile.headline");
  const bioError = useIssue("profile.bio");
  const emailError = useIssue("profile.contactEmail");
  const websiteError = useIssue("profile.websiteUrl");

  return (
    <div className="grid gap-12">
      <StepSection marker="01" title="You" description="How brands will address you.">
        <div className="grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start sm:gap-8">
          <ImageUpload
            label="Photo"
            hint="Optional. A clear headshot works best."
            kind="AVATAR"
            shape="square"
            value={profile.avatar}
            onChange={(avatar) => patch({ avatar })}
          />
          <div className="grid gap-5">
            <Field label="Name" hint="Your name or your creator name." error={nameError}>
              <Input
                value={profile.displayName}
                onChange={(e) => patch({ displayName: e.target.value })}
                maxLength={LIMITS.displayName}
                autoComplete="name"
                placeholder="Noor Rahman"
              />
            </Field>
            <Field label="Headline" optional hint="One line on what you make and for whom." error={headlineError}>
              <Input
                value={profile.headline}
                onChange={(e) => patch({ headline: e.target.value })}
                maxLength={LIMITS.headline}
                placeholder="Illustrator turning everyday rituals into tiny stories"
              />
            </Field>
          </div>
        </div>
        <Field label="Bio" optional hint="A short paragraph for brand teams. What's your audience like, and what do you do best?" error={bioError}>
          <Textarea
            value={profile.bio}
            onChange={(e) => patch({ bio: e.target.value })}
            maxLength={LIMITS.bio}
            rows={4}
          />
        </Field>
        <Field label="Based in" optional>
          <Input
            value={profile.location}
            onChange={(e) => patch({ location: e.target.value })}
            maxLength={LIMITS.location}
            autoComplete="address-level2"
            placeholder="Dubai, UAE"
          />
        </Field>
      </StepSection>

      <UsernameSection />

      <HandlesSection platforms={platforms} />

      <StepSection marker="04" title="How brands reach you" description="Shown on your kit. Your sign-in email is separate and never shown.">
        <Field label="Business email" optional hint="Brands write to this address. Leave empty to hide the email button." error={emailError}>
          <Input
            type="email"
            value={profile.contactEmail}
            onChange={(e) => patch({ contactEmail: e.target.value })}
            autoComplete="email"
            placeholder="hello@yourstudio.com"
            maxLength={254}
          />
        </Field>
        <Field label="Website" optional error={websiteError}>
          <Input
            type="url"
            value={profile.websiteUrl}
            onChange={(e) => patch({ websiteUrl: e.target.value })}
            placeholder="https://yourstudio.com"
            maxLength={2048}
            inputMode="url"
          />
        </Field>
        {platforms.includes("x") ? (
          <SwitchRow
            id="x-dm"
            label="Show “Message on X”"
            description="Adds a button that opens your X profile, where brands can send you a direct message."
            checked={profile.xDmEnabled}
            onCheckedChange={(xDmEnabled) => patch({ xDmEnabled })}
          />
        ) : null}
      </StepSection>

      <StepSection marker="05" title="Topics and languages" description="Helps brands see fit at a glance.">
        <ChipsInput
          label="Topics"
          values={profile.categories}
          onChange={(categories) => patch({ categories })}
          max={LIMITS.categories}
          maxLength={LIMITS.categoryLength}
          suggestions={TOPICS}
          placeholder="Type a topic and press Enter"
        />
        <ChipsInput
          label="Languages you create in"
          values={profile.languages}
          onChange={(languages) => patch({ languages })}
          max={LIMITS.languages}
          maxLength={LIMITS.categoryLength}
          suggestions={LANGUAGES}
          placeholder="Type a language and press Enter"
        />
      </StepSection>
    </div>
  );
}

/** A server answer for one specific username; stale answers are simply ignored. */
type Availability = { username: string; ok: true } | { username: string; ok: false; message: string } | null;

function UsernameSection() {
  const mode = useBuilderMode();
  const username = useBuilder((s) => s.draft.profile.username);
  const accounts = useBuilder((s) => s.draft.accounts);
  const platforms = useBuilder((s) => s.draft.platforms);
  const displayName = useBuilder((s) => s.draft.profile.displayName);
  const patch = useBuilder((s) => s.patchProfile);
  const issue = useIssue("profile.username");
  const [answer, setAnswer] = useState<Availability>(null);

  const local = username ? validateUsername(username) : null;
  const localError = local && !local.ok ? local.error : null;
  const candidate = local?.ok ? local.username : null;

  useEffect(() => {
    if (mode !== "create" || !candidate) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      checkUsername(candidate)
        .then((r) => {
          if (!cancelled) setAnswer(r.ok ? { username: candidate, ok: true } : { username: candidate, ok: false, message: r.error });
        })
        .catch(() => {});
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mode, candidate]);

  const current = answer && answer.username === candidate ? answer : null;
  const availability: { state: "idle" } | { state: "checking" } | { state: "ok" } | { state: "taken"; message: string } = !candidate
    ? { state: "idle" }
    : !current
      ? { state: "checking" }
      : current.ok
        ? { state: "ok" }
        : { state: "taken", message: current.message };

  const suggestion = (() => {
    if (username) return "";
    for (const p of platforms) {
      const parsed = parseHandle(p, accounts[p]?.handle ?? "");
      if (parsed.ok) {
        const s = suggestUsername(parsed.handle);
        if (s && validateUsername(s).ok) return s;
      }
    }
    const fromName = suggestUsername(displayName.replace(/\s+/g, "."));
    return fromName && validateUsername(fromName).ok ? fromName : "";
  })();

  if (mode === "edit") {
    return (
      <StepSection marker="02" title="Your link" description="The address you share with brands.">
        <p className="font-mono text-[0.9375rem]">
          {siteHost}/@{username}
        </p>
        <p className="text-[0.8125rem] text-muted">
          To change your username, use <Link href="/studio#settings" className="link-quiet">studio settings</Link>. Your old link keeps
          redirecting for 90 days.
        </p>
      </StepSection>
    );
  }

  const status =
    localError ? null : availability.state === "checking" ? (
      <span className="text-muted">Checking…</span>
    ) : availability.state === "ok" && local?.ok ? (
      <span className="inline-flex items-center gap-1 font-medium text-good">
        <Check className="size-3.5" /> Available
      </span>
    ) : null;
  const error = localError ?? (availability.state === "taken" ? availability.message : undefined) ?? issue;

  return (
    <StepSection marker="02" title="Your link" description="This is the address you'll put in your bio. Choose it carefully; you can change it later.">
      <Field
        label="Username"
        hint={
          <>
            Letters, numbers, dots, dashes or underscores. Your kit also gets a page per platform, like {siteHost}/x/
            {username || "you"}.
          </>
        }
        error={error}
      >
        <AffixInput
          prefix={`${siteHost}/@`}
          value={username}
          onChange={(e) => patch({ username: e.target.value.replace(/^@+/, "").toLowerCase() })}
          maxLength={30}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="yourname"
        />
      </Field>
      <div className="flex min-h-5 flex-wrap items-center gap-3 text-[0.8125rem]" aria-live="polite">
        {status}
        {suggestion ? (
          <button type="button" className="link-quiet" onClick={() => patch({ username: suggestion })}>
            Use “{suggestion}”
          </button>
        ) : null}
      </div>
    </StepSection>
  );
}

function HandlesSection({ platforms }: { platforms: PlatformKey[] }) {
  const accounts = useBuilder((s) => s.draft.accounts);
  const patchAccount = useBuilder((s) => s.patchAccount);

  return (
    <StepSection
      marker="03"
      title="Your accounts"
      description="Paste your handle or a link to your profile. We'll link to it from your kit."
    >
      {platforms.length === 0 ? (
        <p className="text-sm text-muted">Choose your platforms first.</p>
      ) : (
        <div className="grid gap-8">
          {platforms.map((key) => (
            <HandleFields key={key} platform={key} account={accounts[key]} onChange={(p) => patchAccount(key, p)} />
          ))}
        </div>
      )}
    </StepSection>
  );
}

function HandleFields({
  platform,
  account,
  onChange,
}: {
  platform: PlatformKey;
  account: { handle: string; intro: string } | undefined;
  onChange: (patch: { handle?: string; intro?: string }) => void;
}) {
  const def = PLATFORMS[platform];
  const handleIssue = useIssue(`accounts.${platform}.handle`);
  const introIssue = useIssue(`accounts.${platform}.intro`);
  const handle = account?.handle ?? "";
  const parsed = handle ? parseHandle(platform, handle) : null;
  const liveError = parsed && !parsed.ok && handle.length > 2 ? parsed.error : undefined;

  return (
    <div className="grid gap-4 border-l-2 border-ink pl-4">
      <p className="flex items-center gap-2 font-semibold">
        <PlatformMark platform={platform} className="size-4" />
        {def.longName}
      </p>
      <Field label={`${def.name} handle`} hideLabel error={liveError ?? handleIssue}>
        <AffixInput
          prefix={def.handlePrefix || undefined}
          value={handle}
          onChange={(e) => onChange({ handle: e.target.value })}
          placeholder={def.handlePrefix ? def.handlePlaceholder : `${def.handlePlaceholder} or profile link`}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={400}
        />
      </Field>
      {parsed?.ok && parsed.handle !== handle.replace(/^@+/, "") ? (
        <p className="-mt-2 text-[0.8125rem] text-muted">
          We&apos;ll use <span className="font-mono text-ink">{def.handlePrefix}{parsed.handle}</span>
        </p>
      ) : null}
      <Field label={`About your ${def.name} audience`} optional error={introIssue}>
        <Textarea
          rows={2}
          value={account?.intro ?? ""}
          onChange={(e) => onChange({ intro: e.target.value })}
          maxLength={LIMITS.intro}
          placeholder={introPlaceholder(platform)}
          className={cn("min-h-16")}
        />
      </Field>
    </div>
  );
}

function introPlaceholder(platform: PlatformKey): string {
  switch (platform) {
    case "x":
      return "Threads on product design that get bookmarked and quoted.";
    case "instagram":
      return "Carousels and reels for people who love slow mornings.";
    case "linkedin":
      return "Weekly posts read by design and product leaders.";
    case "tiktok":
      return "Short, funny explainers with a loyal Gen Z following.";
    case "facebook":
      return "A community page for home cooks across the Gulf.";
    case "youtube":
      return "Long-form reviews of budget tech, watched start to finish.";
  }
}
