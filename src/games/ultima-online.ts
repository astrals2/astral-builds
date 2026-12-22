import { statGame } from './shared/stat-game'

const URL = 'https://github.com/ServUO/ServUO'
const SLOTS = [['weapon', 'Weapon'], ['head', 'Head'], ['neck', 'Neck'], ['chest', 'Chest'], ['arms', 'Arms'], ['gloves', 'Gloves'], ['legs', 'Legs']] as const

export const ultimaOnline = statGame({
  slug: 'ultima-online', adapterVersion: '1.0.0', sourceUrl: URL, classSlot: 'class',
  slots: [{ id: 'class', label: 'Weapon skill', kinds: ['skill'], group: 'Weapon skill', required: true }, ...SLOTS.map(([id, label]) => ({ id, label, kinds: [id], group: label }))],
  kinds: { skill: 'Weapon skills', weapon: 'Weapons', head: 'Head', neck: 'Neck', chest: 'Chest', arms: 'Arms', gloves: 'Gloves', legs: 'Legs' },
  categories: [{ id: 'statistic', label: 'Best by statistic' }],
  stats: [
    { id: 'damage_max', label: 'Maximum damage', group: 'offence' },
    { id: 'damage_min', label: 'Minimum damage', group: 'offence' },
    { id: 'swing_seconds', label: 'Seconds per swing', group: 'offence', lowerIsBetter: true, digits: 2 },
    { id: 'physical', label: 'Physical resistance', group: 'defence' },
    { id: 'fire', label: 'Fire resistance', group: 'defence' },
    { id: 'cold', label: 'Cold resistance', group: 'defence' },
    { id: 'poison', label: 'Poison resistance', group: 'defence' },
    { id: 'energy', label: 'Energy resistance', group: 'defence' },
  ],
  metrics: [{ id: 'swings_per_second', label: 'Swings per second', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', digits: 2, objective: true, formula: 'rate' }, { id: 'damage_per_second', label: 'Damage per second', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', digits: 2, objective: true, formula: 'dps' }],
  formulas: [{ id: 'rate', name: 'Swings per second', expression: 'Swings per second = 1 / seconds per swing', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'seconds per swing', meaning: 'The base swing time of the weapon' }] }, { id: 'dps', name: 'Damage per second', expression: 'DPS = (minimum + maximum) / 2 / seconds per swing', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'seconds per swing', meaning: 'The base swing time of the weapon' }] }],
  derive: (t) => ({ swings_per_second: t.swing_seconds ? 1 / t.swing_seconds : null, damage_per_second: t.swing_seconds ? (t.damage_min! + t.damage_max!) / 2 / t.swing_seconds : null }),
  limitations: [
    'Numbers are the base values of items in the ServUO server emulator, not of the official game.',
    'Magic properties, materials, runic crafting, artifacts and set bonuses are not counted.',
    'Damage per second uses the base swing time: stamina, swing speed bonuses, skills, hit chance and resistances of the target are not counted.',
    'Shields are left out, because the source code does not say which weapons need both hands.',
    'The body part of each armor piece is read from its name in the code, and item names come from there too.',
    'Strength requirements are not checked. Elf-only and female-only items are left out.',
  ],
})
