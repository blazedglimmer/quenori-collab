# Platform expansion and pre-production readiness

Date: 2026-12-09. Scope: YouTube as a sixth platform, the `/explore` database error, the
`/create` Suspense insight, and verification. Nothing was deployed, committed or pushed.

## Summary

| Area | Status |
| --- | --- |
| YouTube platform ("The Channel", `/youtube/[username]`) | Done, tested, browser-verified |
| `/explore` `PrismaClientKnownRequestError` | Root cause found (database not running); graceful outage state added |
| `/create` "URL data outside of Suspense" insight | Fixed and verified against the dev server's own diagnostics |
| Typecheck, lint, unit, integration tests, production build | All pass (70 tests) |
| Neon database | Waiting for connection strings (steps below) |

## 1. Root cause: the Prisma error on `/explore`

**Error.** Reproducing `db.creator.findMany()` with the app's own adapter gave:

```
name:  PrismaClientKnownRequestError
code:  ECONNREFUSED
meta:  { modelName: "Creator" }
```

**Cause: a connection failure, not a schema or query problem.** The app connects to the
embedded development Postgres at `localhost:54329/quenori_collab` (data in `.data/pg`;
`DIRECT_URL` is unset). Nothing was listening on that port. The `postmaster.pid` named
a process that no longer existed: the server had stopped uncleanly on 2026-12-07 and
had not been started again. Starting it (non-destructively) replayed its write-ahead
log in under a second. After that:

- all four existing migrations were applied (`prisma migrate status`: up to date);
- the live database matched `schema.prisma` exactly (`prisma migrate diff`: empty);
- the generated Prisma Client matched the schema;
- `/explore` returned 200 (no creators opted in yet, plus three demo kits).

Nothing was reset, dropped or deleted.

**Why the page crashed instead of degrading.** `getDirectory()` is a `"use cache"`
function, and the page awaited it with no error handling. Also, Next.js re-creates
errors that leave a `"use cache"` function as plain `Error`s that keep only `name`
and `message`. Prisma's `code` and `meta` are lost, so the caller can't tell an
outage from a bug. We confirmed this at runtime.

**Fix.**

- `src/server/db-errors.ts` classifies errors.
  - Connection-level failures count as outages: `ECONNREFUSED`, `ETIMEDOUT`, `P1001`,
    `P1002`, `P1008`, `P1017`, `P2024`, `P2037`, Postgres `57P01`/`57P03`/`53300`/`08xxx`,
    and `PrismaClientInitializationError`.
  - Everything else, including schema drift (`P2021`/`P2022`) and query bugs, is
    rethrown unchanged to the error boundary. Nothing is swallowed.
- `getDirectory()` converts an outage into a `DatabaseUnavailableError` *inside* the
  cached scope, before its code is lost.
- `/explore` renders the directory inside `<Suspense>`. On an outage it logs a
  one-line summary with no connection string, for example
  `[explore] creator directory unavailable: DatabaseUnavailableError: Database unavailable: ECONNREFUSED (Creator)`,
  and shows a "Temporarily unavailable" notice with a retry link.
- `connection()` defers the outage state to request time, so an outage during a build
  or revalidation is never baked into the static page. When the database is up, the
  directory is still prerendered: `/explore` is static with 1h revalidation, as
  before.
- Privacy and moderation filters are unchanged. The directory still lists only
  published, non-deleted creators who opted in, plus labelled demos.

Verified by stopping Postgres and loading `/explore`: the notice appears and the log
line is written. After restarting Postgres, the listing returns with no other action.

Related fix: `prisma.config.ts` used `DIRECT_URL ?? DATABASE_URL`. `.env.example`
ships `DIRECT_URL=` (empty), and `??` does not fall back on an empty string, so
migrations would have run with an empty URL. It now uses a trimmed `||`.

## 2. Root cause and fix: the Next.js insight on `/create`

**Source.** `src/app/create/[[...step]]/page.tsx` ran
`await params` at the top level of the page component, outside any `<Suspense>`
boundary. It did this only to redirect unknown step slugs. With Cache Components and
Partial Prefetching on, that ties the route's App Shell to one URL, so the shell can't
be shared across the builder's step links. The dev server's MCP endpoint
(`/_next/mcp`, `get_errors`) reported:
`Route "/create/[[...step]]": Next.js encountered URL data during prerendering or a navigation`.

