import type { Metadata } from "next";
import { BuilderShell } from "@/features/builder/shell";
import { BuilderProvider, CREATE_STORAGE_KEY } from "@/features/builder/store";
import { env } from "@/server/env";

export const metadata: Metadata = {
  title: { default: "Create your media kit", template: "%s · Create your media kit" },
  description: "Build a free, professional creator media kit in minutes. No account needed until you publish.",
  alternates: { canonical: "/create" },
};

// Reading a screenshot with AI can take a while; give the action room.
export const maxDuration = 60;

/**
 * The guest builder. Static: everything specific to this person lives in their
 * browser (and a private, cookie-bound server copy), never in this HTML.
 */
export default function CreateLayout({ children }: LayoutProps<"/create">) {
  return (
    <BuilderProvider mode="create" storageKey={CREATE_STORAGE_KEY} features={{ ai: env.ai() !== null }}>
      <BuilderShell heading={<span className="text-sm font-semibold">New media kit</span>} />
      {children}
    </BuilderProvider>
  );
}
