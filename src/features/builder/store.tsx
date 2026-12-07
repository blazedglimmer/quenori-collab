"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createStore, useStore } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { autosaveDraft, restoreDraft } from "@/features/draft/actions";
import {
  emptyAnalytics,
  emptyDraft,
  emptyRateCard,
  type Draft,
  type DraftAccount,
  type DraftAnalytics,
  type DraftCollaboration,
  type DraftProfile,
  type DraftRateCard,
} from "@/features/draft/types";
import { parseDraft } from "@/features/draft/validate";
import type { PlatformKey } from "@/features/platforms/types";
import type { Appearance } from "@/features/portfolio/appearance";
import type { BuilderMode } from "./steps";

export interface BuilderState {
  draft: Draft;
  /** False until local storage (and, if needed, the server copy) has been read. */
  hydrated: boolean;
  /** Edit mode: the saved version this draft is based on. */
  baseUpdatedAt: string | null;
  /** Changes not yet saved (edit) or published (create). */
  dirty: boolean;

  replace(draft: Draft, opts?: { baseUpdatedAt?: string | null; dirty?: boolean }): void;
  setPlatforms(platforms: PlatformKey[]): void;
  patchProfile(patch: Partial<DraftProfile>): void;
  patchAccount(platform: PlatformKey, patch: Partial<DraftAccount>): void;
  /**
   * Changing numbers withdraws the creator's confirmation, so nothing they
   * haven't seen is ever published. Pass keepConfirmation for changes that
   * don't touch the numbers (evidence visibility, the confirmation itself).
   */
  updateAnalytics(platform: PlatformKey, recipe: (a: DraftAnalytics) => DraftAnalytics, opts?: { keepConfirmation?: boolean }): void;
  setCollaborations(recipe: (list: DraftCollaboration[]) => DraftCollaboration[]): void;
  patchPricing(patch: Partial<Pick<Draft["pricing"], "enabled" | "note">>): void;
  updateRateCard(platform: PlatformKey, recipe: (card: DraftRateCard) => DraftRateCard): void;
  patchAppearance(patch: Partial<Appearance>): void;
  markClean(baseUpdatedAt?: string | null): void;
}

type Persisted = Pick<BuilderState, "draft" | "baseUpdatedAt" | "dirty">;

function touch(draft: Draft): Draft {
  return { ...draft, updatedAt: new Date().toISOString() };
}

export function createBuilderStore(storageKey: string, initial?: Draft) {
  return createStore<BuilderState>()(
    persist(
      (set) => {
        const change = (recipe: (d: Draft) => Draft) => set((s) => ({ draft: touch(recipe(s.draft)), dirty: true }));
        return {
          draft: initial ?? emptyDraft(),
          hydrated: false,
          baseUpdatedAt: initial?.updatedAt ?? null,
          dirty: false,

          replace: (draft, opts) =>
            set((s) => ({
              draft,
              baseUpdatedAt: opts?.baseUpdatedAt === undefined ? s.baseUpdatedAt : opts.baseUpdatedAt,
              dirty: opts?.dirty ?? false,
            })),

          setPlatforms: (platforms) =>
            change((d) => {
              const unique = [...new Set(platforms)];
              // Keep data for deselected platforms in the draft so re-selecting restores it;
              // validation and publishing only use selected platforms.
              const accounts = { ...d.accounts };
              for (const p of unique) accounts[p] ??= { handle: "", intro: "" };
              return { ...d, platforms: unique, accounts };
            }),

          patchProfile: (patch) => change((d) => ({ ...d, profile: { ...d.profile, ...patch } })),

          patchAccount: (platform, patch) =>
            change((d) => ({
              ...d,
              accounts: { ...d.accounts, [platform]: { ...(d.accounts[platform] ?? { handle: "", intro: "" }), ...patch } },
            })),

          updateAnalytics: (platform, recipe, opts) =>
            change((d) => {
              const current = d.analytics[platform] ?? emptyAnalytics();
              let next = recipe(current);
              if (!opts?.keepConfirmation && next !== current && next.confirmed) {
                next = { ...next, confirmed: false, confirmedAt: null };
              }
              return { ...d, analytics: { ...d.analytics, [platform]: next } };
            }),

          setCollaborations: (recipe) => change((d) => ({ ...d, collaborations: recipe(d.collaborations) })),

          patchPricing: (patch) => change((d) => ({ ...d, pricing: { ...d.pricing, ...patch } })),

          updateRateCard: (platform, recipe) =>
            change((d) => ({
              ...d,
              pricing: {
                ...d.pricing,
                cards: { ...d.pricing.cards, [platform]: recipe(d.pricing.cards[platform] ?? emptyRateCard()) },
              },
            })),

          patchAppearance: (patch) => change((d) => ({ ...d, appearance: { ...d.appearance, ...patch } })),

          markClean: (baseUpdatedAt) =>
            set((s) => ({ dirty: false, baseUpdatedAt: baseUpdatedAt === undefined ? s.baseUpdatedAt : baseUpdatedAt })),
        };
      },
      {
        name: storageKey,
        version: 1,
        storage: createJSONStorage(() => localStorage),
        skipHydration: true,
        partialize: (s): Persisted => ({ draft: s.draft, baseUpdatedAt: s.baseUpdatedAt, dirty: s.dirty }),
        merge: (persisted, current) => {
          const p = (persisted ?? {}) as Partial<Persisted>;
          const draft = p.draft ? parseDraft(p.draft) : null;
          if (!draft) return current;
          return { ...current, draft, baseUpdatedAt: p.baseUpdatedAt ?? null, dirty: Boolean(p.dirty) };
        },
      },
    ),
  );
}