Other candidates were checked. There is no `useSearchParams` anywhere in `src`. The
builder shell's `usePathname()` is not flagged, because every step is in
`generateStaticParams`. `generateMetadata` streams separately.

**Fix.** The page now renders `<Suspense fallback={null}><StepGuard params={params} /></Suspense>`.
`StepGuard` reads `params` and redirects invalid steps.

- The fallback is `null` because the page body was already empty: the whole builder
  UI lives in the layout and stays in the shared shell.
- Guest-first creation and draft persistence are untouched. They live in the layout's
  `BuilderProvider`: localStorage plus the cookie-bound server copy.
- Nothing was suppressed, and `instant = false` was not used.

**Verification.**

- A headless browser session on the *original* code reproduced the insight (control
  run).
- With the fix, the same flow showed no session errors: load `/create`, client-navigate
  to `/create/profile`, load `/create/analytics` directly, visit `/create/not-a-step`.
- Invalid steps still redirect to `/create`.
- Per-step titles still render.
- The draft survived a full browser restart.

`src/app/studio/edit/[[...step]]/page.tsx` had the identical pattern and got the same
fix. That route needs a signed-in session, so it was checked by typecheck and build,
not in a browser.

## 3. YouTube (sixth platform)

| | |
| --- | --- |
| Key / slug / route | `youtube` / `youtube` / `/youtube/[username]` (+ `opengraph-image`) |
| Layout | **The Channel** — "Time well watched." |
| Handle | `@handle`, 3–30 letters, numbers, `.`, `-`, `_`. Pasted `youtube.com/@handle` links work. `/channel/UC…`, `/c/…` and `/user/…` links are rejected with a hint. |
| Campaign links | `youtube.com` (any subdomain) and `youtu.be` only |
| Metrics | Subscribers, average views per video, watch time (hours, for the period), average view duration (`m:ss` or seconds), views (period), engagement rate (optional) |
| Audience | Country, city, age, gender |
| Formats / rates | Dedicated video, sponsored integration, Short, live stream, community post, Shorts package |

**Design decisions.**

- **Subscribers use the shared `followers` key**, with the label "Subscribers". The
  directory cards, combined audience totals and the overview work with no special
  cases. The overview now reads "Subscribers on YouTube", or "Followers and
  subscribers across N platforms" for a combined total.
- **The Channel layout** is broadcast-themed:
  - a 16:9 "screen" masthead showing the creator's image, with a decorative scrub bar;
  - "Programme notes": the figures as a listings column with dotted leaders;
  - "Sponsored segments": 16:9 campaign tiles, with an added `landscape` tile option;
  - "Who's tuning in": the audience section;
  - "Airtime": the rate card;
  - "Book a segment.": the contact block.

  It uses only the existing kit tokens and components.
- **Trust and disclosure are unchanged.** YouTube numbers are self-reported or
  screenshot-supported like every platform's. `PLATFORM_CONNECTED` still can't be set
  without a real OAuth connection, and every metric still requires the creator's
  confirmation. YouTube figures are **not** presented as officially verified.
- **Screenshot reading.** The existing OCR mapper reads YouTube Studio screens. It
  ignores the overview's *net* subscriber change ("+1.2K") in favour of "Current
  subscribers". It flags a YouTube screenshot uploaded under another platform.
- **Extensibility fix.** `kit-view.tsx` chose layouts with an if/else chain that fell
  through to Facebook's layout. A new platform would have silently rendered as "The
  Page". It is now an exhaustive `Record<PlatformKey, Layout>`.
- **Copy.**
  - The landing page now says "Six platforms. Six layouts.", and its platform grid
    is now 3×2 (it was 5 columns).
  - "How it works", the FAQ, the footer, the Explore metadata and the site OG card now
    list YouTube.
- **Demo kit.** The seed gives `demo.mira` a YouTube page (validated by seeding the
  test database). Your development database was **not** re-seeded; see blockers.
- Existing profiles and routes are unchanged. `youtube` was already a reserved username.

### Adding Threads, Twitch, Pinterest or Snapchat later (assessment only)

The architecture supports this well. Every per-platform table is a typed
`Record<PlatformKey, …>`, so adding a key to `PLATFORM_KEYS` makes the compiler list
every remaining spot. The checklist (also in a comment on `PLATFORMS` in `registry.ts`):

