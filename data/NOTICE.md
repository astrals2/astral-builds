# Licences of the files in this folder

The files in `data/` hold facts about games. Game names and content belong to their publishers. These notices do not change the licence of the rest of the project. `docs/progress/LICENSES.md` lists every source.

This project is free and non-commercial.

| Files (`games/` and the matching `builds/`) | Source | Terms | What we do to comply |
|---|---|---|---|
| `ragnarok-online` | rAthena | GPL-3.0 | Stays under GPL-3.0 (`licences/GPL-3.0.txt`). Changed by us: fields selected and converted to JSON by `scripts/ingest/sources/ragnarok-online.ts`, which is the source form. |
| `battle-for-wesnoth` | wesnoth/wesnoth | GPL-2.0-or-later | Same as above, with `scripts/ingest/sources/battle-for-wesnoth.ts`. |
| `heroes-of-the-storm` | heroespatchnotes/heroes-talents | MIT | Credit and link to the repository. |
| `cataclysm-dda` | CleverRaven/Cataclysm-DDA | CC BY-SA 3.0 | Credit the Cataclysm: Dark Days Ahead contributors, link the repository and share adapted data under the same licence. Changed by us: fields selected and converted to JSON by `scripts/ingest/sources/cataclysm-dda.ts`. |
| `yu-gi-oh-master-duel` | YGOPRODeck API | Free to use (API guide) | Credit and link to https://ygoprodeck.com. Card names and text © Konami; this project is not affiliated. No card images. |
| `fire-emblem-heroes` | [Fire Emblem Wiki](https://fireemblemwiki.org/wiki/Category:Heroes_stat_pages), its contributors | GFDL 1.3 (`licences/GFDL-1.3.txt`) | Both files stay under GFDL 1.3, with no invariant sections or cover texts. Attribution and a link to each hero's page. Changed by us: fields selected and converted to JSON by `scripts/ingest/sources/fire-emblem-heroes.ts`. Fire Emblem © Nintendo / Intelligent Systems; this project is not affiliated. No images. |
| `arknights` | [PRTS wiki](https://prts.wiki), its contributors | CC BY-NC-SA 4.0 | Attribution and a link to each operator's page, non-commercial use, adapted data shared under the same licence. Changed by us: fields selected and converted to JSON by `scripts/ingest/sources/arknights.ts`. Arknights © Hypergryph; this project is not affiliated. No images or story text. |
| `world-of-warcraft` | simulationcraft/simc, profiles | GPL-3.0 (`licences/GPL-3.0.txt`) | Stays under GPL-3.0. Changed by us: fields selected and converted to JSON by `scripts/ingest/sources/world-of-warcraft.ts`. World of Warcraft © Blizzard Entertainment; this project is not affiliated. No images. |
| `demons-souls` | [Demon's Souls English Wiki](https://demonssouls.wikidot.com), its contributors | CC BY-SA 3.0 | Credit and a link to each source page, adapted data shared under the same licence. Changed by us: fields selected and converted to JSON by `scripts/ingest/sources/demons-souls.ts`. Demon's Souls © Sony Interactive Entertainment and FromSoftware; this project is not affiliated. No images. |
| `adventurequest-worlds` | [AQW Wiki](https://aqwwiki.wikidot.com), its contributors | CC BY-SA 3.0 | Credit and a link to each class page, adapted data shared under the same licence. Changed by us: fields selected and converted to JSON by `scripts/ingest/sources/adventurequest-worlds.ts`. AdventureQuest Worlds © Artix Entertainment; this project is not affiliated. No images. |
| `punishing-gray-raven` | [GRAY RAVENS wiki](https://grayravens.com), its contributors | CC BY-SA 4.0 | Credit and a link to each character page, adapted data shared under the same licence. Changed by us: recommended sets selected and converted to JSON by `scripts/ingest/sources/punishing-gray-raven.ts`. Punishing: Gray Raven © Kuro Games; this project is not affiliated. No images. |
| `mu-online` | [OpenMU](https://github.com/MUnique/OpenMU) | MIT | Copyright 2017 MUnique. MIT permission notice applies. Changed by us: item definitions read from C# and converted to JSON by `scripts/ingest/sources/mu-online.ts`. MU Online © Webzen; this project is not affiliated. |
| `ultima-online` | [ServUO](https://github.com/ServUO/ServUO) | [GPL-2.0](https://github.com/ServUO/ServUO/blob/pub57/LICENSE) | Stays under GPL-2.0. Changed by us: item classes read from C# and converted to JSON by `scripts/ingest/sources/ultima-online.ts`. Ultima Online © Electronic Arts; this project is not affiliated. No images. |
| `diablo` | [DevilutionX](https://github.com/diasurgical/DevilutionX) | [Sustainable Use License 1.0](https://github.com/diasurgical/DevilutionX/blob/master/LICENSE.md) | Non-commercial use and free distribution only; anyone receiving the data gets these terms too. Changed by us: tables read and converted to JSON by `scripts/ingest/sources/diablo.ts`. Diablo © Blizzard Entertainment; this project is not affiliated. |
| `torchlight-ii` | Faust404/Torchlight-2-Database | GPL-3.0 | Same as above, with `scripts/ingest/sources/torchlight-ii.ts`. |
| `terraria` | Official Terraria Wiki, through Terraria-Dataset | CC BY-NC-SA | Attribution to the wiki, non-commercial use, adapted data shared under the same licence. |
| `palworld` | PalSphere | PalSphere Data License | Credit and link to https://palsphere.app, non-commercial use. |
| `pokemon-*` | Pokémon Showdown | MIT | Copyright (c) 2011-2026 Guangcong Luo and other contributors. MIT permission notice applies. |
| `lineage-ii` | pmbstyle/L2Solo | Apache-2.0 | Attribution. Changed by us: fields selected and converted to JSON. |
| `assassins-creed-odyssey`, `assassins-creed-valhalla` | [Assassin's Creed Wiki](https://assassinscreedwiki.accesstheanimus.com/wiki/Assassin%27s_Creed_Wiki:CST/Weapons), its contributors | CC BY-SA 4.0 (the wiki's copyright page also names GFDL 1.2+) | Credit and link, adapted data shared under the same licence. Changed by us: table rows converted to JSON by `scripts/ingest/wikitable.ts`. Assassin's Creed © Ubisoft; this project is not affiliated. No images. |
| `unicorn-overlord` | [Unicorn Overlord Wiki](https://unilord.miraheze.org), its contributors | CC BY-SA 4.0 | Credit and link, adapted data shared under the same licence. Changed by us: table rows converted to JSON by `scripts/ingest/html.ts`. Unicorn Overlord © ATLUS / Vanillaware; this project is not affiliated. No images. |
| `persona-3`, `persona-3-reload`, `persona-4`, `persona-4-golden`, `persona-5`, `persona-5-royal` | [megaten-fusion-tool](https://github.com/aqiu384/megaten-fusion-tool) | The Unlicense | None required; credited and linked. Persona © Atlus / SEGA; this project is not affiliated. No images. |
| `shin-megami-tensei-v`, `shin-megami-tensei-v-vengeance` | [megaten-fusion-tool](https://github.com/aqiu384/megaten-fusion-tool) | The Unlicense | None required; credited and linked. Shin Megami Tensei © Atlus / SEGA; this project is not affiliated. No images. |
| `dragon-quest-iii-hd-2d`, `dragon-quest-ix`, `dragon-quest-xi` | [Dragon Quest Wiki](https://dragon-quest.org), its contributors | CC BY-SA 3.0 | Credit and link, adapted data shared under the same licence. Changed by us: table rows converted to JSON by `scripts/ingest/html.ts`. Dragon Quest © Square Enix; this project is not affiliated. No images. |
| `fire-emblem-three-houses` | [Fire Emblem Wiki](https://fireemblemwiki.org), its contributors | GFDL 1.3 (`licences/GFDL-1.3.txt`) | These files stay under GFDL 1.3, with no invariant sections or cover texts. Attribution and link. Changed by us: table rows converted to JSON by `scripts/ingest/html.ts`. Fire Emblem © Nintendo / Intelligent Systems; this project is not affiliated. No images. |

## Open point
L2Solo is a fork of an older emulator. Whether its item tables came from a GPL data pack was not established.

## If the project ever becomes commercial
`terraria`, `palworld` and `arknights` must be removed or licensed first.
