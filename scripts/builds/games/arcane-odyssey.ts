import type { GameBuilds, Quick } from '.'
import { arcane } from '../arcane'

const SAFE = [{ metric: 'insanity', max: 1 }, { metric: 'drawback', max: 2 }], MIX = [...SAFE, { metric: 'power', min: 100 }, { metric: 'defense', min: 1000 }]
const GOALS: [objective: string, title: string, category: string, limits: NonNullable<Quick['limits']>, what: string, when: string][] = [
  ['power', 'highest power', 'offence', SAFE, 'the most power, whatever it costs in defence', 'You do not get hit.'],
  ['power', 'power with 1000 defence', 'balanced', [...SAFE, { metric: 'defense', min: 1000 }], 'the most power with at least 1000 defence', 'You want one set for everything.'],
  ['size', 'size', 'offence', MIX, 'the most attack size with at least 100 power and 1000 defence', 'You hit groups or players who dodge.'],
  ['dexterity', 'dexterity', 'offence', MIX, 'the most dexterity with at least 100 power and 1000 defence', 'You attack in quick succession.'],
  ['haste', 'haste', 'utility', MIX, 'the most haste with at least 100 power and 1000 defence', 'Your projectiles are too slow to land.'],
  ['range', 'range', 'utility', MIX, 'the most range with at least 100 power and 1000 defence', 'You fight from a distance.'],
  ['pierce', 'pierce', 'offence', MIX, 'the most pierce with at least 100 power and 1000 defence', 'Your enemies have a lot of resistance.'],
  ['defense', 'highest defence', 'tank', [...SAFE, { metric: 'power', min: 50 }], 'the most defence with at least 50 power', 'You fight bosses that hit hard.'],
  ['regeneration', 'regeneration', 'tank', [...SAFE, { metric: 'defense', min: 1000 }], 'the most regeneration with at least 1000 defence', 'You fight for a long time without rest.'],
  ['resistance', 'resistance', 'tank', [...SAFE, { metric: 'defense', min: 1000 }], 'the most resistance with at least 1000 defence', 'You want to take less damage from every hit.'],
]
export const arcaneOdyssey: GameBuilds = {
  specs: (d) => d.items.filter((i) => i.kind === 'magic').flatMap((m) => GOALS.map(([objective, title, category, limits, what, when]): Quick => ({ title: `${m.name}: ${title}`, category, objective, equip: { magic: m.id }, limits, summary: `Pieces, enchantments, modifiers and gems for ${what}, with ${m.name}.`, when, avoid: 'Using it below level 170: many pieces need the highest level.', adapt: 'Change one piece at a time and watch insanity and drawback.' }))),
  plan: { search: arcane, stages: (w) => ['power', 'defense', 'size', 'dexterity'].map((objective) => ({ objective, slots: w.adapter.slots.map((s) => s.id), limits: SAFE, why: `Raises ${objective.replace('defense', 'defence')}` })), steps: ['Every build stays at 1 insanity or less after warding and at 2 drawback or less.'] },
}
