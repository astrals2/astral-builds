import { statGame, type StatDef } from './shared/stat-game'

const PLACES: [string, string, string, string][] = [['weapon', 'Weapon', 'Hands', 'weapon'], ['shield', 'Shield', 'Hands', 'shield'], ['head', 'Helmet', 'Armour', 'head'], ['chest', 'Upper body', 'Armour', 'chest'], ['legs', 'Lower body', 'Armour', 'legs'], ['gloves', 'Gloves', 'Armour', 'gloves'], ['feet', 'Boots', 'Armour', 'feet'], ['necklace', 'Necklace', 'Jewels', 'necklace'], ['earring-1', 'Earring 1', 'Jewels', 'earring'], ['earring-2', 'Earring 2', 'Jewels', 'earring'], ['ring-1', 'Ring 1', 'Jewels', 'ring'], ['ring-2', 'Ring 2', 'Jewels', 'ring']]
const stat = (id: string, label: string, group: StatDef['group']): StatDef => ({ id, label, group, digits: 0 })
const GRADES = ['none', 'd', 'c', 'b', 'a', 's']

export const lineage2 = statGame({
  slug: 'lineage-ii', adapterVersion: '1.0.0', sourceUrl: 'https://github.com/pmbstyle/L2Solo',
  slots: PLACES.map(([id, label, group, kind]) => ({ id, label, group, kinds: [kind] })),
  kinds: { weapon: 'Weapons', shield: 'Shields', head: 'Helmets', chest: 'Upper body', legs: 'Lower body', gloves: 'Gloves', feet: 'Boots', necklace: 'Necklaces', earring: 'Earrings', ring: 'Rings' },
  categories: [{ id: 'damage', label: 'Damage' }, { id: 'survival', label: 'Survival' }],
  limitations: ['Enchanting, set bonuses, special abilities, class passives and buffs are left out.', 'Classes are not restricted: the data does not say which class can use an item.', 'Attack values are the item numbers, not the damage formula of the game.', 'The data comes from a community server emulator. Official servers can differ.'],
  inputs: [{ id: 'grade', label: 'Highest grade', group: 'attributes', type: 'select', default: 's', options: GRADES.map((g) => ({ value: g, label: g === 'none' ? 'No grade' : `${g.toUpperCase()} grade` })) }],
  stats: [stat('p_atk', 'P. Atk.', 'offence'), stat('m_atk', 'M. Atk.', 'offence'), stat('atk_speed', 'Attack speed', 'offence'), stat('crit', 'Critical', 'offence'), stat('p_def', 'P. Def.', 'defence'), stat('m_def', 'M. Def.', 'defence'), stat('max_mp', 'Maximum MP', 'utility'), stat('evasion', 'Evasion', 'defence'), stat('accuracy', 'Accuracy', 'offence')],
  metrics: [{ id: 'weapon_output', label: 'P. Atk. × attack speed', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'estimated', digits: 0, objective: true, formula: 'output' }],
  formulas: [{ id: 'output', name: 'P. Atk. × attack speed', expression: 'P. Atk. × attack speed ÷ 100', provenance: 'estimated', sourceUrl: 'https://github.com/pmbstyle/L2Solo', variables: [] }],
  derive: (t) => ({ weapon_output: (t.p_atk! * t.atk_speed!) / 100 }),
  fits(ctx, slot, item) {
    if (Number(item.data?.grade) > GRADES.indexOf(String(ctx.config.inputs.grade))) return false
    if (slot.id === 'shield') return !ctx.equipped.weapon?.data?.twoHanded
    return !(slot.id === 'legs' && ctx.equipped.chest?.data?.fullBody)
  },
  refusal: (_ctx, slot, item) => (slot.id === 'shield' ? 'A two-handed weapon leaves no hand for a shield.' : slot.id === 'legs' ? 'Full body armour already covers the lower body.' : `${item.name} is above the chosen grade.`),
})
