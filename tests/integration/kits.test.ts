// Integration tests against a real Postgres database. They call the same server
// actions and route handlers the app uses; cookies and headers come from a small
// stand-in for next/headers, where each "browser" is its own cookie jar.
//
// Skipped unless TEST_DATABASE_URL is set (see docs/SETUP.md). Everything in that
// database is deleted before and after the run.

import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as runCleanupRoute } from "@/app/api/cron/cleanup/route";
import { GET as getMediaRoute } from "@/app/api/media/[id]/route";
import { POST as postUploadRoute } from "@/app/api/uploads/route";
import { dismissReport, restoreKit, suspendKit } from "@/features/admin/actions";
import { autosaveDraft } from "@/features/draft/actions";
import { emptyAnalytics, emptyDraft, type Draft, type DraftImage } from "@/features/draft/types";
import { checkUsername, requestPublish, requestSignIn, verifyPublishCode, verifySignInCode } from "@/features/publish/actions";
import { submitReport } from "@/features/report/actions";
import { changeUsername, deleteAccount, saveKitAction, setDiscoverable, setPublished } from "@/features/studio/actions";
import { usernameKey } from "@/lib/usernames";
import { runCleanup } from "@/server/cleanup";
import { db, getDb } from "@/server/db";
import { getDirectory, getPublicKit, getSitemapEntries } from "@/server/kits/load";
import { checkUsernameAvailability } from "@/server/kits/username";
import { testDatabaseUrl } from "../support/test-db";

// ─── Request context ─────────────────────────────────────────────────────────

const request = vi.hoisted(() => {
  /** What next/navigation's redirect() throws, so tests can see where it pointed. */
  class RedirectSignal extends Error {
    constructor(readonly url: string) {
      super(`Redirected to ${url}`);
    }
  }
  return { jar: new Map<string, string>(), ip: "198.51.100.1", RedirectSignal };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = request.jar.get(name);
      return value === undefined ? undefined : { name, value };
    },
    getAll: () => [...request.jar].map(([name, value]) => ({ name, value })),
    has: (name: string) => request.jar.has(name),
    set: (name: string, value: string) => {
      request.jar.set(name, value);
    },
    delete: (name: string) => {
      request.jar.delete(name);
    },
  }),
  headers: async () => new Headers({ "x-forwarded-for": request.ip, "user-agent": "Mozilla/5.0 (integration test)" }),
}));

vi.mock("next/cache", () => {
  const noop = () => {};
  return { cacheLife: noop, cacheTag: noop, updateTag: noop, revalidateTag: noop, revalidatePath: noop, refresh: noop };
});

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new request.RedirectSignal(url);
  },
  notFound: () => {
    throw new Error("notFound()");
  },
}));

// ─── Environment ─────────────────────────────────────────────────────────────

const TEST_DB = testDatabaseUrl();
const STORAGE_DIR = path.join(os.tmpdir(), `quenori-collab-test-${process.pid}`);
const CRON_SECRET = "integration-test-cron-secret";
const MODERATOR = "moderator@test.invalid";

if (TEST_DB) {
  // Read lazily by src/server/env.ts on first use, which happens inside the tests.
  Object.assign(process.env, {
    DATABASE_URL: TEST_DB,
    STORAGE_DRIVER: "local",
    LOCAL_STORAGE_DIR: STORAGE_DIR,
    ADMIN_EMAILS: MODERATOR,
    CRON_SECRET,
    RESEND_API_KEY: "",
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  });
}

