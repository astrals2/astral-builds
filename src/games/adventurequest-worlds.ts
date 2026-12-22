import { statGame } from './shared/stat-game'

const URL = 'https://aqwwiki.wikidot.com/classes'
const ENHANCEMENTS = ['Fighter', 'Thief', 'Hybrid', 'Wizard', 'Healer', 'Lucky']

export const adventureQuestWorlds = statGame({
  slug: 'adventurequest-worlds', adapterVersion: '1.0.0', sourceUrl: URL,
  stats: [],
  metrics: [{ id: 'skills', label: 'Listed skills', format: 'number', group: 'utility', higherIsBetter: true, provenance: 'calculated', digits: 0, objective: true, formula: 'skills' }],
  formulas: [{ id: 'skills', name: 'Listed skills', expression: 'Number of skills described on the class page', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'skill', meaning: 'One skill of the class' }] }],
  derive: (_, ctx) => ({ skills: (ctx.equipped.class?.data?.skills as string[] | undefined)?.length ?? 0 }),
  slots: [
    { id: 'class', label: 'Class', kinds: ['class'], group: 'Class', required: true },
    { id: 'enhancement', label: 'Enhancement', kinds: ['enhancement'], group: 'Enhancement' },
  ],
  kinds: { class: 'Classes', enhancement: 'Enhancements' },
  categories: ENHANCEMENTS.map((label) => ({ id: label.toLowerCase(), label })),
  limitations: ['Each build is a class with the enhancement its wiki page recommends. The recommendation is the wiki’s, not measured here.', 'Skill texts are the wiki’s. Damage, healing, mana and combos are not simulated.', 'Weapons, armour, capes, helms, potions and special weapon effects are not included.', 'Only classes on the first page of the wiki’s class list are covered. Classes with the same skills appear once.', 'Some classes are rare, seasonal or paid: check on the wiki page how the class is obtained.'],
})
