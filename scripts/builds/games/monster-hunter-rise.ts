import { slugify } from '../../ingest/util'
import type { GameItem } from '../../../src/core/types'
import type { GameBuilds, Quick } from '.'

const SLOTS = ['weapon', 'head', 'chest', 'gloves', 'waist', 'legs', ...Array.from({ length: 18 }, (_, i) => `deco-${i + 1}`)]
export const monsterHunterRise: GameBuilds = {
  specs: (d) => [...new Set(d.items.filter((i) => i.kind === 'weapon').map((i) => i.type!))].flatMap((type): Quick[] => {
    const pool = (i: GameItem) => (i.kind === 'weapon' ? i.type === type : i.kind === 'decoration' || i.type === 'Master Rank'), base = { category: slugify(type), equip: {}, slots: SLOTS, pool, avoid: 'Treating it as proven best: talismans and rampage skills are not part of the search.', adapt: 'Add your best talisman, then remove decorations whose skill is over its maximum.' }
    return [
      { ...base, title: `${type}: raw without conditions`, objective: 'efr', summary: 'Effective raw from skills that are always active, on Master Rank armour.', when: 'A set whose number does not depend on play.' },
      { ...base, title: `${type}: raw on weak points`, objective: 'efr', inputs: { weak_point: true, hitzone_raw: 60 }, summary: 'Effective raw when you hit weak points, on Master Rank armour.', when: 'You can reach the weak points of the monster.' },
      ...['fire', 'water', 'thunder', 'ice', 'dragon'].flatMap((el): Quick[] => {
        const has = (i: GameItem) => pool(i) && (i.kind !== 'weapon' || !!i.stats[`element_${el}`])
        return d.items.some((i) => i.kind === 'weapon' && has(i)) ? [{ ...base, pool: has, title: `${type}: ${el} element`, objective: 'element', summary: `Highest calculated ${el} element per hit, on Master Rank armour.`, when: `Monsters weak to ${el}.` }] : []
      }),
    ]
  }),
}
