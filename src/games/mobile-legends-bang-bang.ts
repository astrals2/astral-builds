import { numbered, statGame } from './shared/stat-game'

const URL = 'https://github.com/p3hndrx/MLBB-API'
export const mobileLegends = statGame({
  slug: 'mobile-legends-bang-bang', adapterVersion: '1.0.0', sourceUrl: URL, classSlot: 'hero',
  slots: [{ id: 'hero', label: 'Hero', kinds: ['hero'], group: 'Hero', required: true }, { id: 'boots', label: 'Boots', kinds: ['boots'], group: 'Equipment' }, ...numbered('item', 'Equipment', 5, ['item'], 'Equipment')],
  kinds: { hero: 'Heroes', item: 'Equipment', boots: 'Boots' },
  inputs: [{ id: 'target_defence', label: 'Target defence', group: 'target', type: 'number', default: 100, min: 0, max: 1000 }, { id: 'hero_hp', label: 'Hero HP before equipment', group: 'attributes', type: 'number', default: 2500, min: 0, max: 20000, help: 'Hero base stats are not in the source. Type the number from the game.' }],
  stats: [
    { id: 'physical_attack', label: 'Physical attack', group: 'offence', digits: 0 }, { id: 'magic_power', label: 'Magic power', group: 'offence', digits: 0 }, { id: 'attack_speed', label: 'Attack speed (%)', group: 'offence' }, { id: 'physical_pen', label: 'Physical penetration', group: 'offence' }, { id: 'physical_pen_pct', label: 'Physical penetration (%)', group: 'offence' }, { id: 'magic_pen', label: 'Magic penetration', group: 'offence' }, { id: 'magic_pen_pct', label: 'Magic penetration (%)', group: 'offence' },
    { id: 'hp', label: 'HP', group: 'defence', digits: 0 }, { id: 'physical_defense', label: 'Physical defence', group: 'defence', digits: 0 }, { id: 'magic_defense', label: 'Magic defence', group: 'defence', digits: 0 }, { id: 'physical_lifesteal', label: 'Lifesteal (%)', group: 'defence' }, { id: 'spell_vamp', label: 'Spell vamp (%)', group: 'defence' },
    { id: 'cd_reduction', label: 'Cooldown reduction (%)', group: 'utility' }, { id: 'movement_speed', label: 'Movement speed', group: 'utility' }, { id: 'movement_speed_pct', label: 'Movement speed (%)', group: 'utility' }, { id: 'gold', label: 'Gold cost', group: 'cost', lowerIsBetter: true, digits: 0, objective: false },
  ],
  metrics: [
    { id: 'physical_power', label: 'Physical attack after defence', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'power' },
    { id: 'magic_after', label: 'Magic power after defence', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'power' },
    { id: 'attack_rating', label: 'Physical attack after defence, with attack speed', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'power' },
    { id: 'durability', label: 'Extra effective HP from equipment', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'durability' },
  ],
  formulas: [
    { id: 'power', name: 'Attack after defence', expression: 'Power = Attack × 120 ÷ (120 + Target defence × (1 − Penetration%) − Penetration)', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'Attack', meaning: 'Physical attack or magic power from equipment' }], notes: 'Compares equipment. Hero base stats are not in the source, so this is not the damage of a hit.' },
    { id: 'durability', name: 'Extra effective HP', expression: 'EHP = (Hero HP + HP) × (1 + (Physical defence + Magic defence) ÷ 240) − Hero HP', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'Hero HP', meaning: 'The input "Hero HP before equipment"' }] },
  ],
  categories: ['Assassin', 'Fighter', 'Mage', 'Marksman', 'Support', 'Tank'].map((l) => ({ id: l.toLowerCase(), label: l })),
  limitations: ['Hero base stats and critical chance are not in the source, so items that rely on critical hits look weaker than they are.', 'Unique passives are text. Only the penetration written in them is counted.', 'Emblems and battle spells are not in the source.', 'Effective HP starts from the hero HP you type; published builds use 2,500 for every hero.'],
  read: (i) => (i.kind !== 'hero' ? i.stats : {}),
  derive(t, ctx) {
    const d = Number(ctx.config.inputs.target_defence), own = Number(ctx.config.inputs.hero_hp), after = (attack: number, pct: number, flat: number) => (attack * 120) / (120 + Math.max(0, d * (1 - pct / 100) - flat))
    const physical_power = after(t.physical_attack!, t.physical_pen_pct!, t.physical_pen!)
    return { physical_power, magic_after: after(t.magic_power!, t.magic_pen_pct!, t.magic_pen!), attack_rating: physical_power * (1 + t.attack_speed! / 100), durability: (own + t.hp!) * (1 + (t.physical_defense! + t.magic_defense!) / 240) - own }
  },
})
