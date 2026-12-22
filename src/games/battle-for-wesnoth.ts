import type { CalcContext, GameItem } from '@/core/types'
import { numbered, statGame, type StatDef } from './shared/stat-game'

const URL = 'https://github.com/wesnoth/wesnoth'
const UNITS = numbered('unit', 'Unit', 6, ['unit'], 'Recruits')
const stat = (id: string, label: string, group: StatDef['group'], objective = true): StatDef => ({ id, label, group, digits: 0, ...(!objective && { objective: false }) })
const cost = (i: GameItem | null | undefined) => i?.stats.cost ?? 0
const others = (ctx: CalcContext, slot: string) => UNITS.filter((s) => s.id !== slot).map((s) => ctx.equipped[s.id])
const overGold = (ctx: CalcContext, slot: string, item: GameItem) => others(ctx, slot).reduce((n, i) => n + cost(i), cost(item)) > Number(ctx.config.inputs.gold)
const thirdCopy = (ctx: CalcContext, slot: string, item: GameItem) => others(ctx, slot).filter((i) => i?.id === item.id).length >= 2

export const battleForWesnoth = statGame({
  slug: 'battle-for-wesnoth', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [{ id: 'class', label: 'Faction', kinds: ['faction'], group: 'Faction', required: true }, ...UNITS],
  kinds: { faction: 'Factions', unit: 'Units' },
  categories: [{ id: 'recruit', label: 'Recruitment' }],
  limitations: ['This is a list of first recruits from level 1 and level 0 units. Leaders, advancements and unit traits are left out.', 'Damage is damage per hit times number of strikes of the best attack of each range. Terrain defence, resistances, time of day and weapon specials are not counted.', 'The planner takes at most two of each unit to keep a mix. The game has no such limit.', 'Upkeep, village income and the map are not modelled.'],
  inputs: [{ id: 'gold', label: 'Gold', group: 'attributes', type: 'number', min: 20, max: 500, step: 1, default: 100, help: 'The recruits may not cost more than this.' }],
  stats: [stat('cost', 'Gold cost', 'utility', false), stat('hp', 'Hit points', 'defence'), stat('melee', 'Melee damage per turn', 'offence'), stat('ranged', 'Ranged damage per turn', 'offence'), stat('movement', 'Movement points', 'utility')],
  fits: (ctx, slot, item) => slot.id === 'class' || (!overGold(ctx, slot.id, item) && !thirdCopy(ctx, slot.id, item)),
  refusal: (ctx, slot, item) => (thirdCopy(ctx, slot.id, item) ? `The planner takes at most two of ${item.name}.` : `The recruits cost more than ${String(ctx.config.inputs.gold)} gold.`),
})
