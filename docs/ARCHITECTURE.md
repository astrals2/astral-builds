# Architecture

One Next.js application and one Postgres database. Calculations are pure functions shared by the server, the browser, the worker and the tests.

## Where data lives

| What | Where |
|---|---|
| Games, items, sources, platform builds, shipped guides | Files in `data/`, deployed with the site (`src/modules/catalogue.ts`) |
| Accounts, community builds, ratings, comments, favourites, collections, moderation, import history | Postgres |

`npm run build` writes `data/generated/` (not in Git): the metrics and card of every platform build, and item names for search. `src/modules/public-builds.ts` puts platform and community builds together. A platform build gets a database row only when someone rates, saves, copies, comments on or reports it, or a moderator hides it.

Cached public pages (home, game, hubs, items, series, platform builds, sitemaps) show the catalogue only: from the database they ask just which platform builds a moderator hid. Community builds and ratings appear in the pages rendered per request, on their own pages and, as addresses, in the sitemap. Without the database all of that is left out (`src/db/optional.ts`).

`data/hidden.json` lists `game/slug` of platform builds that must stay hidden on a server that cannot ask the database. Add a build there when a moderator hides it.

`DATABASE_OFF=1` stops optional reads and counting while the database is blocked. `NEXT_PUBLIC_ANALYTICS=off` stops counting only.

```
data/games/*.json   reviewed datasets, one per game
scripts/ingest      reads outside sources, writes data/games
src/core            contracts, engine, analysis, optimizer, build completion, tiers, diff. Names no game
src/games           one adapter per game, the registry, the catalogue, tier list definitions
src/db              client (embedded or remote Postgres), migrations
src/modules         business rules: auth, builds, community, ingestion, items, search, admin
src/server          glue to Next: session, server actions, page helpers
src/components      interface; the interactive ones run in the browser
src/app             routes
```

Dependencies point one way: `app → components/server → modules → core`, and `games → core`. Modules take a `Db` argument, so tests run them without Next.

## How a number is made

`evaluate(adapter, config, items, aux)` validates the setup and calculates the metrics. The builder, simulator and comparison call it in the browser. When a build is saved, the server calls it again and stores its own result; numbers sent by a browser are ignored. `analysis.ts` removes one item at a time to show what each is worth, and tries replacements to list alternatives.

The optimizer is a local search with restarts inside a Web Worker. Small searches check every combination and say so; the rest report the best result found, not a proven maximum. When nothing meets the limits, the page says that instead. The same input always gives the same result.

## Rendering

- Game, build, item, class, series, guide and creator pages are generated on first request and cached for a month; the home page for a day. A change to a community build or a rating empties that build's page and its author's. Hiding a platform build empties its game.
- Links do not prefetch (`src/components/link.tsx`): a list would otherwise render every page it names.
- Titles, sitemaps and what may be indexed: `docs/SEO.md`.
- Pages with filters or accounts are rendered per request.
- Personal state on cached pages comes from `/api/me`, so a cached page never holds anybody's data.
- The build does not open the database.
- A platform build page generated while the database is unreachable stays without its rating until its cache is emptied: a change to it, a month, or a new deployment.

## Languages

English has no prefix; `/pt-br` and `/es` do. `src/proxy.ts` rewrites plain addresses to the English route. The English sentence is the message key. Game terms, validation messages, guides and build text are English only, and the page says so.

## Decisions worth knowing

| Decision | Reason | Cost |
|---|---|---|
| Embedded Postgres (PGlite) in development | Same SQL and row level security with nothing to install | One process at a time |
| Own email and password sign-in | Works with any Postgres and in tests, with no outside service | No password reset by email yet; no social sign-in |
| Datasets in Git | Every data change is reviewed as a diff | Files of several megabytes |
| Plain SQL, no ORM | Policies and queries stay visible | Row types are written by hand |
| Policy without a nonce for scripts | Cached pages cannot carry a per-request nonce | `unsafe-inline` for scripts; user text is always rendered as text |
| The catalogue is read from files, not the database | Reading it from Postgres used up the data transfer of the hosting plan and took the whole site down | A data change needs a deployment; removed items are no longer shown; every server holds the index in memory |
| Search in the application | It covers files and database alike, with the measures of `pg_trgm` (`src/core/trigram.ts`) | It reads every name on each search; a dedicated engine may be needed at a much larger scale |
