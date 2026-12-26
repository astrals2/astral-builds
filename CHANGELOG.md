# Changelog

## 0.1.0 (unreleased)

First version.

- Fixed: the site stopped opening when the database reached its transfer limit. Games, items, platform builds and guides are now read from files; the database holds only accounts and what people publish. The administrator's dataset upload, game status and "add game" forms are gone: the catalogue changes through Git.
- 51 games with builds. Added: the nine mainline Pokémon generations, Torchlight II, Ragnarok Online, Lineage II, Palworld, Terraria and the games listed in `docs/progress/COMPLETED_GAMES.json`.
- Search engines: pages for classes, categories and series; character and weapon pages that show their builds; titles and descriptions made from the data; sitemaps by game that list only pages worth finding. See `docs/SEO.md`.
- Fixed: a missing build answered 200, list links changed on every visit, and one saved build emptied the cache of every game.
- Build origins are named Data optimized, Community verified and Experimental.
- `npm run update-data` fetches the sources, keeps a report and rebuilds only the games that changed.
- Fixed: a game that gained data stayed "awaiting data" in a database seeded earlier.
- Candidate queue of games and licence notices for the data (`data/NOTICE.md`).
- Every published build is complete: no slot is empty if a legal item in the data could fill it, and each guide says why each item was chosen.
- Elden Ring armour, talismans and ashes of war; Warframe mods, auras, stances, Exilus mods and arcanes; Genshin Impact artifact main stats, substat rolls and four-piece sets; Destiny 2 abilities and stat mods; Master Rank weapons in Monster Hunter: World.
- Catalogue of 100 games with an honest status for each.
- Datasets and calculations for Elden Ring, Monster Hunter: World, Monster Hunter Wilds, Warframe and Genshin Impact; stats for Destiny 2; an early Helldivers 2 adapter.
- Builder, simulator, optimizer in a Web Worker, comparison, calculated tier lists, item encyclopedia, guides and data history.
- Accounts, drafts, publishing, revisions, ratings, favourites, collections, comments, follows, notifications, reports, moderation and administration.
- English, Brazilian Portuguese and Spanish; dark and light themes.
- Data pipeline with allowlist, validation, differences, provenance and human review.
