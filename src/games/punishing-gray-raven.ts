import { numbered, statGame } from './shared/stat-game'

const URL = 'https://grayravens.com/wiki/Characters'
const ROLES = ['Attacker', 'Tank', 'Support', 'Amplifier', 'Vanguard', 'Annihilator', 'Observer', 'Breaker', 'Overlinker']

export const punishingGrayRaven = statGame({
  slug: 'punishing-gray-raven', adapterVersion: '1.0.0', sourceUrl: URL, classSlot: 'frame',
  stats: [],
  metrics: [{ id: 'memories', label: 'Memories equipped', format: 'number', group: 'utility', higherIsBetter: true, provenance: 'calculated', digits: 0, objective: true, formula: 'memories' }],
  formulas: [{ id: 'memories', name: 'Memories equipped', expression: 'Number of memory slots filled', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'memory', meaning: 'One equipped memory' }] }],
  derive: (_, ctx) => ({ memories: Object.keys(ctx.equipped).filter((slot) => slot.startsWith('memory-') && ctx.equipped[slot]).length }),
  slots: [
    { id: 'frame', label: 'Frame', kinds: ['frame'], group: 'Frame', required: true },
    { id: 'weapon', label: 'Weapon', kinds: ['weapon'], group: 'Weapon' },
    { id: 'cub', label: 'CUB', kinds: ['cub'], group: 'CUB' },
    ...numbered('memory', 'Memory', 6, ['memory'], 'Memories'),
  ],
  kinds: { frame: 'Frames', weapon: 'Weapons', cub: 'CUBs', memory: 'Memories' },
  categories: ROLES.map((label) => ({ id: label.toLowerCase(), label })),
  limitations: ['Each build is what the GRAY RAVENS wiki recommends for the frame. It is not measured here.', 'Set bonuses, resonances, harmony, weapon and CUB effects, skills and damage are not calculated.', 'The wiki covers the Global version and may be behind the latest patch.', 'Placements make switching sets easier and may not be the best for attributes.'],
})
