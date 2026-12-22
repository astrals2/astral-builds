import { statGame } from './shared/stat-game'

const SLOTS = [['weapon', 'Weapon'], ['shield', 'Shield'], ['body', 'Body armor'], ['cloak', 'Cloak'], ['helmet', 'Helmet'], ['gloves', 'Gloves'], ['boots', 'Boots']] as const

export const dungeonCrawlStoneSoup = statGame({
  slug: 'dungeon-crawl-stone-soup', adapterVersion: '1.0.0', sourceUrl: 'https://github.com/crawl/crawl/blob/0.33.1/crawl-ref/source/item-prop.cc',
  stats: [
    { id: 'damage', label: 'Base damage', group: 'offence', digits: 0 },
    { id: 'accuracy', label: 'Accuracy', group: 'offence', digits: 0 },
    { id: 'delay', label: 'Base attack delay', group: 'offence', digits: 0, lowerIsBetter: true },
    { id: 'ac', label: 'Armor class', group: 'defence', digits: 0 },
    { id: 'shield', label: 'Shield value', group: 'defence', digits: 0 },
    { id: 'encumbrance', label: 'Encumbrance', group: 'utility', digits: 0, lowerIsBetter: true },
  ],
  slots: SLOTS.map(([id, label]) => ({ id, label, kinds: [id], group: label, required: false })),
  kinds: { weapon: 'Weapons', shield: 'Shields', body: 'Body armor', cloak: 'Cloaks', helmet: 'Helmets', gloves: 'Gloves', boots: 'Boots' },
  categories: [{ id: 'weapon', label: 'By weapon skill' }, { id: 'statistic', label: 'Best by statistic' }],
  fits: (ctx, slot, item) => !(slot.id === 'shield' && ctx.equipped.weapon?.data?.twoHanded) && !(slot.id === 'weapon' && item.data?.twoHanded && ctx.equipped.shield),
  refusal: () => 'A two-handed weapon leaves no hand for a shield.',
  limitations: [
    'Numbers of version 0.33.1 without enchantment, brands or egos.',
    'Skill, attributes and species are not counted: damage and delay are the base values, and armor class does not grow with the Armor skill.',
    'Weapons are judged for a medium-sized species. Giant clubs and species with their own equipment rules are left out.',
    'Artifacts, orbs, jewellery, staves of magic schools, throwing and barding are not listed.',
    'The equipment is what the numbers favour, not what you are likely to find in one run.',
  ],
})
