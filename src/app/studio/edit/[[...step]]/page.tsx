import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EDIT_STEPS, stepFromSegments } from "@/features/builder/steps";

export function generateStaticParams() {
  return EDIT_STEPS.map((s) => ({ step: s.slug ? [s.slug] : [] }));
}

export async function generateMetadata({ params }: PageProps<"/studio/edit/[[...step]]">): Promise<Metadata> {
  const step = stepFromSegments("edit", (await params).step);
  return { title: step?.slug ? step.label : "Platforms" };
}

export default async function EditStepPage({ params }: PageProps<"/studio/edit/[[...step]]">) {
  if (!stepFromSegments("edit", (await params).step)) redirect("/studio/edit");
  return null;
}
