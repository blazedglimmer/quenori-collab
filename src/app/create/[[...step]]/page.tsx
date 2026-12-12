import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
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

/**
 * The builder shell (in the layout) renders the step; this only validates the URL.
 * `params` is URL data, so it's read inside a Suspense boundary: the App Shell that
 * every step link shares stays free of it and step-to-step navigation is instant.
 */
export default function CreateStepPage({ params }: PageProps<"/create/[[...step]]">) {
  return (
    <Suspense fallback={null}>
      <StepGuard params={params} />
    </Suspense>
  );
}

async function StepGuard({ params }: Pick<PageProps<"/create/[[...step]]">, "params">) {
  if (!stepFromSegments("create", (await params).step)) redirect("/create");
  return null;
}
