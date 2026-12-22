import type { GameItem } from '../../../src/core/types'
import { HEALERS } from '../../../src/games/world-of-warcraft-classic'
import type { GameBuilds, Quick } from '.'
import { climb } from '../climb'

const PHASES = [1, 2, 3, 4, 5, 6], TANKS = ['spec-feral-tank-druid', 'spec-protection-paladin', 'spec-warden-shaman', 'spec-protection-warrior'], TWO = 4, SHIELD = 7
type Variant = [string, string, ((i: GameItem) => boolean)?]
const weapon = (test: (i: GameItem) => boolean) => (i: GameItem) => i.kind !== 'weapon' || test(i), hand = (i: GameItem) => Number(i.data!.hand), type = (i: GameItem) => Number(i.data!.weapon)
/** The score does not see talents, so ways of playing that need their own weapons get their own builds. */
const VARIANTS: Record<string, Variant[]> = {
  'spec-warrior': [['two-handed', 'You play with one large weapon.', weapon((i) => hand(i) === TWO)], ['two weapons', 'You play Fury with a weapon in each hand.', weapon((i) => hand(i) !== TWO && type(i) !== SHIELD)]],
  'spec-rogue': [['daggers', 'You use Backstab.', weapon((i) => type(i) === 2)], ['swords', 'You use Sinister Strike with swords.', weapon((i) => type(i) === 9)], ['maces and fists', 'You use Sinister Strike with maces or fist weapons.', weapon((i) => type(i) === 4 || type(i) === 3)]],
  'spec-hunter': [['two-handed', 'You want one large weapon for its stats.', weapon((i) => hand(i) === TWO)], ['two weapons', 'You want stats from a weapon in each hand.', weapon((i) => hand(i) !== TWO)]],
  'spec-enhancement-shaman': [['two-handed', 'You play with one large weapon.', weapon((i) => hand(i) === TWO)], ['shield', 'You want the armour of a shield.', weapon((i) => hand(i) !== TWO)]],
  'spec-protection-warrior': [['shield', 'You tank with a shield.', weapon((i) => hand(i) !== TWO && (hand(i) !== 3 || type(i) === SHIELD))]], 'spec-protection-paladin': [['shield', 'You tank with a shield.', weapon((i) => hand(i) !== TWO)]], 'spec-warden-shaman': [['shield', 'You tank with a shield.', weapon((i) => hand(i) !== TWO)]],
}
export const worldOfWarcraftClassic: GameBuilds = {
  specs: (d) => d.items.filter((i) => i.kind === 'spec').flatMap((s) => (s.type === 'Paladin' ? ['alliance'] : s.type === 'Shaman' ? ['horde'] : ['alliance', 'horde']).flatMap((faction) => PHASES.flatMap((phase) => (VARIANTS[s.id] ?? [['', 'You raid or prepare to raid at level 60.']] as Variant[]).map(([name, when, pool]): Quick => {
    const side = faction === 'horde' ? 'Horde' : 'Alliance'
    return { title: `${s.name}${name && ` (${name})`}: phase ${phase}, ${side}`, category: TANKS.includes(s.id) ? 'tank' : HEALERS.includes(s.id) ? 'healing' : 'damage', objective: 'score', equip: { spec: s.id }, inputs: { phase, faction }, ...(pool && { pool }), when,
      summary: `The highest weighted score for ${s.name}${name && ` with ${name}`} using items available up to phase ${phase}, for the ${side}. Set bonuses and special effects are not counted.`, avoid: 'Replacing a set whose bonus you use without checking it in a simulator.', adapt: 'Go slot by slot: take the item you can get now, then look at the next one.' }
  })))),
  fill: [['stamina', 'Raises stamina'], ['armor', 'Raises armour']],
}
