# Deployment

Nothing has been deployed. These steps have been checked only up to the production build and the Postgres driver.

1. Create a Postgres 15+ database (Supabase works). Use the transaction pooler address for the site.
2. Load it from your machine, with a direct connection: `DATABASE_URL=... npm run db:seed`. It creates the tables and records the games; the site reads the catalogue itself from the files it is deployed with.
3. Import the repository in Vercel and set `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET` and `RATE_LIMIT_SALT` (see `.env.example`). Use long random values for the last two.
4. Deploy, create your account, then `DATABASE_URL=... npm run user:role -- <username> admin`.
5. Check `/api/health`, `/sitemap.xml` and one page per game.

`vercel.json` calls `/api/cron/ingest` every Monday to re-check community builds against changed datasets. Check that your plan allows its duration (up to 300 seconds); `npm run db:seed` does the same work by

`ignoreCommand` in `vercel.json` skips a deployment when only `docs`, `tests`, `.github`, `.agent-workspace` or Markdown changed since the last one.

**Storage.** Vercel adds up the size of every deployment it keeps. `outputFileTracingExcludes` in `next.config.ts` leaves out the embedded database and sharp, which production never runs. To keep fewer old deployments, set a retention policy in Project Settings, Security, Deployment Retention.

In the GitHub settings, allow Actions to create pull requests, or the weekly data workflow cannot propose changes.

**Updating.** Run `npm run db:migrate` before deploying code that needs a new migration. Migrations only add; to undo one, write another. Back the database up first.

**Elsewhere.** `npm run build && npm start` on any Node 22+ host, behind a proxy that sets `x-real-ip`.

## Before a public launch

- A trademark search for the name
- Legal review of the data licences in `DATA_SOURCES.md` and of the privacy and terms pages
- An email service, for password reset
- A monitored contact address
