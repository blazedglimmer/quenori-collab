# Setting up Quenori Collab

How to run the app locally and deploy it to `collab.quenori.com` on Vercel. For how
the system works, see [ARCHITECTURE.md](./ARCHITECTURE.md).

## Requirements

- Node.js 20.9 or newer
- PostgreSQL 15+ (Neon in production; an embedded server is included for development)

## Local development

```bash
npm install
cp .env.example .env          # defaults work for local development
npm run db:local              # embedded Postgres on port 54329 (leave it running)
npx prisma migrate deploy     # in a second terminal: create the tables
npm run db:seed               # optional: three demo kits under /@demo.noor, /@demo.mira, /@demo.jonas
npm run dev
```

Open http://localhost:3000.

`npm run db:local` must keep running while you develop. If pages that read the database
fail with `PrismaClientKnownRequestError` and code `ECONNREFUSED`, the embedded server
isn't running (for example after a restart or a closed terminal): start it again. After
an unclean shutdown it replays its log for a few seconds before accepting connections.

Without `RESEND_API_KEY`, sign-in and publishing emails aren't sent: the link and code
are printed in the server log and shown on screen in a box marked "Development mode".
This shortcut is disabled in production, where a missing key is an error.

Uploads are written to `.data/storage` (`STORAGE_DRIVER=local`). They're still served
only through `/api/media/{id}`, which checks who is asking.

### Checks

```bash
npm run typecheck
npm run lint
npm test                      # unit tests; integration tests run when a test database is set
npm run build
```

Integration tests write to a separate database. Point `TEST_DATABASE_URL` at one whose
name contains `test` (for the embedded server:
`postgresql://postgres:postgres@localhost:54329/quenori_collab_test`); the tests refuse any
other name, because they delete everything in it. They apply migrations first, then run
the real server actions and route handlers: publishing and verification, look-alike
usernames, editing and media access across accounts, unpublishing, discovery, renames,
moderation, and the cleanup job.

## Production on Vercel

### 1. Database (Neon)

1. Create a Neon project in a region close to your Vercel functions.
2. Copy two connection strings from the dashboard:
   - **Pooled** (host contains `-pooler`) → `DATABASE_URL`, used by the app.
   - **Direct** → `DIRECT_URL`, used by migrations.
3. Migrations run on every deploy (`npm run build:vercel` runs `prisma migrate deploy`
   before `next build`; `vercel.json` sets it as the build command).

Notes:

- Keep both strings exactly as Neon shows them, including `sslmode=require` (and
  `channel_binding=require` if present). Don't add Prisma's `connection_limit` or
  `pgbouncer=true`: the app connects through `@prisma/adapter-pg`, whose pool size is set
  in `src/server/db.ts` (5 per serverless instance in production).
- Migrations must use the **direct** host: `prisma migrate` takes an advisory lock, which
  doesn't hold through the pooler. `prisma.config.ts` uses `DIRECT_URL` and falls back to
  `DATABASE_URL` only when `DIRECT_URL` is unset or empty.
- A fresh database needs nothing beyond `prisma migrate deploy` (it creates every table
  and enum). Check with `npx prisma migrate status` against the direct URL.
- Neon suspends idle computes. The first query after a suspension can fail or be slow
  while it wakes; Explore shows a "temporarily unavailable" notice instead of an error
  page if the database can't be reached, and logs the cause.

### 2. Email (Resend)

1. Add and verify a sending domain, for example `quenori.com` or `mail.quenori.com`.
2. Create an API key with sending access → `RESEND_API_KEY`.
3. Set `EMAIL_FROM`, for example `Quenori Collab <collab@quenori.com>`. The address
   must be on the verified domain.

### 3. Image storage (Cloudflare R2)

1. Create a bucket. Keep public access **off**: images are served through the app,
   which checks visibility and ownership on every request.
2. Create an R2 API token with *Object Read & Write* on that bucket only.
3. Set `STORAGE_DRIVER=r2`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
   `R2_SECRET_ACCESS_KEY` and `R2_BUCKET`.

### 4. Secrets and settings

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | `https://collab.quenori.com` (used for canonical URLs, OG images and email links) |
| `AUTH_SECRET` | `openssl rand -base64 48`. Rotating it invalidates outstanding codes and resets view de-duplication for the day. |
| `CRON_SECRET` | A random string of 16+ characters. Vercel Cron sends it automatically. |
| `ADMIN_EMAILS` | Comma-separated moderator addresses. They can sign in at `/login` and use `/admin`. |
| `ANTHROPIC_API_KEY` | Optional. Enables "Read with AI" for screenshots. Leave empty to turn it off. |
| `AI_EXTRACTION_MODEL` | Optional, defaults to `claude-opus-5-5`. |

Set them for the Production environment (and Preview, with separate database and
bucket, if you use preview deployments).

### 5. Domain

Add `collab.quenori.com` to the Vercel project and create the CNAME record Vercel
shows at your DNS provider. Redeploy after changing `NEXT_PUBLIC_APP_URL`.

### 6. Demo kits (optional)

The demo kits help visitors see what a finished kit looks like. They're labelled as
fictional everywhere, never indexed, and listed separately in Explore. To add them
to production, run the seed once against the direct connection:

```bash
DATABASE_URL="<Neon direct URL>" npm run db:seed
```

Running it again replaces the demo kits. To remove them, delete the users whose email
ends in `@demo.invalid`.

## Operations

- **Cleanup** runs daily at 04:17 UTC (`vercel.json`). It deletes unpublished drafts
  and their uploads, images no longer used by any kit, accounts past their 30-day
  deletion window, and expired sessions, codes, counters and username holds. It logs a
  summary to the function logs. To run it by hand:
  `curl -H "Authorization: Bearer $CRON_SECRET" https://collab.quenori.com/api/cron/cleanup`
- **Moderation**: reports arrive at `/admin`. Taking a kit offline closes its open
  reports and removes it from Explore; restoring brings it back as it was. Every
  decision is recorded with the moderator's email and an optional note.
- **Audit log**: sensitive changes (publishing, username changes, visibility, deletion,
  moderation) are written to the `AuditLog` table with hashed IPs.

## Not included

- **Platform connections.** The "Platform-connected" trust level exists in the schema
  but nothing sets it: it needs official API access (Instagram Graph, LinkedIn,
  TikTok, X and YouTube Analytics developer apps), app review, and token storage. Until then, numbers are
  either self-reported or screenshot-supported.
- **Direct messages on X.** X only deep-links a DM to a numeric account ID, which isn't
  collected, so "Message on X" opens the creator's profile, where the Message button is.
