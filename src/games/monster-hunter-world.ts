import type { GameItem } from '@/core/types'
import { createMonsterHunter } from './shared/monster-hunter'

const gear = ['weapon', 'head', 'chest', 'gloves', 'waist', 'legs']
export const monsterHunterWorld = createMonsterHunter({
  slug: 'monster-hunter-world', adapterVersion: '1.1.0',
  decoSlots: Array.from({ length: 12 }, (_, i) => ({ id: `deco-${i + 1}`, label: `Decoration ${i + 1}`, kinds: ['decoration'], group: 'Decorations' })),
  decoGroups: [{ prefix: 'deco-', from: gear }],
  sharpnessRaw: { red: 0.5, orange: 0.75, yellow: 1, green: 1.05, blue: 1.2, white: 1.32, purple: 1.39 },
  sharpnessElement: { red: 0.25, orange: 0.5, yellow: 0.75, green: 1, blue: 1.0625, white: 1.15, purple: 1.25 },
  sets: (i: GameItem) => (i.data?.set ? [String(i.data.set)] : []),
  kinds: { weapon: 'Weapons', head: 'Helms', chest: 'Mail', gloves: 'Vambraces', waist: 'Coils', legs: 'Greaves', charm: 'Charms', decoration: 'Decorations' },
  source: 'https://game8.co/games/Monster-Hunter-Wilds/archives/499631',
  limitations: ['The source has no Master Rank weapons: its list stops at rarity 8. Master Rank armour is included.', 'Skills whose description gives no number are listed but add nothing.', 'Hidden element, Critical Element, augments and custom upgrades are not modelled.', 'Sharpness and critical multipliers come from community testing, not Capcom.'],
})