export type BuilderStore = ReturnType<typeof createBuilderStore>;

/** Server capabilities the builder adapts to (read from configuration, not the client). */
export interface BuilderFeatures {
  /** AI screenshot reading is configured (ANTHROPIC_API_KEY). */
  ai: boolean;
}

interface BuilderContextValue {
  store: BuilderStore;
  mode: BuilderMode;
  features: BuilderFeatures;
}

const BuilderContext = createContext<BuilderContextValue | null>(null);

export const CREATE_STORAGE_KEY = "quenori-collab:draft";
export const editStorageKey = (creatorId: string) => `quenori-collab:edit:${creatorId}`;

function hasContent(d: Draft): boolean {
  return d.platforms.length > 0 || Boolean(d.profile.displayName || d.profile.username) || d.collaborations.length > 0;
}

/**
 * Create mode: restores the browser draft, falling back to the server copy.
 * Edit mode: resumes unsaved local edits only when they're based on the
 * currently saved version; otherwise starts from what's live.
 */
export function BuilderProvider({
  mode,
  storageKey,
  serverDraft,
  features,
  children,
}: {
  mode: BuilderMode;
  storageKey: string;
  serverDraft?: Draft;
  features: BuilderFeatures;
  children: ReactNode;
}) {
  const [store] = useState(() => createBuilderStore(storageKey, serverDraft));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await store.persist.rehydrate();
      if (cancelled) return;
      const state = store.getState();
      if (mode === "edit" && serverDraft) {
        const resumable = state.dirty && state.baseUpdatedAt === serverDraft.updatedAt;
        if (!resumable) state.replace(serverDraft, { baseUpdatedAt: serverDraft.updatedAt, dirty: false });
      } else if (mode === "create" && !hasContent(state.draft)) {
        const fromServer = await restoreDraft().catch(() => null);
        if (!cancelled && fromServer && hasContent(fromServer)) state.replace(fromServer, { dirty: true });
      }
      if (!cancelled) store.setState({ hydrated: true });
    })();
    return () => {
      cancelled = true;
    };
  }, [store, mode, serverDraft]);

  // Create mode keeps a private server copy, a few seconds after the last change.
  useEffect(() => {
    if (mode !== "create") return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = store.subscribe((state, prev) => {
      if (!state.hydrated || state.draft === prev.draft || !hasContent(state.draft)) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        autosaveDraft(store.getState().draft).catch(() => {});
      }, 4000);
    });
    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, [store, mode]);

  const value = useMemo(() => ({ store, mode, features }), [store, mode, features]);
  return <BuilderContext.Provider value={value}>{children}</BuilderContext.Provider>;
}

function useBuilderContext(): BuilderContextValue {
  const ctx = useContext(BuilderContext);
  if (!ctx) throw new Error("useBuilder must be used inside <BuilderProvider>");
  return ctx;
}

export function useBuilder<T>(selector: (s: BuilderState) => T): T {
  return useStore(useBuilderContext().store, selector);
}

export function useBuilderStore(): BuilderStore {
  return useBuilderContext().store;
}

export function useBuilderMode(): BuilderMode {
  return useBuilderContext().mode;
}

export function useBuilderFeatures(): BuilderFeatures {
  return useBuilderContext().features;
}
