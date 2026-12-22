import { recipeGame, type Recipe } from './recipe'

const URL = 'https://github.com/hanslhansl/rainbow-six-siege-weapon-statistics'

/** Shaped like a recipe, but the files need an importer: one file for each weapon, and the carriers are listed per operator. */
export const siege: Recipe = {
  slug: 'rainbow-six-siege',
  name: 'Tom Clancy’s Rainbow Six Siege',
  section: 'Shooters',
  source: {
    name: 'Rainbow Six Siege Weapon Statistics, hanslhansl/rainbow-six-siege-weapon-statistics',
    url: URL,
    licence: `CC BY-SA 4.0, from the LICENSE.md file of ${URL}. Rainbow Six Siege is the property of Ubisoft.`,
    reliability: 'medium',
    notes: 'Measured by hand by the author in the in-game shooting range, as the README describes. Read from operators.json and one file for each weapon. Not checked against the game.',
  },
  stats: { damage: 'Damage per shot at 5 m', rpm: 'Rate of fire (RPM)', capacity: 'Magazine capacity' },
  tables: [
    { kind: 'operator', label: 'Operators', url: [], format: 'json', id: 'name', name: 'name', stats: {} },
    { kind: 'weapon', label: 'Weapons', url: [], format: 'json', id: 'name', name: 'name', classes: 'operators', stats: { damage: 'damage', rpm: 'rpm', capacity: 'capacity' } },
  ],
  slots: [
    { id: 'operator', label: 'Operator', kind: 'operator', required: true },
    { id: 'weapon', label: 'Weapon', kind: 'weapon', required: true },
  ],
  subject: 'operator',
  limitations: [
    'A build is one operator and one of their weapons. Secondary weapon, attachments and gadgets are not part of it, and the source does not say which weapons are primary.',
    'Damage is the torso damage of one shot at 5 m, with every pellet hitting. Armour, limb and head multipliers and the loss over distance are not counted.',
    'Time measurements of the author can differ from the game by about 0.0083 seconds, which affects the rate of fire.',
    'Magazine capacity does not include the round in the chamber.',
    'Values are not checked against the current game version.',
  ],
}

export const rainbowSixSiege = recipeGame(siege)
