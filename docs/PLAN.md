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
| 7. Independent review and fixes | Done; see the end of this file |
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

## Independent review (2026-12-21)

A reviewer with no part in the work read the branch. No critical findings; eleven important ones, all fixed. Each has a test that failed first, except the wider cache refresh, the upload limit, the draft deletion and the paging, which browser tests now cover, and the data workflow, which has not run.

- Genshin physical hits used the elemental bonus and could react.
- Seeding, and "Mark as current", could call a build current without recalculating or reviewing it.
- A changed item did not flag builds when no number moved.
- The optimizer did not say when nothing met the limits, and kept items the player does not own.
- Contributors could replace a published guide.
- Deleting an account left an email key, a handle and notifications behind.
- Hidden builds stayed listed on cached creator and item pages.
- Community formulas were labelled as calculated.
- The dataset upload rejected files over 1 MB.
- Drafts could not be deleted, and lists stopped at 30 builds.

Six findings graded minor were fixed too, because they affect honest numbers or hidden content: comments on unpublished builds, "outdated" weakening by itself, the moderator's note being overwritten, hidden element in Monster Hunter: World, failures masked in the data workflow, and wrong claims in the documentation.

### Deferred

- Followers are not told about builds first saved as drafts.
- "Save draft" on a published build unpublishes it without a warning.
- There is no button to restore a hidden build or comment.
- Seeding overwrites a moderator's edit to a seeded guide.
- The last-administrator check counts suspended administrators, and two could demote each other at once.
- The "Verified" badge stays, without its date, after a data change flags the build.
- An early click on Follow can undo an existing follow, and its errors are not shown.
- Very long bracket sequences are slow in the Markdown reader (1.2 s for 40,000 characters; the limit is 20,000 for builds).
- A build saved during an import is rechecked only at the next one.
- The site starts without `RATE_LIMIT_SALT`, which weakens the pseudonyms.
