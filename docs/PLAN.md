# Plan and progress

The specification is the founding brief of 2026-12-21. `PRODUCT.md` summarises it.

| Step | State |
|---|---|
| 1. Contracts, engine, analysis, optimizer | Done |
| 2. Data pipeline and seven adapters | Done |
| 3. Database, row level security, accounts, community, moderation | Done |
| 4. Interface, three languages, two themes | Done |
| 5. Browser tests, accessibility, Postgres driver test | Done |
| 6. Automation and documentation | Done; workflows have not run on GitHub yet |
| 7. Independent review and fixes | See the end of this file |
| 8. Deployment | Not started; needs the owner's accounts and approval |

## Decisions

- Ruling: six games available instead of ten. Path of Exile 2, Deepwoken and Blox Fruits have no source that can be used, and Helldivers 2 data is stale. Cost if wrong: less content at launch.
- Ruling: Monster Hunter: World data is used although its licence is undeclared: facts only, no images. Cost if wrong: that game must be removed.
- Ruling: own email sign-in instead of Supabase Auth, so it works with any Postgres and is testable offline. Cost if wrong: a migration of accounts.
- Ruling: embedded Postgres for development, because the machine has no Docker or server. Cost if wrong: small; the production driver has its own test.
- Ruling: datasets are published only from reviewed files. Cost if wrong: data can lag a patch until a person merges it.
- Ruling: no tier list for Genshin Impact, Destiny 2 or Helldivers 2. Cost if wrong: a missing page, rather than a misleading one.
- Ruling: Warframe weapons that deal only Void damage are excluded as Drifter weapons. Cost if wrong: a normal weapon would be missing.
- Ruling: guides, build text and validation messages stay in English, labelled. Cost if wrong: a weaker experience in Portuguese and Spanish.
- Ruling: content policy without a nonce, to keep cached pages. Cost if wrong: weaker protection if an injection bug appears.
- Ruling: the visual direction was chosen without a round of options with the owner. Cost if wrong: restyling; colours are tokens in one file.
