import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EDIT_STEPS, stepFromSegments } from "@/features/builder/steps";

export function generateStaticParams() {
  return EDIT_STEPS.map((s) => ({ step: s.slug ? [s.slug] : [] }));
}

export async function generateMetadata({ params }: PageProps<"/studio/edit/[[...step]]">): Promise<Metadata> {
  const step = stepFromSegments("edit", (await params).step);
  return { title: step?.slug ? step.label : "Platforms" };
}

/** Validates the step URL; reads `params` inside Suspense like the create builder. */
export default function EditStepPage({ params }: PageProps<"/studio/edit/[[...step]]">) {
  return (
    <Suspense fallback={null}>
      <StepGuard params={params} />
    </Suspense>
  );
}

async function StepGuard({ params }: Pick<PageProps<"/studio/edit/[[...step]]">, "params">) {
  if (!stepFromSegments("edit", (await params).step)) redirect("/studio/edit");
  return null;
}
