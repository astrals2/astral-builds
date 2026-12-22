import { statGame } from './shared/stat-game'

const URL = 'https://github.com/diasurgical/DevilutionX'
const SLOTS = [['weapon', 'Weapon', 'weapon'], ['shield', 'Shield', 'shield'], ['helm', 'Helm', 'helm'], ['armor', 'Armor', 'armor'], ['amulet', 'Amulet', 'amulet'], ['ring-1', 'Ring 1', 'ring'], ['ring-2', 'Ring 2', 'ring']] as const
const RESISTANCES = ['fire_res', 'lightning_res', 'magic_res'] as const

export const diablo = statGame({
  slug: 'diablo', adapterVersion: '1.0.0', sourceUrl: URL, classSlot: 'class',
  slots: [{ id: 'class', label: 'Class', kinds: ['class'], group: 'Class', required: true }, ...SLOTS.map(([id, label, kind]) => ({ id, label, kinds: [kind], group: label }))],
  kinds: { class: 'Classes', weapon: 'Weapons', shield: 'Shields', helm: 'Helms', armor: 'Armor', amulet: 'Amulets', ring: 'Rings' },
  categories: [{ id: 'statistic', label: 'Best by statistic' }],
  stats: [
    { id: 'armor', label: 'Armor class from items', group: 'defence' },
    { id: 'to_hit', label: 'Chance to hit bonus (%)', group: 'offence' },
    { id: 'damage_min', label: 'Weapon minimum damage', group: 'offence', objective: false },
    { id: 'damage_max', label: 'Weapon maximum damage', group: 'offence' },
    { id: 'damage_pct', label: 'Damage bonus (%)', group: 'offence' },
    { id: 'damage_flat', label: 'Added damage', group: 'offence' },
    { id: 'fire_damage_min', label: 'Minimum fire damage', group: 'offence', objective: false },
    { id: 'fire_damage_max', label: 'Maximum fire damage', group: 'offence', objective: false },
    { id: 'lightning_damage_min', label: 'Minimum lightning damage', group: 'offence', objective: false },
    { id: 'lightning_damage_max', label: 'Maximum lightning damage', group: 'offence', objective: false },
    { id: 'life', label: 'Life', group: 'defence' },
    { id: 'mana', label: 'Mana', group: 'utility' },
    { id: 'str', label: 'Strength', group: 'utility' },
    { id: 'mag', label: 'Magic', group: 'utility' },
    { id: 'dex', label: 'Dexterity', group: 'utility' },
    { id: 'vit', label: 'Vitality', group: 'utility' },
    { id: 'fire_res', label: 'Fire resistance from items', group: 'defence', objective: false },
    { id: 'lightning_res', label: 'Lightning resistance from items', group: 'defence', objective: false },
    { id: 'magic_res', label: 'Magic resistance from items', group: 'defence', objective: false },
    { id: 'damage_reduction', label: 'Less damage taken per hit', group: 'defence' },
    { id: 'spell_levels', label: 'Spell levels', group: 'utility' },
  ],
  metrics: [
    { id: 'weapon_hit', label: 'Average weapon hit', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', digits: 1, objective: true, formula: 'hit' },
    { id: 'resistance_total', label: 'Resistances added up, after the cap', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'calculated', digits: 0, objective: true, formula: 'resist' },
  ],
  formulas: [
    { id: 'hit', name: 'Average weapon hit', expression: 'Hit = (minimum + maximum) / 2 × (1 + damage bonus / 100) + added damage', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'minimum, maximum', meaning: 'The damage of the weapon' }] },
    { id: 'resist', name: 'Resistances', expression: 'Total = Σ min(resistance, 75) for fire, lightning and magic', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: '75', meaning: 'The highest resistance the game allows' }] },
  ],
  derive: (t) => ({
    weapon_hit: t.damage_max ? ((t.damage_min! + t.damage_max) / 2) * (1 + t.damage_pct! / 100) + t.damage_flat! : null,
    resistance_total: RESISTANCES.reduce((sum, r) => sum + Math.min(t[r]!, 75), 0),
  }),
  fits: (ctx, slot, item) => {
    const two = (i: typeof item | undefined) => i?.data?.twoHanded === true
    return slot.id === 'shield' ? !two(ctx.equipped.weapon) : slot.id === 'weapon' ? !(two(item) && ctx.equipped.shield) : true
  },
  refusal: () => 'A two-handed weapon leaves no hand for a shield.',
  limitations: [
    'Numbers come from the DevilutionX data tables, not from the official game files. Hellfire items are not included.',
    'Random magic prefixes and suffixes are not counted: only base items and unique items.',
    'Where an item rolls a range, the best roll is used.',
    'An item is allowed to a class when the highest base attribute of the class meets its requirement. Character level and attributes from other items are not checked.',
    'Character damage, attributes gained from items, spells, attack speed, blocking, elemental weapon damage and how often an item drops are not counted.',
    'The Gotterdamerung helm is left out, because it removes all resistances.',
  ],
})
