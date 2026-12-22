# Data sources

Checked on 2026-12-21. The site shows the same list at `/sources`, from the datasets themselves.

| Game | Source | Licence | Version | Reliability |
|---|---|---|---|---|
| Elden Ring | [elden-ring-weapon-calculator](https://github.com/ThomasJClark/elden-ring-weapon-calculator) | MIT | Regulation 1.17 | High |
| Elden Ring: armour, talismans, HP and load curves | [ERDB](https://github.com/EldenRingDatabase/erdb) | MIT | Patch 1.10 | High; nothing from the expansion |
| Elden Ring: ashes of war, weapon weight | [Tarnished's Arsenal](https://github.com/FueledByRedBull/tarnisheds-arsenal) | MIT | Regulation 1.17.2 | High |
| Monster Hunter: World | [MHWorldData](https://github.com/gatheringhallstudios/MHWorldData) | MIT for the repository; game data © Capcom | Iceborne | High |
| Monster Hunter Wilds | [wilds.mhdb.io](https://docs.wilds.mhdb.io/) | GPL-3.0 data repository | Snapshot date | High; does not report the patch |
| Warframe | [WFCD/warframe-items](https://github.com/WFCD/warframe-items) | MIT | Snapshot date | High |
| Warframe: which stances a weapon takes | [warframe-public-export-plus](https://github.com/calamity-inc/warframe-public-export-plus) | MIT | Current branch | High |
| Genshin Impact: artifact stat values | [Genshin Optimizer](https://github.com/frzyc/genshin-optimizer) | MIT code; game data © HoYoverse | Current branch | High |
| Genshin Impact | [genshin-db](https://github.com/theBowja/genshin-db) | MIT code; game text © HoYoverse | 5.2.17 | High |
| Destiny 2 | [Bungie manifest](https://bungie-net.github.io/) | Bungie API terms | Manifest version | High; no damage values |
| Helldivers 2 | [helldivers-2/json](https://github.com/helldivers-2/json) | MIT | 2025-02-07 | Low: stale |

Elden Ring starting classes came from [eldenring.fanapis.com](https://eldenring.fanapis.com/docs), which declares no licence. Only the facts were used.

**Needs a lawyer before commercial use:** whether the MIT licence of MHWorldData covers Capcom's text and numbers, what GPL-3.0 on Wilds data asks of a service that redistributes it, HoYoverse game text, and Bungie's terms.

## Added with the catalogue expansion

The full list, with licence and date of verification, is generated in `docs/progress/LICENSES.md`. Obligations are in `data/NOTICE.md`.

| Game | Source | Licence | Note |
|---|---|---|---|
| Pokémon (generations 1 to 9) | smogon/pokemon-showdown | MIT | One set of values per generation |
| Torchlight II | Faust404/Torchlight-2-Database | GPL-3.0 | Read from the game files |
| Ragnarok Online | rathena/rathena | GPL-3.0 | Emulator, not the official game |
| Lineage II | pmbstyle/L2Solo | Apache-2.0 | Emulator; upstream of the item tables not established |
| Palworld | palsphere/palsphere-data | Non-commercial with credit | |
| Terraria | Official wiki through Terraria-Dataset | CC BY-NC-SA | Collected January 2022: outdated |

wiki.gg wikis publish useful tables under Creative Commons, but their robots.txt refuses AI agents. Nothing is collected from them.

## Considered and not used

| Game | Reason |
|---|---|
| Path of Exile 2 | Licence of the datamined exports is unclear for commercial reuse |
| Deepwoken | The usable source needs an API key |
| Blox Fruits | Wiki prose with no structured, licensed values |
| mhw-db.com | Used until 2026-12-21. No licence for the data, no Master Rank weapons, and it left out negative affinity on 88 weapons |
| jerpdoesgames/EldenRingArmorOptimizer | GPL-3.0. It has the expansion's armour. Its 559 base-game pieces equal the ones used here |
| DionathaGoulart/Helldivers-api | Current, but CC BY-NC-SA 4.0: no commercial use |
| Other Helldivers 2 lists | Copied from that wiki under another label, or decrypted from the game client |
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
- Elden Ring: armour effects and talismans count only when the game files mark them as always active. Four pieces have wrong equip flags in those files, so the category field decides the slot. The Ragged set is in the files but cannot be obtained, and is left out.
- Genshin Impact: the numbers of four-piece sets were copied by hand into `src/games/shared/genshin-sets.ts`. A test checks that each one is still in the text of the dataset.
- Destiny 2: old copies of the armour stat mods are still in the manifest without a stat. They are left out.
- Drifter weapons (such as Sirocco) are left out: they take no Warframe mods, and their base damage would distort comparisons.
