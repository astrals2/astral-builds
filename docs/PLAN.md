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

- Ruling (2026-12-26): the catalogue is read from the deployed files; the database holds only what people create. The owner asked for it after the hosting plan's data transfer limit took the site down. Cost if wrong: data changes need a deployment.

- Ruling (2026-12-28): cached public pages no longer read community builds, ratings or item history, after the Neon and Vercel quotas ran out. Cost if wrong: community builds are harder to find on game, item and series pages.
- Ruling (2026-12-28): without the database the catalogue stays and everything people wrote disappears; platform builds hidden by a moderator stay hidden from the server's last answer and from `data/hidden.json`. Cost if wrong: a hidden build missing from that file returns on a new server.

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

## Complete builds (2026-12-21)

The owner asked for every published build to be complete. A build is complete when no empty slot is left that a legal item in the data could fill. `tests/unit/builds.test.ts` checks exactly that.

| Step | Content |
|---|---|
| 1 | Test for completeness; delete the nine empty Destiny 2 builds, also from the database |
| 2 | `completeBuild` in `src/core/complete.ts`: fill what the main search leaves empty, one stated reason at a time |
| 3 | Monster Hunter: armour by defence; World moves to MHWorldData (MIT), which has Master Rank weapons |
| 4 | Warframe: frame by effective health, with its mods, aura and arcanes; weapon arcane, stance and Exilus |
| 5 | Genshin Impact: artifact main stats, substat rolls and four-piece sets |
| 6 | Elden Ring: armour, talismans and ash of war |
| 7 | Destiny 2: super, abilities, both aspects, every fragment, armour mods and exotics |
| 8 | Regenerate, document, check |

Rulings:

- Each filled slot states why its item was chosen. When no number separates the options, the build says so. Cost if wrong: a pick that looks like a recommendation but is not one.
- Helldivers 2 keeps no builds. The current datasets are CC BY-NC-SA, are copied from that wiki under another label, or were decrypted from the game client. Cost if wrong: one game without builds.
- Elden Ring talismans come from patch 1.10 and leave out the expansion; no licensed source with later values was found. Cost if wrong: a stale talisman value.
- Expansion armour is left out too, because the only source is GPL-3.0. Cost if wrong: 145 missing pieces.
- Every Warframe build uses the same Warframe: the one with the highest effective health once modded, as the owner asked. Cost if wrong: a frame that does not suit the weapon.
- Elden Ring talismans: two for the goal, one for the ash of war, one for staying alive. Four attribute talismans would raise attack rating a little more and leave the character fragile. Cost if wrong: a few points of attack rating.
- Genshin Impact follows the KQM substat standard (2 fixed rolls in every substat and 20 to place), and counts four-piece effects that the character can trigger alone. Cost if wrong: numbers that are too high for a set with low uptime.
- Destiny 2 exotics and abilities are chosen by what their text mentions, then by name. Cost if wrong: a pick with no strength behind it, which the guide says.
