import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Wordmark } from "@/components/site/wordmark";
import { BuilderShell } from "@/features/builder/shell";
import { BuilderProvider, editStorageKey } from "@/features/builder/store";
import { displayKitUrl } from "@/lib/site";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { draftFromCreator } from "@/server/kits/to-draft";
import { kitInclude } from "@/server/kits/load";
import { requireSession } from "@/server/session";

export const metadata: Metadata = {
  title: { default: "Edit your kit", template: "%s · Edit your kit" },
  robots: { index: false, follow: false },
};

export const maxDuration = 60;

export default function EditLayout({ children }: LayoutProps<"/studio/edit">) {
  return (
    <Suspense fallback={<EditorLoading />}>
      <Editor>{children}</Editor>
    </Suspense>
  );
}

/** Loads the signed-in creator's saved kit; the session decides whose, never the URL. */
async function Editor({ children }: { children: ReactNode }) {
  const session = await requireSession("/studio/edit");
  if (!session.creator) redirect("/create");
  if (session.deletedAt || session.creator.deletedAt) redirect("/studio");

  const creator = await db.creator.findUnique({ where: { id: session.creator.id }, include: kitInclude });
  if (!creator || creator.userId !== session.userId) redirect("/studio");

  return (
    <BuilderProvider
      mode="edit"
      storageKey={editStorageKey(creator.id)}
      serverDraft={draftFromCreator(creator)}
      features={{ ai: env.ai() !== null }}
    >
      <BuilderShell heading={<span className="font-mono text-[0.8125rem] text-muted">{displayKitUrl(creator.username)}</span>} />
      {children}
    </BuilderProvider>
  );
}

function EditorLoading() {
  return (
    <div className="min-h-dvh bg-paper">
      <header className="flex h-14 items-center border-b border-ink px-4 sm:px-6">
        <Wordmark />
      </header>
      <div aria-hidden className="mx-auto grid max-w-3xl gap-4 px-4 pt-12 sm:px-8">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 animate-pulse bg-ink/[0.06] motion-reduce:animate-none" />
        ))}
      </div>
      <p className="sr-only" role="status">
        Loading your kit…
      </p>
    </div>
  );
}
