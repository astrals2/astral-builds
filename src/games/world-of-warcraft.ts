import type { MetricDef } from '@/core/types'
import { statGame } from './shared/stat-game'

const URL = 'https://github.com/simulationcraft/simc'
const GEAR = [['head', 'Head'], ['neck', 'Neck'], ['shoulders', 'Shoulders'], ['back', 'Back'], ['chest', 'Chest'], ['wrists', 'Wrists'], ['hands', 'Hands'], ['waist', 'Waist'], ['legs', 'Legs'], ['feet', 'Feet'], ['finger1', 'Ring 1'], ['finger2', 'Ring 2'], ['trinket1', 'Trinket 1'], ['trinket2', 'Trinket 2'], ['main_hand', 'Main hand'], ['off_hand', 'Off hand']] as const
const TOTALS = [['strength', 'Strength'], ['agility', 'Agility'], ['intellect', 'Intellect'], ['stamina', 'Stamina'], ['crit', 'Critical strike rating'], ['haste', 'Haste rating'], ['mastery', 'Mastery rating'], ['versatility', 'Versatility rating']] as const
const CLASSES = ['Death Knight', 'Demon Hunter', 'Druid', 'Evoker', 'Hunter', 'Mage', 'Monk', 'Paladin', 'Priest', 'Rogue', 'Shaman', 'Warlock', 'Warrior']

const metric = (id: string, label: string, objective: boolean): MetricDef => ({ id, label, format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', digits: 0, objective, formula: objective ? 'item-level' : 'profile-total' })

export const worldOfWarcraft = statGame({
  slug: 'world-of-warcraft', adapterVersion: '1.0.0', sourceUrl: URL,
  stats: [],
  metrics: [metric('item_level', 'Average item level', true), { ...metric('pieces', 'Gear pieces', true), formula: 'pieces' }, ...TOTALS.map(([id, label]) => metric(id, label, false))],
  formulas: [
    { id: 'pieces', name: 'Gear pieces', expression: 'Number of gear slots filled', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'slot', meaning: 'One piece of gear' }] },
    { id: 'item-level', name: 'Average item level', expression: 'Sum of the item levels / number of pieces equipped', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'item level', meaning: 'As written in the profile' }] },
    { id: 'profile-total', name: 'Gear total', expression: 'Total as the simulator reports it for the published gear', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'Total', meaning: 'Unknown when any piece differs from the profile' }] },
  ],
  // Whether a specialisation can hold something in the off hand is only known from its profile.
  fits: (ctx, slot) => slot.id !== 'off_hand' || !ctx.equipped.class || !!(ctx.equipped.class.data?.gear as Record<string, string> | undefined)?.off_hand,
  refusal: (ctx) => `The profile of ${ctx.equipped.class!.name} has no off hand piece.`,
  derive(_, ctx) {
    const own = ctx.equipped.class, worn = GEAR.flatMap(([slot]) => ctx.equipped[slot] ?? []), levels = worn.flatMap((i) => i.stats.item_level ?? [])
    const gear = own?.data?.gear as Record<string, string> | undefined, totals = own?.data?.totals as Record<string, number> | undefined
    const published = !!gear && GEAR.every(([slot]) => ctx.equipped[slot]?.id === gear[slot])
    // An average of only the pieces that state a level would mislead.
    return { pieces: worn.length, item_level: levels.length && levels.length === worn.length ?levels.reduce((a, b) => a + b, 0) / levels.length : null, ...Object.fromEntries(TOTALS.map(([id]) => [id, published ? totals?.[id] ?? null : null])) }
  },
  slots: [
    { id: 'class', label: 'Specialisation', kinds: ['profile'], group: 'Specialisation', required: true },
    ...GEAR.map(([id, label]) => ({ id, label, kinds: [id.replace(/[12]$/, '').replace('_', '-')], group: 'Gear' })),
    { id: 'talents', label: 'Talents and rotation', kinds: ['talents'], group: 'Talents' },
  ],
  kinds: { profile: 'Specialisations', talents: 'Talents', head: 'Head', neck: 'Neck', shoulders: 'Shoulders', back: 'Back', chest: 'Chest', wrists: 'Wrists', hands: 'Hands', waist: 'Waist', legs: 'Legs', feet: 'Feet', finger: 'Rings', trinket: 'Trinkets', 'main-hand': 'Main hand', 'off-hand': 'Off hand' },
  categories: CLASSES.map((label) => ({ id: label.toLowerCase().replace(' ', '-'), label })),
  limitations: ['Gear, talents and consumables are SimulationCraft’s default raid profiles, made for simulation. They are not builds proven by players.', 'Damage, healing and survival are not simulated here.', 'Some profiles do not state item levels: the average is then unknown.','Stat totals are the simulator’s, and are shown only for the exact gear of the profile. Set bonuses, gems and enchants are not listed.', 'Item names are the simulator’s identifiers written as words, without punctuation. Racial choice and hero tree rules are not checked.'],
})
