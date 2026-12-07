import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CREATE_STEPS, stepFromSegments } from "@/features/builder/steps";

export function generateStaticParams() {
  return CREATE_STEPS.map((s) => ({ step: s.slug ? [s.slug] : [] }));
}

export async function generateMetadata({ params }: PageProps<"/create/[[...step]]">): Promise<Metadata> {
  const step = stepFromSegments("create", (await params).step);
  return {
    title: step && step.slug ? step.label : { absolute: "Create your media kit · Quenori Collab" },
    // Only the entry point is worth indexing.
    robots: step && !step.slug ? undefined : { index: false, follow: true },
  };
}

/** The builder shell (in the layout) renders the step; this only validates the URL. */
export default async function CreateStepPage({ params }: PageProps<"/create/[[...step]]">) {
  if (!stepFromSegments("create", (await params).step)) redirect("/create");
  return null;
}
