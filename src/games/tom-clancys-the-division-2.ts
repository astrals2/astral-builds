import type { MetricDef } from '@/core/types'
import { statGame } from './shared/stat-game'

const URL = 'https://github.com/faildruid/division-2-db', PIECES: [string, string][] = [['mask', 'Mask'], ['backpack', 'Backpack'], ['chest', 'Chest'], ['gloves', 'Gloves'], ['holster', 'Holster'], ['kneepads', 'Kneepads']], MODDED = ['mask', 'backpack', 'chest']
const CAP = 60, times = (id: string, label: string, group: MetricDef['group']): MetricDef => ({ id, label, format: 'number', group, higherIsBetter: true, provenance: 'estimated', digits: 2, objective: true, formula: id })
const pair = (slot: string) => (slot.endsWith('-1') ? slot.replace(/1$/, '2') : slot.replace(/2$/, '1'))

export const division2 = statGame({
  slug: 'tom-clancys-the-division-2', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [
    ...PIECES.flatMap(([id, label]) => [{ id: `${id}-core`, label: `${label}: core attribute`, kinds: ['core'], group: label }, { id: `${id}-1`, label: `${label}: attribute 1`, kinds: ['attribute'], group: label }, { id: `${id}-2`, label: `${label}: attribute 2`, kinds: ['attribute'], group: label }, ...(MODDED.includes(id) ? [{ id: `${id}-mod`, label: `${label}: mod`, kinds: ['mod'], group: label }] : []), ...(id === 'chest' || id === 'backpack' ? [{ id: `${id}-talent`, label: `${label}: talent`, kinds: [`${id}-talent`], group: label }] : [])]),
    { id: 'weapon-talent', label: 'Weapon talent', kinds: ['weapon-talent'], group: 'Weapon' },
    ...[1, 2].flatMap((n) => [{ id: `skill-${n}`, label: `Skill ${n}`, kinds: ['skill'], group: `Skill ${n}` }, ...[1, 2, 3].map((m) => ({ id: `skill-${n}-mod-${m}`, label: `Skill ${n}: mod ${m}`, kinds: ['skill-mod'], group: `Skill ${n}` }))]),
  ],
  kinds: { core: 'Core attributes', attribute: 'Attributes', mod: 'Gear mods', 'chest-talent': 'Chest talents', 'backpack-talent': 'Backpack talents', 'weapon-talent': 'Weapon talents', skill: 'Skills', 'skill-mod': 'Skill mods' },
  categories: [{ id: 'weapon', label: 'Weapon damage' }, { id: 'skill', label: 'Skills' }, { id: 'tank', label: 'Survival' }],
  inputs: [{ id: 'headshots', label: 'Shots that hit the head (%)', group: 'conditions', type: 'number', min: 0, max: 100, step: 5, default: 20 }],
  limitations: ['Brand sets, gear sets, exotic items and weapons are not in the source. Choose pieces that carry these attributes.', 'Every attribute is at its maximum roll.', 'Talents count with their condition met and one stack. Bonuses of a talent that are not damage, repair or handling are not counted.', 'The base critical and headshot damage of the weapon, and what each skill tier gives, are not included.', 'Mod slots on the mask, backpack and chest and the 60% cap on critical chance are community knowledge.'],
  stats: [
    { id: 'weapon_damage', label: 'Weapon damage (%)', group: 'offence' }, { id: 'crit_chance', label: 'Critical hit chance (%)', group: 'offence' }, { id: 'crit_damage', label: 'Critical hit damage (%)', group: 'offence' }, { id: 'headshot_damage', label: 'Headshot damage (%)', group: 'offence' }, { id: 'handling', label: 'Weapon handling (%)', group: 'utility' },
    { id: 'skill_tier', label: 'Skill tier', group: 'utility', digits: 0 }, { id: 'skill_damage', label: 'Skill damage (%)', group: 'offence' }, { id: 'skill_haste', label: 'Skill haste (%)', group: 'utility' }, { id: 'skill_repair', label: 'Skill repair (%)', group: 'utility' }, { id: 'skill_duration', label: 'Skill duration (%)', group: 'utility' }, { id: 'status_effects', label: 'Status effects (%)', group: 'offence' },
    { id: 'armor', label: 'Armour from core attributes', group: 'defence', digits: 0 }, { id: 'health', label: 'Health from attributes', group: 'defence', digits: 0 }, { id: 'armor_regen', label: 'Armour regeneration', group: 'defence', digits: 0 }, { id: 'armor_on_kill', label: 'Armour on kill', group: 'defence', digits: 0 }, { id: 'hazard_protection', label: 'Hazard protection (%)', group: 'defence' }, { id: 'explosive_resistance', label: 'Explosive resistance (%)', group: 'defence' }, { id: 'elite_protection', label: 'Protection from elites (%)', group: 'defence' },
  ],
  metrics: [times('weapon_power', 'Weapon damage from equipment (×)', 'offence'), times('skill_power', 'Skill damage from equipment (×)', 'offence'), times('repair_power', 'Skill repair from equipment (×)', 'utility')],
  formulas: [
    { id: 'weapon_power', name: 'Weapon damage', expression: '(1 + weapon damage) × (1 + talents) × (1 + critical chance × critical damage + headshots × headshot damage)', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'talents', meaning: 'Weapon damage of the talents, added together' }, { symbol: 'critical chance', meaning: 'Never above 60%' }] },
    { id: 'skill_power', name: 'Skill damage', expression: '(1 + skill damage + mods) × (1 + talents)', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'mods', meaning: 'Average damage of the mods over the two skills' }] },
    { id: 'repair_power', name: 'Skill repair', expression: '(1 + skill repair + mods) × (1 + talents)', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'mods', meaning: 'Average repair of the mods over the two skills' }] },
  ],
  derive(t, ctx) {
    const n = (k: string) => t[k] ?? 0, crit = Math.min(CAP, n('crit_chance')), head = Number(ctx.config.inputs.headshots ?? 20) / 100
    return { crit_chance: crit, weapon_power: (1 + n('weapon_damage') / 100) * (1 + n('talent_weapon') / 100) * (1 + (crit / 100) * (n('crit_damage') / 100) + head * (n('headshot_damage') / 100)), skill_power: (1 + (n('skill_damage') + n('mod_damage') / 2) / 100) * (1 + n('talent_skill') / 100), repair_power: (1 + (n('skill_repair') + n('mod_repair') / 2) / 100) * (1 + n('talent_repair') / 100) }
  },
  fits(ctx, slot, item) {
    if (item.kind === 'attribute') return ctx.equipped[pair(slot.id)]?.id !== item.id
    if (item.kind !== 'skill-mod') return true
    return ctx.equipped[slot.id.slice(0, 7)]?.data?.skill === item.data?.skill && slot.id.endsWith(`mod-${item.data?.place}`)
  },
  refusal: (_c, _s, item) => (item.kind === 'attribute' ? `${item.name} is already on this piece.` : `${item.name} does not go in this place of the equipped skill.`),
})
