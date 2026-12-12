# Quenori Collab — architecture

Creator media kits for `collab.quenori.com`. A guest can build a kit without an
account, then publishes it by verifying an email address. This document records
how the system is put together and why.

## Starting point

No existing Quenori codebase was found on the development machine, so this is a
new standalone Next.js app. It has no cross-app imports, so it can move into a
monorepo later (`apps/collab`) without changes.

## Stack

| Concern | Choice | Notes |
| --- | --- | --- |
| Framework | Next.js 16.5 App Router, React 19.3, TypeScript strict | Cache Components and Partial Prefetching on (template defaults) |
| Styling | Tailwind CSS 4 (CSS-first tokens) | shadcn-style primitives on `radix-ui`, restyled; no default look |
| Database | PostgreSQL (Neon in production) via Prisma 7.10 + `@prisma/adapter-pg` | Prisma 8 is still an RC, so stable 7.x is used |
| Validation | Zod 4 | Every server action and route re-validates input |
| Client state | Zustand 5 (builder only) | Persisted to `localStorage` |
| Forms | Controlled inputs on the builder store | No form library: the store is the single source of truth for the live preview, autosave and validation, so a second form state would only drift |
| Email | Resend | Dev transport logs links when no key is set (never in production) |
| Media | Cloudflare R2 (S3 API); local disk in development | Always served through an authorizing route |
| OCR | tesseract.js in the browser, assets self-hosted in `public/ocr` | Screenshots are read on the creator's device |
| AI fallback | Anthropic Claude (optional, `ANTHROPIC_API_KEY`) | Only on an explicit click; never required |
| Tests | Vitest (unit + DB integration) | |

## Routes

```
/                       landing
/explore                directory of creators who opted in (plus labelled demos)
/create/[[...step]]     guest builder (9 steps), local-first
/verify                 magic-link landing (confirm button, then server action)
/login                  passwordless sign-in (link or 6-digit code)
/studio                 owner area: status, views, discoverability, username, delete
/studio/edit/[[...step]] builder in edit mode, saves straight to the live kit
/@{username}            unified kit (rewritten to /u/{username})
/x|insta|linkedin|tiktok|fb|youtube/{username}   platform kits, each with its own layout
/report/{username}      report a profile
/admin                  report review and suspension (ADMIN_EMAILS)
/api/uploads            image upload (POST)
/api/media/{id}         media proxy with authorization (GET)
/api/views              view beacon (POST)
/api/cron/cleanup       expired drafts, verifications, holds and purges (Vercel Cron)
```

`/@{username}` is a rewrite because a folder named `@x` would be a parallel-route slot.
There is a single username namespace: `/x/maya` is Maya's X page on Quenori, whatever
her handle on X is. A creator has at most one profile per platform.

## Data model (Prisma)

- **User** (private email) owns one **Creator** (public username, status,
  `discoverable` opt-in, `isDemo`).
- **CreatorProfile** holds the unified page content and appearance settings.
- **SocialAccount** and **PlatformProfile** exist once per platform.
- **AnalyticsSnapshot** keeps history. A new snapshot is written only when numbers
  change, and the newest one is shown. It contains **AnalyticsMetric** rows
  (platform registry keys), **AudienceDemographic** rows and **AnalyticsEvidence**
  rows (screenshot links).
- **Brand**, **Collaboration** and **CampaignPost** describe past work. Brands are
  per creator, and a logo never implies endorsement.
- **PricingPackage** and **PricingItem** store money as integer minor units plus an
  ISO 4217 currency.
- **MediaAsset** belongs either to a guest draft or to a user, and is `PRIVATE`
  until the creator chooses otherwise.
- **GuestDraft**, **EmailVerification** and **Session** handle passwordless publishing.
- **SlugReservation** holds usernames for system words, pending publishes (45 minutes),
  and renamed or deleted creators (90 days).
- **ProfileViewEvent**, **Report**, **ModerationRecord**, **AuditLog** and
  **RateLimitBucket** cover views, trust and safety, auditing and rate limits.

## Trust model

Every analytics value is entered or confirmed by the creator, so the public page
says so. Trust is computed on the server and never accepted from a client:

- **Self-reported**: the creator typed or confirmed the numbers with no supporting screenshot.
- **Screenshot-supported**: at least one analytics screenshot was uploaded with the
  snapshot. The UI states that Quenori does not verify what a screenshot contains.
- **Platform-connected**: reserved for real OAuth integrations. Nothing sets it today.

Screenshots stay private unless the creator opts in for each image. No numbers are
ever made up: an empty metric is hidden, not defaulted. Example and demo content is
always labelled as such.

## Guest-first publishing

1. The builder state lives in `localStorage` (Zustand persist), so refreshes are harmless.
2. The first upload creates a server-side **GuestDraft** and sets an HttpOnly cookie,
   `qc_draft=<id>.<secret>`; the database stores only the SHA-256 of the secret. Uploads
   belong to that draft, and only that cookie can read them.
3. When the creator publishes, the server validates the whole draft, checks that every
   asset belongs to the draft, holds the username for 45 minutes, and emails both a
   magic link and a 6-digit code.
