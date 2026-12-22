import { statGame } from './shared/stat-game'

const URL = 'https://github.com/CleverRaven/Cataclysm-DDA'

export const cataclysmDda = statGame({
  slug: 'cataclysm-dda', adapterVersion: '1.0.0', sourceUrl: URL,
  stats: [
    { id: 'damage', label: 'Base damage', group: 'offence', digits: 0 },
    { id: 'techniques', label: 'Weapon techniques', group: 'utility', digits: 0 },
    { id: 'weight', label: 'Weight (g)', group: 'utility', digits: 0, lowerIsBetter: true },
  ],
  slots: [{ id: 'class', label: 'Martial art', kinds: ['style'], group: 'Style', required: true }, { id: 'weapon', label: 'Weapon', kinds: ['weapon'], group: 'Equipment', required: true }],
  kinds: { style: 'Martial arts', weapon: 'Weapons' },
  categories: [{ id: 'melee', label: 'Martial art weapon' }],
  limitations: ['Base damage is the sum of the damage types printed on the weapon. Armour applies to each type separately, which is not calculated.', 'To-hit, attack speed, skills, character statistics, martial art buffs and weapon condition are not calculated.', 'Only melee weapons and tools are listed. How hard a weapon is to find or craft is not considered.', 'These builds come from the game files and are not proven by players. The development version may differ from the stable release.'],
})
