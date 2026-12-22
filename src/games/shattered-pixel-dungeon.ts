import { statGame } from './shared/stat-game'

export const shatteredPixelDungeon = statGame({
  slug: 'shattered-pixel-dungeon', adapterVersion: '1.0.0', sourceUrl: 'https://github.com/00-Evan/shattered-pixel-dungeon/tree/v4.0.4',
  stats: [
    { id: 'damage_turn', label: 'Average damage per turn', group: 'offence' },
    { id: 'damage_min', label: 'Minimum damage', group: 'offence', digits: 0 },
    { id: 'damage_max', label: 'Maximum damage', group: 'offence', digits: 0 },
    { id: 'accuracy', label: 'Accuracy multiplier', group: 'offence', digits: 2 },
    { id: 'delay', label: 'Turns per attack', group: 'offence', digits: 1, lowerIsBetter: true },
    { id: 'reach', label: 'Reach', group: 'utility', digits: 0 },
    { id: 'block_max', label: 'Maximum damage blocked', group: 'defence', digits: 0 },
  ],
  slots: [
    { id: 'weapon', label: 'Weapon', kinds: ['weapon'], group: 'Weapon', required: false },
    { id: 'armor', label: 'Armor', kinds: ['armor'], group: 'Armor', required: false },
  ],
  kinds: { weapon: 'Melee weapons', armor: 'Armor' },
  categories: [{ id: 'tier', label: 'By tier' }],
  limitations: [
    'Level 0 numbers of version 4.0.4: upgrades, enchantments and glyphs are not counted.',
    'Strength requirements and the penalties for not meeting them are not counted, and neither is bonus damage from excess strength.',
    'Special effects of weapons, weapon abilities, surprise attack bonuses, rings, wands, artifacts, talents and subclasses are not counted.',
    'Thrown weapons are not listed. Items of one tier are what the numbers favour, not what you are sure to find in a run.',
  ],
})
