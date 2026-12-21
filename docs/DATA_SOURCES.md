# Data sources

Checked on 2026-12-21. The site shows the same list at `/sources`, from the datasets themselves.

| Game | Source | Licence | Version | Reliability |
|---|---|---|---|---|
| Elden Ring | [elden-ring-weapon-calculator](https://github.com/ThomasJClark/elden-ring-weapon-calculator) | MIT | Regulation 1.17 | High |
| Monster Hunter: World | [mhw-db.com](https://docs.mhw-db.com/) | API code AGPL-3.0; **none declared for the data** | Iceborne | High; no Master Rank weapons |
| Monster Hunter Wilds | [wilds.mhdb.io](https://docs.wilds.mhdb.io/) | GPL-3.0 data repository | Snapshot date | High; does not report the patch |
| Warframe | [WFCD/warframe-items](https://github.com/WFCD/warframe-items) | MIT | Snapshot date | High |
| Genshin Impact | [genshin-db](https://github.com/theBowja/genshin-db) | MIT code; game text © HoYoverse | 5.2.17 | High |
| Destiny 2 | [Bungie manifest](https://bungie-net.github.io/) | Bungie API terms | Manifest version | High; no damage values |
| Helldivers 2 | [helldivers-2/json](https://github.com/helldivers-2/json) | MIT | 2025-02-07 | Low: stale |

Elden Ring starting classes came from [eldenring.fanapis.com](https://eldenring.fanapis.com/docs), which declares no licence. Only the facts were used.

**Needs a lawyer before commercial use:** the undeclared Monster Hunter: World data licence, what GPL-3.0 on Wilds data asks of a service that redistributes it, HoYoverse game text, and Bungie's terms.

## Considered and not used

| Game | Reason |
|---|---|
| Path of Exile 2 | Licence of the datamined exports is unclear for commercial reuse |
| Deepwoken | The usable source needs an API key |
| Blox Fruits | Wiki prose with no structured, licensed values |
| helldivers.wiki.gg | Its robots rules and licence do not allow this use |

## Pipeline

`npm run ingest [game...]`

1. **Permission.** Only HTTPS hosts on the list in `scripts/ingest/http.ts`. Redirects are checked again.
2. **Fetch.** Half a second between requests to a host, retries, a size limit, a one-day cache, a generic user agent.
3. **Normalise and validate** against `src/core/dataset-schema.ts`. Text is cleaned and shortened; it is never executed or treated as instructions.
4. **Guard.** Losing more than a third of the items stops the import.
5. **Compare.** The same facts under a new date are not an update.
6. **Review.** The weekly workflow opens a pull request with the difference. A person merges it.
7. **Publish.** The scheduled endpoint, or `npm run db:seed`, loads the merged files, records what changed and flags affected builds.

No images are copied.

## Known disagreements and gaps

- Monster Hunter critical and sharpness multipliers come from community testing. Values for white and purple sharpness on elements in World were not found in a primary source; they are labelled community.
- Monster Hunter: World cites a Wilds reference for the shared formula.
- Warframe drop chances are not shown; only where an item drops.
- Drifter weapons (such as Sirocco) are left out: they take no Warframe mods, and their base damage would distort comparisons.