1. Key and slug in `src/features/platforms/types.ts`.
2. A definition in `registry.ts`: handle rules, hosts, metrics, demographics, formats,
   deliverables, layout title, and OCR words.
3. A `Platform` enum value in `schema.prisma`, plus an additive migration
   (`ALTER TYPE … ADD VALUE`), plus `mappings.ts`.
4. A mark in `components/icons.tsx`, and a layout in `platform-layouts.tsx` registered
   in `kit-view.tsx`.
5. An `app/<slug>/[username]` page and OG image: two files of about 20 lines, copied.
6. Builder hints, enforced by the compiler: profile placeholder, capture hint,
   post-URL example, OCR name marker.
7. Reserve the slug as a username (`threads` already is; `twitch`, `pinterest`,
   `snapchat` and `snap` are not).

| Platform | Fit | Notes |
| --- | --- | --- |
| Threads | Easy | Instagram-like handles; views and followers. |
| Pinterest | Easy | Monthly views, outbound clicks, saves. |
| Snapchat | Easy–moderate | Subscribers and story views. Its analytics are app-only, so screenshots are less consistent for OCR. |
| Twitch | Moderate | Live-first metrics (average and peak concurrent viewers, hours streamed). These fit the existing units but need a layout designed around streams. |

Things that would need a look at 7+ platforms:

- The landing grid (3 columns leaves an orphan).
- The kit's top tab bar, which already scrolls horizontally on phones.
- Layout titles must stay unique; a unit test enforces this.

## 4. Database migration requirements

New migration: `20261209120000_add_youtube_platform`.

```sql
ALTER TYPE "Platform" ADD VALUE IF NOT EXISTS 'YOUTUBE';
```

It is additive: no table rewrite, no data change, and safe to rerun. It was applied to
the local development database with `prisma migrate deploy`, which applies pending
migrations only and never resets. The schema-vs-database diff is empty afterwards.

