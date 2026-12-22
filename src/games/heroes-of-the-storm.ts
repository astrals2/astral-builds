import type { GameItem, MetricDef } from '@/core/types'
import { statGame } from './shared/stat-game'

const URL = 'https://github.com/heroespatchnotes/heroes-talents'
const LEVELS = [1, 4, 7, 10, 13, 16, 20]
const TIERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
const metric =(id: string, label: string): MetricDef => ({ id, label, format: 'number', group: 'utility', higherIsBetter: true, provenance: 'calculated', digits: 0, objective: true, formula: id })
const links = (i: GameItem, skill: string) => (i.data?.links as string[] | undefined)?.includes(skill) ?? false

export const heroesOfTheStorm = statGame({
  slug: 'heroes-of-the-storm', adapterVersion: '1.0.0', sourceUrl: URL, stats: [],
  slots: [{ id: 'class', label: 'Hero', kinds: ['hero'], group: 'Hero', required: true }, { id: 'skill', label: 'Main ability', kinds: ['ability'], group: 'Hero', required: true },
    ...LEVELS.map((level, i) => ({ id: `talent-${i + 1}`, label: `Level ${level} talent`, kinds: [`talent-${TIERS[i]}`], group: 'Talents' }))],
  kinds: { hero: 'Heroes', ability: 'Abilities', ...Object.fromEntries(LEVELS.map((level, i) => [`talent-${TIERS[i]}`, `Level ${level} talents`])) },
  categories: [{ id: 'ability', label: 'Ability focus' }],
  limitations: ['The count says only that the data links a talent to the ability. It does not measure how strong the talent is, and these builds are not proven by players.', 'Damage, healing, cooldowns and quest progress are not calculated.', 'Where no talent of a level is linked to the ability, the choice is free.', 'The source may be older than the current balance patch.'],
  metrics: [metric('linked', 'Talents linked to the main ability'), metric('quests', 'Quest talents')],
  formulas: [{ id: 'linked', name: 'Linked talents', expression: 'Number of chosen talents the data links to the main ability', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'linked', meaning: 'The ability is listed in the ability links of the talent' }] },
    { id: 'quests', name: 'Quest talents', expression: 'Number of chosen talents marked as quests', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'quest', meaning: 'The data marks the talent as a quest' }] }],
  derive(_t, ctx) {
    const skill = ctx.equipped.skill?.id, chosen = LEVELS.flatMap((_, i) => ctx.equipped[`talent-${i + 1}`] ?? [])
    return { linked: skill ? chosen.filter((i) => links(i, skill)).length : null, quests: chosen.filter((i) => i.data?.quest === true).length }
  },
})
