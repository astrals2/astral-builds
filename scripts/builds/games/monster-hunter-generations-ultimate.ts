import type { GameItem } from '../../../src/core/types'
import { getAdapter } from '../../../src/games/registry'
import { defaultConfig, evaluate } from '../../../src/core/engine'
import type { GameBuilds, Quick } from '.'
import { climb } from '../climb'

const GUNS = ['Bow', 'Light Bowgun', 'Heavy Bowgun'], ELEMENTS = ['fire', 'water', 'thunder', 'ice', 'dragon'], BLOCK = ['Lance', 'Gunlance', 'Sword and Shield', 'Charge Blade', 'Great Sword']
const pool = (i: GameItem) => i.kind === 'decoration' || i.kind === 'weapon' || (Number(i.rarity) >= 8 && !i.data!.gender)
export const monsterHunterGenerationsUltimate: GameBuilds = {
  specs(d) {
    const adapter = getAdapter('monster-hunter-generations-ultimate')!, base = defaultConfig(adapter), power = (w: GameItem) => evaluate(adapter, { ...base, slots: { ...base.slots, weapon: w.id } }, d.items, d.aux).result.metrics.weapon_power!
    const weapons = d.items.filter((i) => i.kind === 'weapon').map((w) => ({ w, power: power(w) })).sort((a, b) => b.power - a.power)
    return [...new Set(weapons.map((x) => x.w.type!))].flatMap((type): Quick[] => {
      const mine = weapons.filter((x) => x.w.type === type), gun = GUNS.includes(type), shared = { category: type.toLowerCase().replace(/ /g, '-'), objective: 'goal_score', pool, avoid: 'Expecting a damage number: the data does not say how strong each skill is.', adapt: 'Put on your best talisman first, then move decorations to the skill that is still missing.' }
      const own = 'G Rank armour and decorations'
      return [
        { ...shared, title: `${type}: raw skills`, equip: { weapon: mine[0]!.w.id }, inputs: { goal: gun ? 'shot' : 'raw' }, summary: `${own} for Attack Up (L), Critical Boost, Weakness Exploit and ${gun ? 'Critical Eye' : 'Sharpness'} on the ${type.toLowerCase()} with the most raw.`, when: 'You can hit the weak points of the monster.' },
        ...ELEMENTS.flatMap((e): Quick[] => { const best = mine.filter((x) => x.w.stats[`element_${e}`]).sort((a, b) => (b.w.stats[`element_${e}`]! + b.power / 10) - (a.w.stats[`element_${e}`]! + a.power / 10))[0]; return best ? [{ ...shared, title: `${type}: ${e} skills`, equip: { weapon: best.w.id }, inputs: { goal: gun ? `${e}-shot` : e }, summary: `${own} for ${e} element skills, on a ${type.toLowerCase()} with high ${e} element and raw.`, when: `Monsters weak to ${e}.` }] : [] }),
        ...(BLOCK.includes(type) ? [{ ...shared, title: `${type}: blocking skills`, equip: { weapon: mine[0]!.w.id }, inputs: { goal: 'guard' }, summary: `${own} for Guard +2, Guard Up and Defense Up (L).`, when: 'You block more than you dodge.' }] : []),
        { ...shared, title: `${type}: survival skills`, equip: { weapon: mine[0]!.w.id }, inputs: { goal: 'comfort' }, summary: `${own} for more evasion, health and defence.`, when: 'You are learning a new monster.' },
      ]
    })
  },
  plan: { search: climb({ top: 14, evaluations: 20_000, also: ['goal_points'] }), stages: (w) => { const all = w.adapter.slots.map((s) => s.id); return [{ objective: 'goal_active', slots: all, why: 'Turns on one more wanted skill' }, { objective: 'defense', slots: all, why: 'Raises defence' }, { objective: 'skills_active', slots: all, why: 'Turns on another skill' }] }, steps: ['The weapon was chosen first, by raw, sharpness and element. Then armour and decorations were chosen for the skills.'] },
}