4. Verification by link (a confirm button defeats link scanners) or by code runs a
   single transaction. It creates the user, creator, profiles, snapshots,
   collaborations and pricing, moves the uploads to the user, releases the hold,
   and starts a session (`qc_session`, random token, SHA-256 stored, 30 days).
5. A kit that has not been verified is never public.

Verifying by link on a second device does not sign in the first device. This
prevents login CSRF.

## Rendering and caching

- Public kit pages use `ensureStatic = 'navigation'` and `'use cache'` loaders tagged
  `kit:{creatorId}` and `username:{key}`. Edits, unpublishing, suspension and renames call
  `updateTag`, so a change shows up on the next request with no rebuild. A 404 cached
  for a username clears when someone publishes under that name.
- Demo and discoverable kits are prerendered at build time; any other kit is rendered on
  its first visit and then served statically. With an empty database the routes
  prerender a placeholder (`~`) that 404s without a query.
- Anything that needs the visitor (the owner's "Edit" pill, view counting) runs in the
  browser, so the pages stay fully static.
- Search engines only index kits whose creators opted in to discovery (the same switch
  as Explore): other kits send `noindex` and stay out of the sitemap. Demo kits are
  always `noindex`. Indexable kits carry schema.org `ProfilePage` JSON-LD without
  audience numbers, and every kit page has a generated Open Graph image in its theme.
- The studio, verification and admin pages read cookies inside `<Suspense>`.
- Charts are hand-written SVG Server Components, so they add no chart library to the bundle.

## Security

- Authorization runs on the server for every action. Ownership comes from the session
  or draft cookie, never from IDs sent by the client. Draft asset IDs are re-checked.
- Tokens are random 256-bit values, and only their hashes are stored. Codes are HMACs,
  limited to 5 attempts, and expire after 30 minutes (publishing) or 15 minutes (sign-in).
- Publishing requires an attestation that the person is the creator or authorised to
  represent them, checked on the server.
- Rate limits use a Postgres fixed window: uploads, new guest drafts per network, publish,
  sign-in, codes, username checks, reports, views and AI extraction.
- Uploads are sniffed by magic bytes, limited in size and dimensions, and re-encoded
  with `sharp`, which strips EXIF and GPS data.
- URLs must be http(s), contain no credentials and point to no private hosts. Post URLs
  must match the platform's domains, and links get `rel="noopener noreferrer ugc"`.
- React escapes all text, and no user HTML is rendered.
- Usernames are folded for look-alikes (`rn`→`m`, `0`→`o` and so on), and reserved and
  brand words are blocked.
- Media is served only through `/api/media/{id}`, and private assets return 404 to
  anyone but their owner.
- Security headers include a CSP, `frame-ancestors 'none'`, `nosniff`, a referrer policy
  and a permissions policy.

## Trade-offs

- **OCR in the browser** costs about 4 MB of WebAssembly on first use, but screenshots
  never leave the device unless uploaded as evidence, and server CPU stays free. The AI
  fallback is opt-in for each screenshot because it sends the image to Anthropic.
- **Client-side compression before upload** keeps requests under Vercel's 4.5 MB body
  limit. The server re-encodes anyway, so it trusts nothing from the client.
- **Postgres rate limiting** avoids a Redis dependency. It is enough for this traffic
  profile and can be swapped behind `rateLimit()`.
- **One kit per account** keeps ownership simple. The schema allows more.
- **Account deletion** takes the kit offline at once and purges everything after 30 days.
  Signing in within that window restores it. Usernames are held for 90 days after a
  rename or deletion, so old links can't be taken over.
- **Retention** (enforced by `/api/cron/cleanup`, constants in `src/server/cleanup.ts`):
  unpublished guest drafts and their uploads 7 days after the last change; images an
  account no longer uses after 30 days; kit view events after 13 months; expired
  sessions, codes, rate-limit counters and username holds as soon as they lapse. Files
  are deleted from storage before their rows, and a file that can't be deleted keeps its
  row so the next run retries.
- **Moderators** are the addresses in `ADMIN_EMAILS`. They sign in like creators (an
  account is created on first sign-in for those addresses only) and see `/admin`;
  everyone else gets the not-found page there, and every moderation action re-checks the
  session. Suspending a kit leaves the owner's choices alone: restoring it brings it back
  live, or offline if they had unpublished it, with its discovery setting unchanged.
- **Redirect status codes**: renamed and look-alike links, and other capitalisations,
  redirect with a 307 whenever the kit's data is already cached. A request that has to
  load it while rendering (right after a deploy or an edit) is streamed, so that one
  response redirects in the browser instead. Its metadata and preview image already
  describe the kit it points to.

## Phases

1. Foundation: schema, environment, crypto, identity rules, extraction core, design system, landing page.
2. Builder: draft store, steps, uploads, OCR, confirmation.
3. Portfolio: collaborations, pricing, appearance, preview.
4. Publishing: verification, sessions, materialization, studio and editing.
5. Public experience: kit pages and layouts, SEO, OG images, explore, reports.
6. Production readiness: rate limits, moderation, cron, tests, build.
