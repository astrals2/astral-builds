import { statGame } from './shared/stat-game'

const URL = 'https://fireemblemwiki.org/wiki/Category:Heroes_stat_pages'
const STATS: [string, string][] = [['hp', 'HP'], ['atk', 'Attack'], ['spd', 'Speed'], ['def', 'Defence'], ['res', 'Resistance']]

export const fireEmblemHeroes = statGame({
  slug: 'fire-emblem-heroes', adapterVersion: '1.0.0', sourceUrl: URL,
  stats: [
    ...STATS.map(([id, label]) => ({ id, label, group: id === 'atk' || id === 'spd' ? 'offence' as const : 'defence' as const, digits: 0 })),
    ...STATS.map(([id, label]) => ({ id: `${id}_growth`, label: `${label} growth rate`, group: 'utility' as const, digits: 0, objective: false as const })),
  ],
  slots: [
    { id: 'class', label: 'Hero', kinds: ['hero'], group: 'Hero', required: true },
    { id: 'weapon', label: 'Weapon', kinds: ['weapon'], group: 'Skills' },
    { id: 'special', label: 'Special', kinds: ['special'], group: 'Skills' },
    { id: 'passive-a', label: 'A skill', kinds: ['passive-a'], group: 'Skills' },
    { id: 'passive-b', label: 'B skill', kinds: ['passive-b'], group: 'Skills' },
    { id: 'passive-c', label: 'C skill', kinds: ['passive-c'], group: 'Skills' },
  ],
  kinds: { hero: 'Heroes', weapon: 'Weapons', special: 'Specials', 'passive-a': 'A skills', 'passive-b': 'B skills', 'passive-c': 'C skills' },
  categories: [{ id: 'infantry', label: 'Infantry' }, { id: 'armored', label: 'Armored' }, { id: 'cavalry', label: 'Cavalry' }, { id: 'flying', label: 'Flying' }],
  limitations: ['Stats are the level 1 values the wiki lists, without weapon or skill bonuses. Level 40 stats are not calculated.', 'Only the last skill of each slot that the hero learns is offered. Inherited skills, weapon refines, seals and merges are not included.', 'Skill effects are not in the data and nothing is simulated.', 'This is the hero’s own kit, not a build proven by players.'],
})
