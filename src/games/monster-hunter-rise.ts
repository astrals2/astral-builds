import { createMonsterHunter } from './shared/monster-hunter'

const gear = ['weapon', 'head', 'chest', 'gloves', 'waist', 'legs']
export const monsterHunterRise = createMonsterHunter({
  slug: 'monster-hunter-rise', adapterVersion: '1.0.0', charm: false, elementShown: 1, defenceLabel: 'Defence (before upgrades)',
  decoSlots: Array.from({ length: 18 }, (_, i) => ({ id: `deco-${i + 1}`, label: `Decoration ${i + 1}`, kinds: ['decoration'], group: 'Decorations' })),
  decoGroups: [{ prefix: 'deco-', from: gear }],
  sharpnessRaw: { red: 0.5, orange: 0.75, yellow: 1, green: 1.05, blue: 1.2, white: 1.32, purple: 1.39 },
  sharpnessElement: { red: 0.25, orange: 0.5, yellow: 0.75, green: 1, blue: 1.0625, white: 1.15, purple: 1.25 },
  sets: () => [],
  kinds: { weapon: 'Weapons', head: 'Helms', chest: 'Mail', gloves: 'Vambraces', waist: 'Coils', legs: 'Greaves', decoration: 'Decorations' },
  source: 'https://game8.co/games/Monster-Hunter-Wilds/archives/499631',
  limitations: ['Talismans are random, so none is included. A good one makes any of these sets stronger.', 'The data is from March 2023, before the last Sunbreak updates.', 'Rampage skills, Qurious crafting and switch skills are not included.', 'Skills whose description gives no number are listed but add nothing.', 'Critical Element and status build-up are not modelled.', 'Sharpness multipliers are the ones the community uses for every recent game of the series.'],
})
