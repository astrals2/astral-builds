# Search engines

Nothing here is written by hand for one game. A new game, class, character or build gets its page, title, links and sitemap entry from the data and the adapter.

## Pages

| Level | Address | Listed when |
|---|---|---|
| Site | `/`, `/games`, `/builds`, `/guides` | Always. Filters and later pages of `/builds` are not |
| Series | `/series/pokemon`, `/series/pokemon/gengar` | The character has builds in two or more games of the series |
| Game | `/games/destiny-2` and its lists and tools | The game is available. Simulator, comparison and data updates are not listed |
| Class, category | `/games/destiny-2/builds/class/hunter` | At least 2 builds, and at most 90% of the game's builds |
| Character, weapon | `/games/pokemon-scarlet-violet/items/gengar` | A build uses it, or it has 60 characters of text |
| Build | `/games/warframe/builds/soma-prime-sustained-damage` | Published, and current or awaiting review |

A page that is not listed still opens for visitors: it says `noindex, follow`. Something that does not exist answers 404. Drafts also answer 404, and their author is shown the way back to them in the browser.

- `src/core/browse.ts` holds the rules: what splits a game, what deserves a page, what a list's query means.
- `src/modules/browse.ts` counts in the database. `src/modules/listed.ts` says which builds may be listed; pages and sitemap share it.
- `src/modules/seo.ts` writes titles and descriptions. `meta()` in `src/server/page.ts` adds canonical address, languages and picture.

## Rules

- **One address per page.** `?page=2` is an address of its own. Filters are `noindex` without a canonical. Names we do not know, such as `utm_source`, change nothing. Never put a random value in a link: it creates endless addresses.
- **Languages.** `hreflang` appears only on translated pages. Text of items, builds and guides is English only, so their Portuguese and Spanish pages name the English address as canonical.
- **robots.txt** blocks only `/api/`. A page with `noindex` must stay open, or crawlers never read it.
- **Dates.** An item has `lastmod` only when `item_changes` records a real difference: an import stamps every item it reads.
- **Titles promise what the page has.** An item says "Builds" only when a build is about it.

## Sitemaps

`/sitemap.xml` is the index, and its address never changes. It lists `pages`, `games`, `browse`, `guides`, then `builds-<game>` and `items-<game>`, with 10,000 rows per file (`_2`, `_3` for more). They are made on request from counts and one game at a time, and the CDN keeps them for 1 hour (index) or 12 hours (files). No file is written at build time.

## Cache

Pages are made on first visit and kept for a week. Each carries the tag of its game (`gameTag`), because each calls `gameOr404`. Saving, rating or hiding a build empties the cache of that game only. The weekly import does the same for games that changed in the last 8 days. A page that shows several games must call `gameOr404` for each, or be in `SHARED_PAGES`.

After loading data with a script, call `/api/cron/ingest` with the secret, or deploy: otherwise cached pages can be up to a week old.

## Extending

- **New game:** nothing to do. A setting called `class` splits its builds. For another setting, name it in the adapter: `browseBy: ['element']`. If a category label means nothing alone ("Role"), give it `browse: false`.
- **PvE and PvP pages:** they appear when builds have such a category or setting. The data has none for Destiny 2 today.
- **New series:** add it to `src/games/series.ts`. The items must have the same id in every game.
- **New kind of page:** call `meta()`, add it to `src/modules/sitemap.ts` under the same condition, link to it, and extend `tests/e2e/seo.spec.ts`.

## Search Console

Submit `/sitemap.xml` once. Use URL inspection for a few pages after a release. "Discovered, not indexed" is normal for a new site with many pages. The Indexing API is only for job and livestream pages: do not use it.
