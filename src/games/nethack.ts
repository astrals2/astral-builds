import { statGame } from './shared/stat-game'

const SLOTS = [['weapon', 'Weapon'], ['shield', 'Shield'], ['suit', 'Body armor'], ['shirt', 'Shirt'], ['cloak', 'Cloak'], ['helm', 'Helmet'], ['gloves', 'Gloves'], ['boots', 'Boots']] as const

export const nethack = statGame({
  slug: 'nethack', adapterVersion: '1.0.0', sourceUrl: 'https://github.com/NetHack/NetHack/blob/NetHack-3.6.7_Released/src/objects.c',
  stats: [
    { id: 'damage_small', label: 'Average base damage (small)', group: 'offence' },
    { id: 'damage_large', label: 'Average base damage (large)', group: 'offence' },
    { id: 'to_hit', label: 'Hit bonus', group: 'offence', digits: 0 },
    { id: 'protection', label: 'Armor class bonus', group: 'defence', digits: 0 },
    { id: 'cancellation', label: 'Magic cancellation', group: 'defence', digits: 0 },
    { id: 'weight', label: 'Weight', group: 'utility', digits: 0, lowerIsBetter: true },
  ],
  slots: SLOTS.map(([id, label]) => ({ id, label, kinds: [id], group: label, required: false })),
  kinds: { weapon: 'Melee weapons', shield: 'Shields', suit: 'Body armor', shirt: 'Shirts', cloak: 'Cloaks', helm: 'Helmets', gloves: 'Gloves', boots: 'Boots' },
  categories: [{ id: 'weapon', label: 'By weapon skill' }, { id: 'statistic', label: 'Best by statistic' }],
  fits: (ctx, slot, item) => !(slot.id === 'shield' && ctx.equipped.weapon?.data?.twoHanded) && !(slot.id === 'weapon' && item.data?.twoHanded && ctx.equipped.shield),
  refusal: () => 'A two-handed weapon leaves no hand for a shield.',
  // Magic cancellation does not stack: the game takes the best worn piece.
  derive: (_t, ctx) => ({ cancellation: Math.max(0, ...Object.values(ctx.equipped).map((i) => i?.stats.cancellation ?? 0)) }),
  limitations: [
    'Numbers of version 3.6.7 without enchantment, erosion or blessing.',
    'Damage is the average of the base die only: the extra dice some weapons roll, material bonuses, skill and strength are not counted.',
    'Magic cancellation is the best single piece worn, without the bonus from protection items.',
    'Role and alignment restrictions, encumbrance, spellcasting penalties and item properties such as resistances or speed are not counted.',
    'Artifacts, rings, amulets and thrown or fired weapons are not listed.',
    'The equipment is what the numbers favour, not what you are likely to find in one run.',
  ],
})
