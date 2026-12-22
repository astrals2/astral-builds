# Maintenance queue

- Pokémon builds: add ability, item, nature and status moves before calling them complete.
- Refresh Terraria data (January 2022).
- Lineage II: class restrictions unknown.
- Demon's Souls: add catalysts, talismans (MagAdjust) and rings.
- Before publishing: add `data/licences/GPL-2.0.txt` (copy of ServUO's LICENSE, needed by `ultima-online`) and point `data/NOTICE.md` to it. The automatic session was not allowed to run `cp`.
- Owner to confirm before publishing: `diablo` comes from DevilutionX under the Sustainable Use License 1.0 (non-commercial, not an OSI licence, silent about the game's own content).
- Ultima Online: shields, which need to know which weapons take both hands.
- Delete `.cache/research/tfd-weapon.json` (not in git): Nexon's terms forbid keeping it, and the automatic session was not allowed to delete files.
- Batch 15: Bash was denied to the scouts for at least part of their run, so most sources were checked by web search and page reads only, not with `scripts/expansion/get.ts`. Check the automatic session's permissions.
- Owner to confirm before publishing: the Assassin's Creed Wiki states CC BY-SA 4.0 in its footer and GFDL on its copyright page. Valhalla there lacks a second hand, shields and armor.
- Batch 17: the scouts were denied Bash again in at least one run, and the main session was denied `node -e`.
- Batch 16: the scouts were denied Bash again, and the main session was denied a chained shell command (single commands ran).
- Batch 18: delete `.cache/research/dd-*.json` (not in git): the Dark and Darker wiki's terms forbid automated requests. The scout, and then the main session before reading the terms, queried its API. Owner may ask the site for permission.
- Batch 18: Bash was again denied to some scouts, and the main session was denied a chained command with `python -I`.
- Batch 19: the main session was denied a `for` loop of downloads (single commands ran).
- Batch 19: girls-frontline could be read from iopwiki (CC BY-SA 3.0) with an importer for rendered tables.
- Delete `.cache/research/dauntless-*.json` once Dauntless is decided (not in git).
