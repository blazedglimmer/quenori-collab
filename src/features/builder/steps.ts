import type { DraftStepKey } from "@/features/draft/validate";

export type BuilderMode = "create" | "edit";

export type StepKey = Exclude<DraftStepKey, "publish"> | "publish" | "save";

export interface StepDef {
  key: StepKey;
  /** URL segment after the builder base; "" for the first step. */
  slug: string;
  label: string;
  title: string;
  description: string;
  optional?: boolean;
}

const SHARED: StepDef[] = [
  {
    key: "platforms",
    slug: "",
    label: "Platforms",
    title: "Where do you create?",
    description: "Pick the platforms brands should see. Each one gets its own page on your kit.",
  },
  {
    key: "profile",
    slug: "profile",
    label: "Profile",
    title: "Who brands are meeting",
    description: "Your name, your handles and the link you'll put in your bio.",
  },
  {
    key: "screenshots",
    slug: "screenshots",
    label: "Screenshots",
    title: "Bring your numbers",
    description:
      "Upload screenshots of your analytics and we'll read the numbers in your browser. They stay private unless you choose to show them.",
    optional: true,
  },
  {
    key: "analytics",
    slug: "analytics",
    label: "Confirm",
    title: "Check every number",
    description: "Nothing goes on your kit until you confirm it. Fix anything we misread, or type numbers in yourself.",
  },
  {
    key: "collaborations",
    slug: "collaborations",
    label: "Brand work",
    title: "Brands you've worked with",
    description: "Show partnerships with links to the posts and the results they got.",
    optional: true,
  },
  {
    key: "pricing",
    slug: "pricing",
    label: "Rates",
    title: "Your rates",
    description: "Optional. Show prices, list deliverables on request, or leave pricing off entirely.",
    optional: true,
  },
  {
    key: "appearance",
    slug: "appearance",
    label: "Look",
    title: "Make it yours",
    description: "Pick a theme, an accent and a headline face. Every combination keeps text readable.",
  },
  {
    key: "preview",
    slug: "preview",
    label: "Preview",
    title: "See it as brands will",
    description: "Check every page of your kit before it goes out.",
  },
];

export const CREATE_STEPS: StepDef[] = [
  ...SHARED,
  { key: "publish", slug: "publish", label: "Publish", title: "Publish your kit", description: "Confirm your email and your kit goes live." },
];

export const EDIT_STEPS: StepDef[] = [
  ...SHARED,
  { key: "save", slug: "save", label: "Save", title: "Save your changes", description: "Your live kit updates the moment you save." },
];

export function stepsFor(mode: BuilderMode): StepDef[] {
  return mode === "create" ? CREATE_STEPS : EDIT_STEPS;
}

export function builderBase(mode: BuilderMode): string {
  return mode === "create" ? "/create" : "/studio/edit";
}

export function stepHref(mode: BuilderMode, step: StepDef): string {
  const base = builderBase(mode);
  return step.slug ? `${base}/${step.slug}` : base;
}

export function stepFromSegments(mode: BuilderMode, segments: readonly string[] | undefined): StepDef | null {
  const slug = segments?.[0] ?? "";
  if (segments && segments.length > 1) return null;
  return stepsFor(mode).find((s) => s.slug === slug) ?? null;
}

/** Issues reported against "publish" belong to the final step in either mode. */
export function issueStep(mode: BuilderMode, step: DraftStepKey): StepKey {
  return step === "publish" && mode === "edit" ? "save" : step;
}
