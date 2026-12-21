import type { GameItem } from '@/core/types'
import { createMonsterHunter } from './shared/monster-hunter'

const armour = ['head', 'chest', 'gloves', 'waist', 'legs']
const decos = (prefix: string, label: string, kind: string, n: number) => Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i + 1}`, label: `${label} ${i + 1}`, kinds: [kind], group: 'Decorations' }))
export const monsterHunterWilds = createMonsterHunter({
  slug: 'monster-hunter-wilds', adapterVersion: '1.0.0',
  decoSlots: [...decos('weapon-deco-', 'Weapon jewel', 'weapon-decoration', 3), ...decos('armor-deco-', 'Armour jewel', 'armor-decoration', 10)],
  decoGroups: [{ prefix: 'weapon-deco-', from: ['weapon'] }, { prefix: 'armor-deco-', from: armour }],
  sharpnessRaw: { red: 0.5, orange: 0.75, yellow: 1, green: 1.05, blue: 1.2, white: 1.32, purple: 1.39 },
  sharpnessElement: { red: 0.25, orange: 0.5, yellow: 0.75, green: 1, blue: 1.0625, white: 1.15, purple: 1.25 },
  sets: (i: GameItem) => (i.data?.sets as string[] | undefined) ?? [],
  kinds: { weapon: 'Weapons', head: 'Helms', chest: 'Mail', gloves: 'Vambraces', waist: 'Coils', legs: 'Greaves', charm: 'Charms', 'weapon-decoration': 'Weapon jewels', 'armor-decoration': 'Armour jewels' },
  source: 'https://game8.co/games/Monster-Hunter-Wilds/archives/499631',
  limitations: ['Skills whose description gives no number (Burst, Critical Element) are listed but add nothing.', 'Handicraft, Artian bonuses, random talismans and food are not modelled.', 'Sharpness and critical multipliers come from community testing, not Capcom.'],
})
