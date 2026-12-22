import type { Archetype } from '@/core/presentation'

const GAMES: Record<Exclude<Archetype, 'generic'>, string> = {
  arsenal: 'warframe',
  champion: 'league-of-legends dota-2 heroes-of-the-storm mobile-legends-bang-bang pokemon-unite',
  paperdoll: `dark-souls dark-souls-ii dark-souls-iii demons-souls elden-ring lords-of-the-fallen-2023 diablo diablo-ii-resurrected diablo-iii diablo-iv path-of-exile
    path-of-exile-2 last-epoch torchlight-ii titan-quest world-of-warcraft world-of-warcraft-classic ragnarok-online lineage-ii mu-online ultima-online old-school-runescape
    neverwinter dofus wakfu adventurequest-worlds terraria monster-hunter-world monster-hunter-rise monster-hunter-wilds monster-hunter-generations-ultimate`,
  loadout: 'destiny-2 helldivers-2 battlefield-6 rainbow-six-siege borderlands-2 tom-clancys-the-division-2',
  party: `genshin-impact honkai-star-rail zenless-zone-zero punishing-gray-raven arknights epic-seven summoners-war-sky-arena tower-of-fantasy fire-emblem-heroes
    fire-emblem-three-houses unicorn-overlord persona-3 persona-3-reload persona-4 persona-4-golden persona-5 persona-5-royal shin-megami-tensei-iii-nocturne
    shin-megami-tensei-iv shin-megami-tensei-v shin-megami-tensei-v-vengeance soul-hackers-2 pokemon-red-blue-yellow pokemon-gold-silver-crystal
    pokemon-ruby-sapphire-emerald pokemon-diamond-pearl-platinum pokemon-black-white pokemon-x-y pokemon-sun-moon pokemon-sword-shield pokemon-scarlet-violet`,
  deck: 'yugioh-duel-links yu-gi-oh-master-duel sorcery-contested-realm',
}
const ARCHETYPE = new Map(Object.entries(GAMES).flatMap(([a, slugs]) => slugs.split(/\s+/).map((s) => [s, a as Archetype] as const)))

export const archetypeOf = (slug: string): Archetype => ARCHETYPE.get(slug) ?? 'generic'
