import type { GameItem } from '../../../src/core/types'
import type { GameBuilds, Quick } from '.'
import { points } from '../souls'

const ARMOUR = ['head', 'chest', 'hands', 'legs'], RINGS = ['ring-1', 'ring-2', 'ring-3', 'ring-4'], LIGHT = [{ metric: 'load', max: 0.6999 }]
const PLAIN = ['Normal', 'Heavy', 'Sharp', 'Refined', 'Raw', 'Hollow'], variants = (i?: GameItem) => Object.keys((i?.data?.variants as object | undefined) ?? { Normal: 1 })

export const darkSouls3: GameBuilds = {
  specs: (d) => d.items.flatMap((i): Quick[] => {
    const equip = { weapon: i.id }, base = { equip, avoid: 'Reading attack rating as damage: enemies absorb each damage type differently.' }
    if (i.kind === 'catalyst') return [{ ...base, title: `${i.name}: soul level 120`, category: 'magic', objective: 'spell_buff', summary: 'Points and rings for the highest spell buff at soul level 120.', when: `You cast ${i.tags!.join(' or ')} spells.` }]
    if (i.kind !== 'weapon') return []
    const best: Quick = { ...base, title: `${i.name}: highest attack rating`, category: 'attack', objective: 'ar_total', summary: 'Infusion, points and rings for the highest attack rating at soul level 120.', when: 'Enemies that do not resist the damage types of this infusion.' }
    // A second build only where the infusions differ.
    return variants(i).some((v) => PLAIN.includes(v)) && variants(i).some((v) => !PLAIN.includes(v)) ? [best, { ...base, title: `${i.name}: physical`, category: 'physical', objective: 'ar_physical', summary: 'Infusion, points and rings for the highest physical attack rating at soul level 120.', when: 'Enemies that resist fire, magic, lightning or dark, or when you want to add a weapon buff.' }] : [best]
  }),
  plan: {
    search: points({ total: 209, damage: ['str', 'dex', 'int', 'fai', 'luck'], keep: { vigor: 27, endurance: 25, vitality: 25 }, spare: 'vigor', gear: RINGS, limits: LIGHT,
      sweep: (w) => variants(w.all.find((i) => i.id === w.spec.equip.weapon)).filter((v) => w.spec.objective !== 'ar_physical' || PLAIN.includes(v)).map((infusion) => ({ infusion })) }),
    stages: () => [
      { objective: 'absorption', slots: [...ARMOUR, ...RINGS], limits: LIGHT, why: 'Highest average absorption found with equip load under 70%, so rolls stay normal' },
      { objective: 'poise', slots: RINGS, limits: LIGHT, why: 'Raises poise' }, { objective: 'max_load', slots: RINGS, why: 'Raises the maximum equip load' },
    ],
    steps: ['The build is for soul level 120, with at least 27 Vigor, 25 Endurance and 25 Vitality.', 'For each infusion and starting class, the best split of points was worked out exactly.'],
  },
}