### Neon configuration

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** string (host contains `-pooler`), used by the app at runtime |
| `DIRECT_URL` | Neon **direct** string, used by `prisma migrate` (advisory locks don't work through the pooler) |

- Keep both strings as Neon gives them, including `sslmode=require` and
  `channel_binding=require` if present.
- Do not add `pgbouncer=true` or `connection_limit`. The app uses `@prisma/adapter-pg`
  with its own pool: 5 connections per serverless instance in production.

### Applying migrations once you have the Neon strings

1. Put both strings in your local `.env` (never committed), or export them in the
   shell. Don't paste them into chat or logs.
2. `npx prisma migrate status`: it should list 5 migrations, none applied, against the
   Neon direct host.
3. `npx prisma migrate deploy`: creates every table and enum on the empty database.
   Non-destructive.
4. Verify: `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`
   should print "This is an empty migration."
5. Optional: run `npm run db:seed` against the direct URL for the demo kits. It only
   touches `@demo.invalid` accounts.
6. On Vercel, set both variables for Production; Preview needs its own database. The
   build command already runs `prisma migrate deploy`.

## 5. Files changed

**Platform**

- `src/features/platforms/types.ts`
- `src/features/platforms/registry.ts`
- `src/features/platforms/handles.ts`
- `src/server/kits/mappings.ts`
- `prisma/schema.prisma`
- `prisma/migrations/20261209120000_add_youtube_platform/migration.sql` (new)

**Kit pages**

- `src/features/portfolio/layouts/platform-layouts.tsx` (`ChannelLayout`)
- `src/features/portfolio/kit-view.tsx`
- `src/features/portfolio/layouts/overview.tsx`
- `src/features/portfolio/components/collaborations.tsx` (landscape tiles)
- `src/features/portfolio/og-image.tsx`
- `src/app/youtube/[username]/page.tsx` (new)
- `src/app/youtube/[username]/opengraph-image.tsx` (new)
- `src/components/icons.tsx`

**Builder and OCR**

- `src/features/builder/steps/profile.tsx`
- `src/features/builder/steps/screenshots.tsx`
- `src/features/builder/steps/collaborations.tsx`
- `src/features/extraction/mapper.ts`

**Copy**

- `src/features/marketing/landing.tsx`
- `src/components/site/site-footer.tsx`
- `src/app/explore/page.tsx` (metadata)

**Explore resilience**

- `src/server/db-errors.ts` (new)
- `src/server/kits/load.ts`
- `src/app/explore/page.tsx`
- `prisma.config.ts`

**Suspense**

- `src/app/create/[[...step]]/page.tsx`
- `src/app/studio/edit/[[...step]]/page.tsx`

**Seed and docs**

- `prisma/seed.ts`
- `docs/SETUP.md`
- `docs/ARCHITECTURE.md`
- this report

**Tests**

- `tests/unit/youtube.test.ts` (new)
- `tests/unit/db-errors.test.ts` (new)
- `tests/integration/kits.test.ts` (new YouTube publish test)

No dependencies were added.

## 6. Test results

| Check | Result |
| --- | --- |
| `npm run typecheck` (`next typegen && tsc`) | Pass |
| `npm run lint` | Pass |
| Unit tests | 41 pass, including 7 YouTube and 4 database-error tests |
| Integration tests, real Postgres (`quenori_collab_test`) | 29 pass. The new test publishes a YouTube + TikTok kit through the real email-code flow and checks the `YOUTUBE` rows, the public model and trust label, that the directory lists it only after opt-in, and the sitemap. |
| `npm run build` | Pass, 58/58 pages. `/explore` stays static (1h). `/youtube/[username]` and its OG image are built. |

**Browser checks** (headless Edge, desktop 1440×900 and mobile 390×844):

- `/explore` loads, shows the 7-option platform filter, and wraps on mobile. The
  outage notice renders when Postgres is stopped, and the page recovers when it is
  restarted.
- Existing routes all return 200 with correct titles: `/@demo.noor`,
  `/x/demo.jonas`, `/insta/demo.noor`, `/linkedin/demo.jonas`, `/tiktok/demo.mira`,
  `/fb/demo.mira`, and the OG images. `/u/…` still 308-redirects to `/@…`.
- `/youtube/demo.mira` was served by a production build pointed at the seeded test
  database:
  - desktop and mobile render with no horizontal overflow and no console errors;
  - the OG image renders;
  - unknown usernames return 404.
- The `/create` flow: choose YouTube, paste a `youtube.com/@…` link, enter numbers
  (`4:12` is read as 4m 12s), then Preview shows The Channel. Publish is still
  blocked until the numbers are confirmed and a username is set, as before.
- The `/create` insight was absent after the fix and present on the original code.
- One visual bug was found and fixed: the brand name in the new 16:9 tile overlapped
  the views badge.

## 7. Remaining blockers and follow-ups

1. **Neon connection strings.** Pending from you; follow section 4.
2. **Same insight family on public kit routes (existing before this work).**
   `/u`, `/x`, `/insta`, `/linkedin`, `/tiktok`, `/fb` and the new `/youtube` read
   `params` in `generateViewport()`, for a per-kit browser theme colour, and in
   `PublicKit` outside Suspense. The dev overlay reports this when those pages load.
   Fixing it is a product choice: drop the per-kit theme colour for a static
   viewport, or set `instant = false` on those routes. Not changed here.
3. **Local runtime is Bun, not Node.** This machine runs everything through Bun's
   `node` shim; `package.json` asks for Node ≥ 20.9.
   - One of four production builds crashed inside Bun while generating pages
     (segfault in the native `sharp`/libvips addon). It is a Bun bug; retries passed.
   - `npm run db:local` under Bun exited silently while Postgres was recovering. Its
     `onLog` handler discards output, so there was no message.
   - Installing Node 20+ locally is recommended. Vercel builds with Node.
4. **The local Postgres was started with `pg_ctl`, not `npm run db:local`.** It is
   still running in the background on port 54329.
   - To stop it:
     `node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe stop -D .data/pg -m fast`
   - Then use `npm run db:local` as usual.
5. **Your development database has no YouTube demo.** `npm run db:seed` would add one.
   It deletes and recreates only the three `@demo.invalid` demo accounts. It was not
   run on your development database without your go-ahead.
6. **Not browser-verified:** the `/studio/edit` Suspense change needs a signed-in
   session. Typecheck and build cover it.
7. **YouTube analytics are not officially verified.** A real "Platform-connected"
   level would need the YouTube Analytics API, OAuth and app review (see "Not
   included" in `docs/SETUP.md`).
8. **Nothing was committed or pushed.** The changes are in the working tree for your
   review.
