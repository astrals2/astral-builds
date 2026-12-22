import type { GameBuilds, Quick } from '.'
import { points } from '../souls'

const RUNES = ['weapon-rune-1', 'weapon-rune-2', 'weapon-rune-3'], SHIELD = ['shield', 'shield-rune-1', 'shield-rune-2', 'shield-rune-3'], ARMOUR = ['head', 'torso', 'arms', 'legs'], LIGHT = [{ metric: 'load', max: 0.75 }]

export const lordsOfTheFallen: GameBuilds = {
  specs: (d) => d.items.flatMap((i): Quick[] => {
    const equip = { weapon: i.id }, base = { equip, avoid: 'Reading attack rating as damage: enemies resist each damage type differently.' }
    if (i.kind === 'catalyst') return [{ ...base, title: `${i.name}: spell power`, category: 'magic', objective: 'spell_power', summary: 'Points and runes for the highest spell power at level 100.', when: 'You cast spells with this catalyst.' }]
    if (i.kind !== 'weapon') return []
    if (['Bows', 'Crossbows'].includes(i.type!)) return [{ ...base, title: `${i.name}: ranged attack`, category: 'ranged', objective: 'ar_total', summary: 'Points and runes for the highest attack rating at level 100.', when: 'You fight from a distance.' }]
    return [
      { ...base, title: `${i.name}: one-handed with a shield`, category: 'one-handed', objective: 'ar_total', summary: 'Points, runes and a shield for the highest one-handed attack rating at level 100.', when: 'You want to block and attack.' },
      { ...base, title: `${i.name}: two-handed`, category: 'two-handed', objective: 'ar_total', inputs: { two_handed: true }, summary: 'Points and runes for the highest two-handed attack rating at level 100.', when: 'You dodge and do not need a shield.' },
    ]
  }),
  plan: {
    search: points({ total: 153, damage: ['strength', 'agility', 'radiance', 'inferno'], keep: { vitality: 25, endurance: 18 }, spare: 'vitality', gear: [...RUNES, ...SHIELD], limits: LIGHT }),
    stages: () => [
      { objective: 'block_physical', slots: ['shield'], limits: LIGHT, why: 'Blocks the most physical damage' }, { objective: 'ehp', slots: SHIELD, limits: LIGHT, why: 'Raises effective health' },
      { objective: 'def_total', slots: [...ARMOUR, ...SHIELD, ...RUNES], limits: LIGHT, why: 'Highest defence found with weight load up to 75%' },
      // The heaviest weapons leave no room under 75%.
      { objective: 'def_total', slots: [...ARMOUR, ...SHIELD, ...RUNES], limits: [{ metric: 'load', max: 1 }], why: 'Highest defence found without going over the maximum weight' }, { objective: 'poise', slots: SHIELD, why: 'Raises poise' }, { objective: 'max_load', slots: SHIELD, why: 'Raises maximum weight' },
    ],
    steps: ['The build is for level 100, with at least 25 Vitality and 18 Endurance.', 'For each starting class, the best split of points was worked out exactly.'],
  },
}
