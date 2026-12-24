# Architecture

One Next.js application and one Postgres database. Calculations are pure functions shared by the server, the browser, the worker and the tests.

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

- Game, build, item, class, series, guide and creator pages are generated on first request and cached for a week. A change empties the cache of its game only.
- Titles, sitemaps and what may be indexed: `docs/SEO.md`.
- Pages with filters or accounts are rendered per request.
- Personal state on cached pages comes from `/api/me`, so a cached page never holds anybody's data.
- The build does not open the database.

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
| Items kept as one compressed row for each game (`game_items`, `src/modules/item-store.ts`) | The items of a game are read together, and take about a twentieth of the space of one row each. Removed items stay in the pack, marked | SQL cannot look inside: filters and item search run in the application, on packs kept in memory |
| Search in Postgres (`pg_trgm`) | Typo tolerance with no extra service | A dedicated engine may be needed at a much larger scale |
