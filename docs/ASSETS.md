# Pictures

No picture is stored in this repository or re-hosted. Pages link to these servers, which are listed in `img-src` in `next.config.ts`.

| Server | Used for | Terms |
|---|---|---|
| ddragon.leagueoflegends.com | League of Legends champions, items, runes, spells | Riot's developer policy and "Legal Jibber Jabber": free fan projects, with the statement that Riot does not endorse them |
| cdn.cloudflare.steamstatic.com | Dota 2 heroes and items | Valve's art; no written licence for third parties. Common practice for fan tools |
| shared.akamai.steamstatic.com | Covers of games sold on Steam | Publishers' store art; no written licence for third parties |
| raw.githubusercontent.com/wfcd/warframe-items | Warframe weapons, frames, mods, arcanes | Digital Extremes' art from the community WFCD repository; DE allows non-commercial fan sites |
| enka.network | Genshin Impact and Zenless Zone Zero | HoYoverse's art through a community service; no written licence |
| static-cdn.jtvnw.net | Covers of games not sold on Steam | Twitch's box art; no written licence for third parties |
| raw.githubusercontent.com | Warframe (WFCD), Pokémon (PokeAPI sprites), Heroes of the Storm (heroes-talents), Isaac (RebirthItemTracker), Crawl, Wesnoth, Honkai: Star Rail (StarRailRes), Arknights, Stardew Valley, Titan Quest, Epic Seven, Helldivers 2, Last Epoch, Lineage II and Torchlight II (their source repositories) | Each repository's licence covers its code and files, not the publisher's rights in the art |
| static.runelite.net, static.divine-pride.net, api.dofusdb.fr, swarfarm.com, palsphere.app, eldenring.fanapis.com, repoe-fork.github.io, akmweb.youngjoygame.com | Old School RuneScape, Ragnarok Online, Dofus, Summoners War, Palworld, Elden Ring, Path of Exile 1 and 2, Mobile Legends | Publishers' art through community services; no written licence |
| static.wikia.nocookie.net, cdn.fireemblemwiki.org | Items of games without another source (Dark Souls, Diablo, Persona, SMT, Dragon Quest, Fire Emblem, Monster Hunter, Yu-Gi-Oh and others), the lead picture of each wiki page | Publishers' art uploaded by wiki editors; no licence for third parties. Fandom answers only requests that carry a Referer |
| upload.wikimedia.org, thumb.wikimedia.org, tr.rbxcdn.com | Covers not found on Steam or Twitch: Wikipedia article pictures and Roblox experience icons | Box art is used on Wikipedia under fair use, which does not extend to us; Roblox icons belong to their creators |
| wow.zamimg.com, www.bungie.net | World of Warcraft icons; Destiny 2 icons | Blizzard art served by Wowhead; Bungie's own public files |

The project is free and non-commercial. A rights holder's request removes the pictures: delete the game's line in `src/assets/steam.ts` or its file in `data/assets`.

`npx tsx scripts/assets/build.ts` rebuilds item manifests; `npx tsx scripts/assets/steam.ts` then `npx tsx scripts/assets/covers.ts` rebuild covers. `build.ts` takes game slugs to rebuild only those; run `npx tsx scripts/assets/extra.ts <slug>` afterwards to refill what `scripts/assets/extra/` adds. Some of those are pictures of the type, not of the item: weapon and armour icons in Monster Hunter, gear slots in Diablo IV, Last Epoch and Lords of the Fallen, move types in Pokémon. Wiki pictures (`scripts/assets/wiki.ts`) only come from wikis whose robots rules do not refuse bots; Fire Emblem Wiki is asked no faster than every ten seconds. Items still without a picture show their game's cover behind a glyph.
