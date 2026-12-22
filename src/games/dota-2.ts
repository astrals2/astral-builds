import { numbered, statGame } from './shared/stat-game'

const URL = 'https://dota2.fandom.com/wiki/Attributes'
/** Share of physical damage that gets through this much armour. */
export const throughArmour = (a: number) => 1 - (0.06 * a) / (1 + 0.06 * Math.abs(a))

export const dota2 = statGame({
  slug: 'dota-2', adapterVersion: '1.0.0', sourceUrl: 'https://github.com/odota/dotaconstants', classSlot: 'hero',
  slots: [{ id: 'hero', label: 'Hero', kinds: ['hero'], group: 'Hero', required: true }, ...numbered('item', 'Item', 6, ['item'], 'Items')],
  kinds: { hero: 'Heroes', item: 'Items' },
  inputs: [{ id: 'level', label: 'Hero level', group: 'attributes', type: 'number', default: 25, min: 1, max: 30 }, { id: 'target_armor', label: 'Target armour', group: 'target', type: 'number', default: 15, min: -20, max: 100 }],
  stats: [
    { id: 'str', label: 'Strength', group: 'utility' }, { id: 'agi', label: 'Agility', group: 'utility' }, { id: 'int', label: 'Intelligence', group: 'utility' },
    { id: 'attack_speed', label: 'Attack speed', group: 'offence', digits: 0 }, { id: 'spell_amp', label: 'Spell amplification (%)', group: 'offence' },
    { id: 'health', label: 'Health', group: 'defence', digits: 0 }, { id: 'armor', label: 'Armour', group: 'defence' }, { id: 'health_regen', label: 'Health regeneration', group: 'defence' }, { id: 'status_resist', label: 'Status resistance (%)', group: 'defence' }, { id: 'evasion', label: 'Evasion (%)', group: 'defence' },
    { id: 'mana', label: 'Mana', group: 'utility', digits: 0 }, { id: 'mana_regen', label: 'Mana regeneration', group: 'utility' }, { id: 'move_speed', label: 'Movement speed', group: 'utility', digits: 0 }, { id: 'gold', label: 'Gold cost', group: 'cost', lowerIsBetter: true, digits: 0, objective: false },
  ],
  metrics: [
    { id: 'attack_dps', label: 'Attack DPS on the target', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'attack' },
    { id: 'attack_damage', label: 'Attack damage', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'attack' },
    { id: 'ehp', label: 'Effective health, half physical and half magic', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'ehp' },
  ],
  formulas: [
    { id: 'attack', name: 'Attack DPS', expression: 'DPS = (Base + Primary attribute + Bonus) × Crit × AttackSpeed ÷ 100 ÷ AttackTime × (1 − 0.06 × Armour ÷ (1 + 0.06 × Armour))', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'Primary attribute', meaning: 'One damage per point, or 0.45 per point of every attribute for universal heroes' }, { symbol: 'Crit', meaning: 'Average of the strongest critical strike item' }], notes: 'Attack speed stops at 700.' },
    { id: 'ehp', name: 'Effective health', expression: 'EHP = Health ÷ ((1 − Physical resistance + 1 − Magic resistance) ÷ 2)', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'Health', meaning: 'Base + 22 per point of Strength + items' }] },
  ],
  statLabels: { damage: 'Damage', all_stats: 'All attributes', primary: 'Primary attribute', speed: 'Movement speed', speed_ranged: 'Movement speed (ranged)', speed_melee: 'Movement speed (melee)', speed_pct: 'Movement speed (%)', magic_resist: 'Magic resistance (%)', lifesteal: 'Lifesteal (%)', crit_chance: 'Critical strike chance (%)', crit_multiplier: 'Critical strike damage (%)',
    base_health: 'Base health', base_health_regen: 'Base health regeneration', base_mana: 'Base mana', base_mana_regen: 'Base mana regeneration', base_armor: 'Base armour', base_mr: 'Base magic resistance (%)', base_attack_min: 'Base damage (minimum)', base_attack_max: 'Base damage (maximum)', base_str: 'Base strength', base_agi: 'Base agility', base_int: 'Base intelligence', str_gain: 'Strength per level', agi_gain: 'Agility per level', int_gain: 'Intelligence per level', attack_range: 'Attack range', attack_time: 'Base attack time' },
  categories: [{ id: 'carry', label: 'Carry' }, { id: 'support', label: 'Support' }, { id: 'nuker', label: 'Nuker' }, { id: 'durable', label: 'Durable' }, { id: 'initiator', label: 'Initiator' }, { id: 'other', label: 'Other' }],
  limitations: ['Active abilities, auras and procs of items are text in the source, so they are not in the numbers.', 'Hero abilities, talents, facets and the +2 attribute levels are not counted.', 'Magic resistance from Intelligence is left out.', 'The game allows two copies of an item. This simulator does not.', 'Neutral items are not included.'],
  base(ctx) {
    const h = ctx.equipped.hero?.stats, n = Number(ctx.config.inputs.level) - 1
    if (!h) return { attack_speed: 100 } as Record<string, number>
    return { str: h.base_str! + h.str_gain! * n, agi: h.base_agi! + h.agi_gain! * n, int: h.base_int! + h.int_gain! * n, health: h.base_health ?? 0, mana: h.base_mana ?? 0, armor: h.base_armor ?? 0, health_regen: h.base_health_regen ?? 0, mana_regen: h.base_mana_regen ?? 0, attack_speed: h.attack_speed ?? 100, speed: h.move_speed ?? 0 }
  },
  read(item, ctx) {
    if (item.kind === 'hero') return {}
    const { all_stats = 0, primary = 0, speed_melee = 0, speed_ranged = 0, magic_resist: _, crit_chance: _c, crit_multiplier: _m, ...s } = item.stats, h = ctx.equipped.hero?.data, key = h?.primary === 'all' ? '' : String(h?.primary ?? '')
    const o: Record<string, number> = { ...s, speed: (s.speed ?? 0) + (h?.attack === 'Ranged' ? speed_ranged : speed_melee) }
    for (const a of ['str', 'agi', 'int']) o[a] = (o[a] ?? 0) + all_stats + (a === key ? primary : 0)
    return o
  },
  derive(t, ctx, steps) {
    const hero = ctx.equipped.hero, h = hero?.stats ?? {}, items = Object.values(ctx.equipped).filter((i) => i.kind === 'item')
    const health = t.health! + 22 * t.str!, armor = t.armor! + t.agi! / 6, speed = Math.min(700, t.attack_speed! + t.agi!)
    const own = hero?.data?.primary === 'all' ? 0.45 * (t.str! + t.agi! + t.int!) : (t[String(hero?.data?.primary)] ?? 0)
    const damage = ((h.base_attack_min ?? 0) + (h.base_attack_max ?? 0)) / 2 + own + (t.damage ?? 0), crit = 1 + Math.max(0, ...items.map((i) => ((i.stats.crit_chance ?? 0) / 100) * ((i.stats.crit_multiplier ?? 100) / 100 - 1)))
    const magic = [h.base_mr ?? 0, ...items.map((i) => i.stats.magic_resist ?? 0)].reduce((left, r) => left * (1 - r / 100), 1)
    steps.push({ label: 'Average critical strike multiplier', value: crit }, { label: 'Share of physical damage taken', value: throughArmour(armor) }, { label: 'Share of magic damage taken', value: magic })
    return { health, armor, attack_speed: speed, attack_damage: damage, mana: t.mana! + 12 * t.int!, mana_regen: t.mana_regen! + 0.05 * t.int!, health_regen: t.health_regen! + 0.1 * t.str!, move_speed: (t.speed ?? 0) * (1 + (t.speed_pct ?? 0) / 100),
      attack_dps: h.attack_time ? ((damage * crit * speed) / 100 / h.attack_time) * throughArmour(Number(ctx.config.inputs.target_armor)) : null, ehp: health / ((throughArmour(armor) + magic) / 2) }
  },
})