async function resetDatabase(): Promise<void> {
  const tables = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  `;
  if (tables.length === 0) return;
  await db.$executeRawUnsafe(`TRUNCATE TABLE ${tables.map((t) => `"public"."${t.tablename}"`).join(", ")} CASCADE`);
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

interface Browser {
  jar: Map<string, string>;
  ip: string;
}

let nextIp = 10;
function newBrowser(): Browser {
  return { jar: new Map(), ip: `198.51.100.${nextIp++}` };
}

/** Makes `browser` the one sending the next requests. */
function actAs(browser: Browser): void {
  request.jar = browser.jar;
  request.ip = browser.ip;
}

async function png(width: number, height: number, background: string) {
  return new Uint8Array(await sharp({ create: { width, height, channels: 3, background } }).png().toBuffer());
}

type UploadKind = "AVATAR" | "SCREENSHOT";

async function upload(kind: UploadKind, options: { scope?: "draft" | "studio"; origin?: string; file?: BlobPart } = {}) {
  const file = options.file ?? (kind === "AVATAR" ? await png(240, 240, "#b83a0e") : await png(400, 800, "#1d4ed8"));
  const form = new FormData();
  form.set("file", new File([file], "upload.png", { type: "image/png" }));
  form.set("kind", kind);
  form.set("scope", options.scope ?? "draft");
  const response = await postUploadRoute(
    new Request("http://localhost:3000/api/uploads", {
      method: "POST",
      body: form,
      headers: { origin: options.origin ?? "http://localhost:3000", host: "localhost:3000", "x-forwarded-for": request.ip },
    }),
  );
  const body = (await response.json()) as { assetId?: string; url?: string; width?: number; height?: number; error?: string };
  return { status: response.status, body };
}

async function uploadImage(kind: UploadKind): Promise<DraftImage> {
  const { status, body } = await upload(kind);
  expect(status, body.error).toBe(201);
  return { assetId: body.assetId ?? "", url: body.url ?? "", width: body.width ?? 0, height: body.height ?? 0 };
}

function fetchMedia(id: string): Promise<Response> {
  return getMediaRoute(new Request(`http://localhost:3000/api/media/${id}`), { params: Promise.resolve({ id }) });
}

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

/** A complete one-platform draft, as the builder would submit it. */
function draftFor(
  username: string,
  options: { displayName?: string; avatar?: DraftImage | null; screenshot?: DraftImage | null; screenshotPublic?: boolean } = {},
): Draft {
  const now = new Date().toISOString();
  const draft = emptyDraft();
  draft.platforms = ["instagram"];
  draft.accounts = { instagram: { handle: `@${username.replace(/[^a-z0-9._]/g, "")}`, intro: "Weekly explainers." } };
  draft.profile = {
    ...draft.profile,
    displayName: options.displayName ?? "Test Creator",
    username,
    headline: "Explainers about everyday technology.",
    avatar: options.avatar ?? null,
  };
  draft.analytics = {
    instagram: {
      ...emptyAnalytics(),
      periodLabel: "Last 30 days",
      metrics: { followers: { value: 12_400, source: "MANUAL", confidence: null, edited: false, evidence: null } },
      evidence: options.screenshot
        ? [
            {
              ...options.screenshot,
              fileName: "insights.png",
              isPublic: options.screenshotPublic ?? false,
              sourceContext: "Instagram · Insights",
              method: "OCR",
              extractedAt: now,
              confidence: 0.9,
              fieldsFound: 1,
            },
          ]
        : [],
      confirmed: true,
      confirmedAt: now,
    },
  };
  draft.updatedAt = now;
  return draft;
}

interface Published {
  userId: string;
  creatorId: string;
}

