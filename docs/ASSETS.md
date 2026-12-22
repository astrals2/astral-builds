# Pictures

No picture is stored in this repository or re-hosted. Pages link to these servers, which are listed in `img-src` in `next.config.ts`.

| Server | Used for | Terms |
|---|---|---|
| ddragon.leagueoflegends.com | League of Legends champions, items, runes, spells | Riot's developer policy and "Legal Jibber Jabber": free fan projects, with the statement that Riot does not endorse them |
| cdn.cloudflare.steamstatic.com | Dota 2 heroes and items | Valve's art; no written licence for third parties. Common practice for fan tools |
| shared.akamai.steamstatic.com | Covers of games sold on Steam | Publishers' store art; no written licence for third parties |
| raw.githubusercontent.com/wfcd/warframe-items | Warframe weapons, frames, mods, arcanes | Digital Extremes' art from the community WFCD repository; DE allows non-commercial fan sites |
| enka.network | Genshin Impact characters, weapons, artifacts | HoYoverse's art through a community service; no written licence |

The project is free and non-commercial. A rights holder's request removes the pictures: delete the game's line in `src/assets/steam.ts` or its file in `data/assets`.

`npx tsx scripts/assets/build.ts` rebuilds item manifests; `npx tsx scripts/assets/steam.ts` rebuilds covers.