/** Requests publication and enters the emailed code, in `browser`. */
async function publishAs(browser: Browser, email: string, draft: unknown): Promise<Published> {
  actAs(browser);
  const requested = await requestPublish({ draft, email, attested: true });
  if (!requested.ok) throw new Error(`requestPublish: ${requested.error} ${JSON.stringify(requested.issues ?? [])}`);
  if (!requested.dev) throw new Error("Expected development delivery (no RESEND_API_KEY).");
  const verified = await verifyPublishCode(requested.dev.code);
  if (!verified.ok) throw new Error(`verifyPublishCode: ${verified.error}`);
  const creator = await db.creator.findUniqueOrThrow({ where: { username: verified.username }, select: { id: true, userId: true } });
  return { userId: creator.userId, creatorId: creator.id };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe.skipIf(!TEST_DB)("Quenori Collab against a real database", () => {
  const ada = newBrowser();
  const grace = newBrowser();
  const moderator = newBrowser();
  let adaKit: Published;
  let graceKit: Published;
  let adaAvatar: DraftImage;
  let adaScreenshot: DraftImage;
  let graceAvatar: DraftImage;
  let adaCode = "";

  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await resetDatabase();
    await getDb().$disconnect();
    await rm(STORAGE_DIR, { recursive: true, force: true });
  });

  describe("uploads", () => {
    it("keeps guest uploads private to the draft that made them", async () => {
      actAs(ada);
      adaAvatar = await uploadImage("AVATAR");
      adaScreenshot = await uploadImage("SCREENSHOT");
      expect(ada.jar.has("qc_draft")).toBe(true);

      const own = await fetchMedia(adaScreenshot.assetId);
      expect(own.status).toBe(200);
      expect(own.headers.get("cache-control")).toBe("private, no-store");
      expect(own.headers.get("content-type")).toBe("image/webp");

      actAs(newBrowser());
      expect((await fetchMedia(adaAvatar.assetId)).status).toBe(404);
      expect((await fetchMedia(adaScreenshot.assetId)).status).toBe(404);
    });

    it("refuses cross-site uploads, files that aren't images, and signed-out studio uploads", async () => {
      actAs(newBrowser());
      expect((await upload("AVATAR", { origin: "https://attacker.example" })).status).toBe(403);
      const notAnImage = new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>`);
      expect((await upload("AVATAR", { file: notAnImage })).status).toBe(415);
      expect((await upload("AVATAR", { scope: "studio" })).status).toBe(401);
    });

    it("limits how many drafts one network can start", async () => {
      const ip = "203.0.113.77";
      const saved: boolean[] = [];
      for (let i = 0; i < 61; i++) {
        actAs({ jar: new Map(), ip }); // a new cookie-less client each time
        saved.push((await autosaveDraft(draftFor("limit.check"))).ok);
      }
      expect(saved.slice(0, 60).every(Boolean)).toBe(true);
      expect(saved[60]).toBe(false);
      // A browser that already has a draft keeps saving to it.
      const browser = { jar: new Map<string, string>(), ip: "203.0.113.78" };
      actAs(browser);
      expect(await autosaveDraft(draftFor("limit.check"))).toEqual({ ok: true });
      browser.ip = ip;
      actAs(browser);
      expect(await autosaveDraft(draftFor("limit.check"))).toEqual({ ok: true });
    });
  });

  describe("publishing", () => {
    it("requires the creator to confirm they may publish these accounts", async () => {
      actAs(grace);
      const drafts = await db.guestDraft.count();
      const result = await requestPublish({ draft: draftFor("grace.hopper"), email: "grace@example.test", attested: false });
      expect(result.ok).toBe(false);
      // Refused before anything is stored or any cookie is set.
      expect(await db.guestDraft.count()).toBe(drafts);
      expect(grace.jar.size).toBe(0);
    });

    it("makes nothing public before the email is verified, and holds the username", async () => {
      actAs(ada);
      const requested = await requestPublish({
        draft: draftFor("ada.lovelace", { displayName: "Ada Lovelace", avatar: adaAvatar, screenshot: adaScreenshot }),
        email: "ada@example.test",
        attested: true,
      });
      if (!requested.ok || !requested.dev) throw new Error(requested.ok ? "no code" : requested.error);
      adaCode = requested.dev.code;

      expect(await db.creator.count()).toBe(0);
      expect(await getPublicKit("ada.lovelace")).toEqual({ status: "missing" });
      expect(await getDirectory()).toEqual([]);

      // The same draft may keep its name; anyone else is turned away, look-alikes included.
      expect(await checkUsername("ada.lovelace")).toEqual({ ok: true });
      actAs(grace);
      expect(await checkUsername("ada.lovelace")).toEqual({ ok: false, error: expect.stringContaining("isn't available") });
      expect((await checkUsername("ada_lovelace")).ok).toBe(false);
    });

    it("publishes with the emailed code, creating the account and the kit together", async () => {
      actAs(ada);
      const wrong = adaCode === "000000" ? "111111" : "000000";
      expect(await verifyPublishCode(wrong)).toEqual({ ok: false, error: expect.stringContaining("isn't right") });
      expect(await verifyPublishCode(adaCode)).toEqual({ ok: true, username: "ada.lovelace" });
      expect(ada.jar.has("qc_session")).toBe(true);
      expect(ada.jar.has("qc_draft")).toBe(false);

      const creator = await db.creator.findUniqueOrThrow({ where: { username: "ada.lovelace" }, include: { user: true } });
      adaKit = { userId: creator.userId, creatorId: creator.id };
      expect(creator.status).toBe("PUBLISHED");
      expect(creator.discoverable).toBe(false);
      expect(creator.user.email).toBe("ada@example.test");
      expect(creator.user.emailVerifiedAt).not.toBeNull();

      // Once claimed, the guest draft keeps neither content nor email.
      const claimed = await db.guestDraft.findFirstOrThrow({ where: { claimedByUserId: creator.userId } });
      expect(claimed).toMatchObject({ email: null, stagedKit: null, data: null, requestedUsername: null });
      expect(await db.slugReservation.count({ where: { usernameKey: usernameKey("ada.lovelace") } })).toBe(0);

      // The code is spent.
      expect((await verifyPublishCode(adaCode)).ok).toBe(false);
    });

    it("labels screenshot-backed numbers as such and keeps the screenshot private", async () => {
      const snapshot = await db.analyticsSnapshot.findFirstOrThrow({ where: { platformProfile: { creatorId: adaKit.creatorId } } });
      expect(snapshot.trustLevel).toBe("SCREENSHOT_SUPPORTED");

      const kit = await getPublicKit("ada.lovelace");
      if (kit.status !== "found") throw new Error(`kit ${kit.status}`);
      const analytics = kit.model.platforms[0]?.analytics;
      expect(analytics?.trust).toBe("SCREENSHOT_SUPPORTED");
      expect(analytics?.metrics).toEqual([{ key: "followers", value: 12_400 }]);
      expect(analytics?.evidenceCount).toBe(1);
      expect(analytics?.publicEvidence).toEqual([]);
      expect(kit.model.profile.avatar?.url).toBe(`/api/media/${adaAvatar.assetId}`);
      const json = JSON.stringify(kit.model);
      expect(json).not.toContain(adaScreenshot.assetId);
      expect(json).not.toContain("ada@example.test");

      actAs(newBrowser());
      const avatar = await fetchMedia(adaAvatar.assetId);
      expect(avatar.status).toBe(200);
      expect(avatar.headers.get("cache-control")).toContain("public");
      expect((await fetchMedia(adaScreenshot.assetId)).status).toBe(404);

      actAs(ada);
      expect((await fetchMedia(adaScreenshot.assetId)).status).toBe(200);
    });

    it("shows a screenshot publicly only while the creator chooses to", async () => {
      actAs(ada);
      const shown = draftFor("ada.lovelace", { displayName: "Ada Lovelace", avatar: adaAvatar, screenshot: adaScreenshot, screenshotPublic: true });
      expect(await saveKitAction({ draft: shown })).toMatchObject({ ok: true });
      const kit = await getPublicKit("ada.lovelace");
      if (kit.status !== "found") throw new Error(`kit ${kit.status}`);
      expect(kit.model.platforms[0]?.analytics?.publicEvidence.map((e) => e.url)).toEqual([`/api/media/${adaScreenshot.assetId}`]);
      actAs(newBrowser());
      expect((await fetchMedia(adaScreenshot.assetId)).status).toBe(200);

      actAs(ada);
      const hidden = draftFor("ada.lovelace", { displayName: "Ada Lovelace", avatar: adaAvatar, screenshot: adaScreenshot });
      expect(await saveKitAction({ draft: hidden })).toMatchObject({ ok: true });
      actAs(newBrowser());
      expect((await fetchMedia(adaScreenshot.assetId)).status).toBe(404);
    });
  });

  describe("usernames", () => {
    it("turns away taken, look-alike and reserved usernames", async () => {
      actAs(grace);
      expect(await checkUsername("ada.lovelace")).toEqual({ ok: false, error: "That username is taken." });
      for (const lookAlike of ["ada_lovelace", "AdaLovelace", "ada.l0velace"]) {
        expect(await checkUsername(lookAlike), lookAlike).toEqual({ ok: false, error: expect.stringContaining("too similar") });
      }
      expect((await checkUsername("admin")).ok).toBe(false);
      expect((await checkUsername("demo.grace")).ok).toBe(false);
    });

    it("refuses to publish a look-alike of a live kit", async () => {
      actAs(grace);
      const result = await requestPublish({ draft: draftFor("ada_lovelace"), email: "grace@example.test", attested: true });
      if (result.ok) throw new Error("published a look-alike");
      expect(result.issues?.[0]?.path).toBe("profile.username");
    });

    it("derives trust on the server, whatever the draft claims", async () => {
      actAs(grace);
      graceAvatar = await uploadImage("AVATAR");
      const draft = draftFor("grace.hopper", { displayName: "Grace Hopper", avatar: graceAvatar });
      const tampered = {
        ...draft,
        analytics: { instagram: { ...draft.analytics.instagram, trustLevel: "PLATFORM_CONNECTED", verified: true } },
      };
      graceKit = await publishAs(grace, "grace@example.test", tampered);
      const snapshot = await db.analyticsSnapshot.findFirstOrThrow({ where: { platformProfile: { creatorId: graceKit.creatorId } } });
      expect(snapshot.trustLevel).toBe("SELF_REPORTED");
      const kit = await getPublicKit("grace.hopper");
      expect(kit.status === "found" && kit.model.platforms[0]?.analytics?.trust).toBe("SELF_REPORTED");
    });
  });

  describe("ownership", () => {
    it("saves only the signed-in creator's own kit, whatever IDs are sent", async () => {
      actAs(grace);
      const attempt = {
        draft: draftFor("ada.lovelace", { displayName: "Not Ada" }),
        creatorId: adaKit.creatorId,
        userId: adaKit.userId,
      };
      expect(await saveKitAction(attempt as { draft: unknown })).toMatchObject({ ok: true });

      const adaProfile = await db.creatorProfile.findUniqueOrThrow({ where: { creatorId: adaKit.creatorId } });
      expect(adaProfile.displayName).toBe("Ada Lovelace");
      const graceCreator = await db.creator.findUniqueOrThrow({ where: { id: graceKit.creatorId }, include: { profile: true } });
      expect(graceCreator.username).toBe("grace.hopper");
      expect(graceCreator.profile?.displayName).toBe("Not Ada");

      const restored = draftFor("grace.hopper", { displayName: "Grace Hopper", avatar: graceAvatar });
      expect(await saveKitAction({ draft: restored })).toMatchObject({ ok: true });
    });

    it("never lets a creator use or read another creator's images", async () => {
      actAs(grace);
      const borrowed = draftFor("grace.hopper", { displayName: "Grace Hopper", avatar: adaAvatar, screenshot: adaScreenshot });
      expect(await saveKitAction({ draft: borrowed })).toEqual({ ok: false, error: expect.stringContaining("no longer available") });
      const asset = await db.mediaAsset.findUniqueOrThrow({ where: { id: adaAvatar.assetId } });
      expect(asset.ownerUserId).toBe(adaKit.userId);
      expect((await fetchMedia(adaScreenshot.assetId)).status).toBe(404);
    });

    it("requires a session for every studio action", async () => {
      actAs(newBrowser());
      expect(await saveKitAction({ draft: draftFor("ada.lovelace") })).toMatchObject({ ok: false });
      expect(await setPublished(false)).toMatchObject({ ok: false });
      expect(await setDiscoverable(true)).toMatchObject({ ok: false });
      expect(await changeUsername("someone.else")).toMatchObject({ ok: false });
      const creator = await db.creator.findUniqueOrThrow({ where: { id: adaKit.creatorId } });
      expect(creator).toMatchObject({ status: "PUBLISHED", discoverable: false, username: "ada.lovelace" });
    });

    it("doesn't publish a second kit for a signed-in creator", async () => {
      actAs(ada);
      const result = await requestPublish({ draft: draftFor("ada.second"), email: "ada.second@example.test", attested: true });
      expect(result.ok).toBe(false);
      expect(await db.creator.count({ where: { userId: adaKit.userId } })).toBe(1);
    });
  });

  describe("visibility", () => {
    it("takes an unpublished kit and its images offline", async () => {
      actAs(ada);
      expect(await setPublished(false)).toEqual({ ok: true });
      expect(await getPublicKit("ada.lovelace")).toEqual({ status: "missing" });
      actAs(newBrowser());
      expect((await fetchMedia(adaAvatar.assetId)).status).toBe(404);
      actAs(ada);
      expect((await fetchMedia(adaAvatar.assetId)).status).toBe(200);

      expect(await setPublished(true)).toEqual({ ok: true });
      expect((await getPublicKit("ada.lovelace")).status).toBe("found");
    });

    it("lists and indexes a kit only while its creator opts in", async () => {
      const listed = async () => (await getDirectory()).map((e) => e.username);
      const indexed = async () => (await getSitemapEntries()).map((e) => e.username);
      expect(await listed()).not.toContain("ada.lovelace");
      expect(await indexed()).not.toContain("ada.lovelace");

      actAs(ada);
      expect(await setDiscoverable(true)).toEqual({ ok: true });
      expect(await listed()).toContain("ada.lovelace");
      expect(await indexed()).toContain("ada.lovelace");
      const kit = await getPublicKit("ada.lovelace");
      expect(kit.status === "found" && kit.discoverable).toBe(true);

      expect(await setDiscoverable(false)).toEqual({ ok: true });
      expect(await listed()).not.toContain("ada.lovelace");
      expect(await indexed()).not.toContain("ada.lovelace");
    });

    it("redirects a renamed kit's old link and holds the old name for its owner", async () => {
      actAs(ada);
      expect(await changeUsername("ada.codes")).toEqual({ ok: true, username: "ada.codes" });
      expect(await getPublicKit("ada.lovelace")).toEqual({ status: "redirect", username: "ada.codes" });
      expect(await checkUsernameAvailability("ada.lovelace", { creatorId: graceKit.creatorId })).toMatchObject({ ok: false });

      actAs(grace);
      expect(await changeUsername("ada.lovelace")).toMatchObject({ ok: false });
      expect(await changeUsername("ada.c0des")).toMatchObject({ ok: false });

      actAs(ada);
      expect(await changeUsername("ada.lovelace")).toEqual({ ok: true, username: "ada.lovelace" });
      expect((await getPublicKit("ada.lovelace")).status).toBe("found");
    });
  });

  describe("verification", () => {
    it("locks a code after five wrong attempts", async () => {
      actAs(newBrowser());
      const requested = await requestPublish({ draft: draftFor("linus.t"), email: "linus@example.test", attested: true });
      if (!requested.ok || !requested.dev) throw new Error(requested.ok ? "no code" : requested.error);
      const code = requested.dev.code;
      const wrong = code === "000000" ? "111111" : "000000";
      for (let attempt = 0; attempt < 5; attempt++) expect((await verifyPublishCode(wrong)).ok).toBe(false);
      expect(await verifyPublishCode(code)).toEqual({ ok: false, error: expect.stringContaining("Too many wrong codes") });
      expect(await getPublicKit("linus.t")).toEqual({ status: "missing" });
    });

    it("answers sign-in requests the same way whether or not an account exists", async () => {
      actAs(newBrowser());
      expect(await requestSignIn({ email: "nobody@example.test" })).toEqual({ ok: true, email: "nobody@example.test", dev: null });
      expect(await db.emailVerification.count({ where: { email: "nobody@example.test" } })).toBe(0);
    });
  });

  describe("moderation", () => {
    it("files reports without revealing whether a kit exists", async () => {
      const reporter = newBrowser();
      actAs(reporter);
      expect(await submitReport({ username: "grace.hopper", reason: "FAKE_STATS", details: "", email: "" })).toEqual({ ok: true });
      expect(await submitReport({ username: "no.such.kit", reason: "SPAM", details: "", email: "" })).toEqual({ ok: true });
      const reports = await db.report.findMany();
      expect(reports).toHaveLength(1);
      expect(reports[0]?.creatorId).toBe(graceKit.creatorId);
      expect(reports[0]?.reporterIpHash).toMatch(/^[0-9a-f]{64}$/);
    });

    it("ignores moderation actions from anyone but a moderator", async () => {
      actAs(ada);
      await suspendKit(form({ creatorId: graceKit.creatorId, note: "" }));
      expect((await db.creator.findUniqueOrThrow({ where: { id: graceKit.creatorId } })).status).toBe("PUBLISHED");
      expect(await db.moderationRecord.count()).toBe(0);
    });

    it("lets a moderator take a kit offline and bring it back as its owner left it", async () => {
      const listed = async () => (await getDirectory()).map((e) => e.username);
      actAs(grace);
      expect(await setDiscoverable(true)).toEqual({ ok: true });

      actAs(moderator);
      const requested = await requestSignIn({ email: MODERATOR });
      if (!requested.ok || !requested.dev) throw new Error(requested.ok ? "no code" : requested.error);
      expect(await verifySignInCode({ code: requested.dev.code })).toMatchObject({ ok: true });

      await suspendKit(form({ creatorId: graceKit.creatorId, note: "Numbers don't match the screenshots." }));
      expect((await db.creator.findUniqueOrThrow({ where: { id: graceKit.creatorId } })).status).toBe("SUSPENDED");
      expect(await getPublicKit("grace.hopper")).toEqual({ status: "missing" });
      expect(await listed()).not.toContain("grace.hopper");
      expect((await getSitemapEntries()).map((e) => e.username)).not.toContain("grace.hopper");
      expect((await db.report.findFirstOrThrow({ where: { creatorId: graceKit.creatorId } })).status).toBe("ACTIONED");
      const record = await db.moderationRecord.findFirstOrThrow({ where: { creatorId: graceKit.creatorId, action: "SUSPEND" } });
      expect(record.actorEmail).toBe(MODERATOR);

      actAs(grace);
      expect(await setPublished(true)).toMatchObject({ ok: false });

      actAs(moderator);
      await restoreKit(form({ creatorId: graceKit.creatorId, note: "" }));
      expect(await db.creator.findUniqueOrThrow({ where: { id: graceKit.creatorId } })).toMatchObject({ status: "PUBLISHED", discoverable: true });
      expect((await getPublicKit("grace.hopper")).status).toBe("found");
      expect(await listed()).toContain("grace.hopper");
    });

    it("keeps a restored kit offline if its owner had unpublished it", async () => {
      actAs(ada);
      expect(await setPublished(false)).toEqual({ ok: true });
      actAs(moderator);
      await suspendKit(form({ creatorId: adaKit.creatorId, note: "" }));
      expect((await db.creator.findUniqueOrThrow({ where: { id: adaKit.creatorId } })).status).toBe("SUSPENDED");
      await restoreKit(form({ creatorId: adaKit.creatorId, note: "" }));
      expect((await db.creator.findUniqueOrThrow({ where: { id: adaKit.creatorId } })).status).toBe("UNPUBLISHED");
      expect(await getPublicKit("ada.lovelace")).toEqual({ status: "missing" });

      actAs(ada);
      expect(await setPublished(true)).toEqual({ ok: true });
    });

    it("lets only moderators dismiss reports", async () => {
      actAs(newBrowser());
      expect(await submitReport({ username: "ada.lovelace", reason: "SPAM", details: "", email: "" })).toEqual({ ok: true });
      const report = await db.report.findFirstOrThrow({ where: { creatorId: adaKit.creatorId } });

      actAs(grace);
      await dismissReport(form({ reportId: report.id, note: "" }));
      expect((await db.report.findUniqueOrThrow({ where: { id: report.id } })).status).toBe("OPEN");

      actAs(moderator);
      await dismissReport(form({ reportId: report.id, note: "Not spam." }));
      expect((await db.report.findUniqueOrThrow({ where: { id: report.id } })).status).toBe("DISMISSED");
    });
  });

  describe("retention", () => {
    it("deletes expired guest drafts with their uploads", async () => {
      actAs(newBrowser());
      const image = await uploadImage("AVATAR");
      const asset = await db.mediaAsset.findUniqueOrThrow({ where: { id: image.assetId } });
      const draftId = asset.guestDraftId ?? "";
      const file = path.join(STORAGE_DIR, asset.storageKey);
      expect(existsSync(file)).toBe(true);
      await db.guestDraft.update({ where: { id: draftId }, data: { expiresAt: new Date(Date.now() - 60_000) } });

      const report = await runCleanup();
      expect(report.expiredDrafts).toBe(1);
      expect(report.draftAssets).toBe(1);
      expect(await db.mediaAsset.findUnique({ where: { id: image.assetId } })).toBeNull();
      expect(await db.guestDraft.findUnique({ where: { id: draftId } })).toBeNull();
      expect(existsSync(file)).toBe(false);
      // Published kits keep their images.
      expect(await db.mediaAsset.findUnique({ where: { id: adaAvatar.assetId } })).not.toBeNull();
    });

    it("purges a deleted account after the grace period and holds its username", async () => {
      actAs(grace);
      await expect(deleteAccount("grace.hopper")).rejects.toBeInstanceOf(request.RedirectSignal);
      expect(grace.jar.has("qc_session")).toBe(false);
      expect(await getPublicKit("grace.hopper")).toEqual({ status: "missing" });

      const files = (await db.mediaAsset.findMany({ where: { ownerUserId: graceKit.userId } })).map((a) => path.join(STORAGE_DIR, a.storageKey));
      expect(files.length).toBeGreaterThan(0);
      // Within the grace period nothing is removed.
      expect((await runCleanup()).purgedAccounts).toBe(0);

      await db.user.update({ where: { id: graceKit.userId }, data: { purgeAt: new Date(Date.now() - 60_000) } });
      expect((await runCleanup()).purgedAccounts).toBe(1);
      expect(await db.user.findUnique({ where: { id: graceKit.userId } })).toBeNull();
      expect(await db.creator.findUnique({ where: { id: graceKit.creatorId } })).toBeNull();
      for (const file of files) expect(existsSync(file)).toBe(false);

      const hold = await db.slugReservation.findUniqueOrThrow({ where: { usernameKey: usernameKey("grace.hopper") } });
      expect(hold.reason).toBe("RELEASED");
      expect(hold.heldUntil?.getTime()).toBeGreaterThan(Date.now() + 80 * 86_400_000);
      actAs(newBrowser());
      expect((await checkUsername("grace.hopper")).ok).toBe(false);
      expect(await db.auditLog.count({ where: { action: "account.purged", creatorId: graceKit.creatorId } })).toBe(1);
    });

    it("runs the cleanup endpoint only with the cron secret", async () => {
      const call = (authorization?: string) =>
        runCleanupRoute(new Request("http://localhost:3000/api/cron/cleanup", { headers: authorization ? { authorization } : {} }));
      expect((await call()).status).toBe(401);
      expect((await call("Bearer not-the-secret")).status).toBe(401);
      const response = await call(`Bearer ${CRON_SECRET}`);
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ ok: true });
    });
  });

  describe("platforms", () => {
    it("publishes a YouTube page alongside another platform, with the same trust and directory rules", async () => {
      const ytBrowser = newBrowser();
      const now = new Date().toISOString();
      const draft = emptyDraft();
      draft.platforms = ["youtube", "tiktok"];
      draft.accounts = {
        youtube: { handle: "https://www.youtube.com/@Lin.Reviews", intro: "Long-form reviews of budget tech." },
        tiktok: { handle: "@lin.reviews", intro: "" },
      };
      draft.profile = { ...draft.profile, displayName: "Lin Reviews", username: "lin.reviews" };
      draft.analytics = {
        youtube: {
          ...emptyAnalytics(),
          periodLabel: "Last 28 days",
          metrics: {
            followers: { value: 86_400, source: "MANUAL", confidence: null, edited: false, evidence: null },
            avg_views: { value: 18_200, source: "MANUAL", confidence: null, edited: false, evidence: null },
            watch_time_hours: { value: 12_400, source: "MANUAL", confidence: null, edited: false, evidence: null },
            avg_view_duration: { value: 252, source: "MANUAL", confidence: null, edited: false, evidence: null },
          },
          confirmed: true,
          confirmedAt: now,
        },
      };
      draft.updatedAt = now;

      await publishAs(ytBrowser, "lin@example.test", draft);

      const rows = await db.platformProfile.findMany({
        where: { creator: { username: "lin.reviews" } },
        orderBy: { sortOrder: "asc" },
        select: { platform: true, socialAccount: { select: { handle: true, profileUrl: true } } },
      });
      expect(rows.map((r) => r.platform)).toEqual(["YOUTUBE", "TIKTOK"]);
      expect(rows[0]?.socialAccount).toEqual({ handle: "Lin.Reviews", profileUrl: "https://www.youtube.com/@Lin.Reviews" });

      const kit = await getPublicKit("lin.reviews");
      if (kit.status !== "found") throw new Error(`kit ${kit.status}`);
      const youtube = kit.model.platforms.find((p) => p.key === "youtube");
      // Manually entered YouTube numbers are labelled as self-reported, like every platform's.
      expect(youtube?.analytics?.trust).toBe("SELF_REPORTED");
      expect(youtube?.analytics?.metrics).toEqual([
        { key: "followers", value: 86_400 },
        { key: "avg_views", value: 18_200 },
        { key: "watch_time_hours", value: 12_400 },
        { key: "avg_view_duration", value: 252 },
      ]);

      // Listed only after opting in, with subscribers as the audience figure.
      const entry = async () => (await getDirectory()).find((e) => e.username === "lin.reviews");
      expect(await entry()).toBeUndefined();
      actAs(ytBrowser);
      expect(await setDiscoverable(true)).toEqual({ ok: true });
      expect((await entry())?.platforms).toEqual([
        { key: "youtube", followers: 86_400 },
        { key: "tiktok", followers: null },
      ]);
      // Sitemap order is irrelevant; both platform pages must be listed.
      expect((await getSitemapEntries()).find((e) => e.username === "lin.reviews")?.platforms.toSorted()).toEqual(["tiktok", "youtube"]);
    });
  });
});
