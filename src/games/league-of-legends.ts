import type { CalcContext } from '@/core/types'
import { numbered, statGame } from './shared/stat-game'

const at18 = (ctx: CalcContext, base: string, growth: string) => {
  const s = ctx.equipped.champion?.stats ?? {}, n = Number(ctx.config.inputs.level) - 1
  return (s[base] ?? 0) + (s[growth] ?? 0) * n * (0.7025 + 0.0175 * n)
}
const URL = 'https://wiki.leagueoflegends.com/en-us/Champion_statistic'
const RUNES = ['keystone', 'rune-1', 'rune-2', 'rune-3']

export const leagueOfLegends = statGame({
  slug: 'league-of-legends', adapterVersion: '1.0.0', sourceUrl: 'https://developer.riotgames.com/docs/lol#data-dragon', classSlot: 'champion',
  slots: [
    { id: 'champion', label: 'Champion', kinds: ['champion'], group: 'Champion', required: true }, { id: 'boots', label: 'Boots', kinds: ['boots'], group: 'Items' }, ...numbered('item', 'Item', 5, ['item'], 'Items'),
    { id: 'keystone', label: 'Keystone', kinds: ['keystone'], group: 'Runes' }, ...numbered('rune', 'Rune', 3, ['rune'], 'Runes'), ...numbered('second-rune', 'Secondary rune', 2, ['rune'], 'Runes'), ...numbered('spell', 'Summoner spell', 2, ['spell'], 'Summoner spells'),
  ],
  kinds: { champion: 'Champions', item: 'Items', boots: 'Boots', keystone: 'Keystones', rune: 'Runes', spell: 'Summoner spells' },
  inputs: [
    { id: 'level', label: 'Champion level', group: 'attributes', type: 'number', default: 18, min: 1, max: 18 },
    { id: 'target_armor', label: 'Target armour', group: 'target', type: 'number', default: 100, min: 0, max: 1000 }, { id: 'target_mr', label: 'Target magic resist', group: 'target', type: 'number', default: 70, min: 0, max: 1000 },
  ],
  stats: [
    { id: 'ad', label: 'Attack damage', group: 'offence', digits: 0 }, { id: 'ap', label: 'Ability power', group: 'offence', digits: 0 }, { id: 'attack_speed', label: 'Bonus attack speed (%)', group: 'offence' }, { id: 'crit', label: 'Critical strike chance (%)', group: 'offence' },
    { id: 'lethality', label: 'Lethality', group: 'offence' }, { id: 'armor_pen_pct', label: 'Armour penetration (%)', group: 'offence' }, { id: 'magic_pen', label: 'Magic penetration', group: 'offence' }, { id: 'magic_pen_pct', label: 'Magic penetration (%)', group: 'offence' },
    { id: 'health', label: 'Health', group: 'defence', digits: 0 }, { id: 'armor', label: 'Armour', group: 'defence', digits: 0 }, { id: 'mr', label: 'Magic resist', group: 'defence', digits: 0 }, { id: 'life_steal', label: 'Life steal (%)', group: 'defence' }, { id: 'omnivamp', label: 'Omnivamp (%)', group: 'defence' },
    { id: 'haste', label: 'Ability haste', group: 'utility', digits: 0 }, { id: 'mana', label: 'Mana', group: 'utility', digits: 0 }, { id: 'speed_total', label: 'Movement speed', group: 'utility', digits: 0 }, { id: 'heal_power', label: 'Heal and shield power (%)', group: 'utility' },
    { id: 'gold', label: 'Gold cost', group: 'cost', lowerIsBetter: true, digits: 0, objective: false },
  ],
  metrics: [
    { id: 'attack_dps', label: 'Basic attack DPS on the target', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'attack' },
    { id: 'spell_power', label: 'Ability power after magic resist', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'spell' },
    { id: 'ehp', label: 'Effective health, half physical and half magic', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'ehp' },
  ],
  formulas: [
    { id: 'attack', name: 'Basic attack DPS', expression: 'DPS = AD × AttackSpeed × (1 + Crit × (0.75 + CritDamage)) × 100 ÷ (100 + Armour left)', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'AttackSpeed', meaning: 'Base × (1 + growth + bonus)' }, { symbol: 'Armour left', meaning: 'Target armour × (1 − penetration%) − lethality' }] },
    { id: 'spell', name: 'Ability power after magic resist', expression: 'Power = AP × 100 ÷ (100 + Magic resist left)', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'Magic resist left', meaning: 'Target magic resist × (1 − penetration%) − flat penetration' }], notes: 'Compares item sets. It is not the damage of an ability: ability scaling is not in the source.' },
    { id: 'ehp', name: 'Effective health', expression: 'EHP = Health × (1 + (Armour + Magic resist) ÷ 200)', provenance: 'community', sourceUrl: URL, variables: [] },
  ],
  statLabels: { crit_damage: 'Critical strike damage (%)', speed: 'Movement speed', speed_pct: 'Movement speed (%)', mana_regen: 'Base mana regeneration (%)', health_regen: 'Base health regeneration (%)', tenacity: 'Tenacity (%)', adaptive: 'Adaptive force', cooldown: 'Cooldown (s)', hp: 'Health at level 1', hpperlevel: 'Health per level', mp: 'Mana at level 1', mpperlevel: 'Mana per level', movespeed: 'Movement speed', armorperlevel: 'Armour per level', spellblock: 'Magic resist at level 1', spellblockperlevel: 'Magic resist per level', attackrange: 'Attack range', hpregen: 'Health regeneration', hpregenperlevel: 'Health regeneration per level', mpregen: 'Mana regeneration', mpregenperlevel: 'Mana regeneration per level', attackdamage: 'Attack damage at level 1', attackdamageperlevel: 'Attack damage per level', attackspeed: 'Base attack speed', attackspeedperlevel: 'Attack speed per level (%)' },
  categories: [{ id: 'fighter', label: 'Fighter' }, { id: 'tank', label: 'Tank' }, { id: 'mage', label: 'Mage' }, { id: 'assassin', label: 'Assassin' }, { id: 'marksman', label: 'Marksman' }, { id: 'support', label: 'Support' }],
  limitations: ['Item passives, runes and champion abilities are text in the source, so they are not in the numbers.', 'Ability scaling is not in the source. Champions that depend on it may want other items.', 'Runes and summoner spells have no numbers to compare. They are matched by the words in their text.', 'Stat shards and elixirs are not in the source.'],
  focus: { attacks: { label: 'Attacks', match: /\battack/i }, abilities: { label: 'Abilities', match: /abilit|spell/i }, survival: { label: 'Staying alive', match: /health|heal|shield|armor|magic resist|\bMR\b/i } },
  base: (ctx) => ({ ad: at18(ctx, 'attackdamage', 'attackdamageperlevel'), health: at18(ctx, 'hp', 'hpperlevel'), mana: at18(ctx, 'mp', 'mpperlevel'), armor: at18(ctx, 'armor', 'armorperlevel'), mr: at18(ctx, 'spellblock', 'spellblockperlevel'), speed: ctx.equipped.champion?.stats.movespeed ?? 0 }),
  read: (item) => (item.kind === 'item' || item.kind === 'boots' ? item.stats : {}),
  fits(ctx, slot, item) {
    if (item.kind !== 'rune' && item.kind !== 'keystone') return true
    const { path, row } = item.data as { path: string; row: number }, of = (id: string) => (id === slot.id ? undefined : (ctx.equipped[id]?.data as { path: string; row: number } | undefined))
    const second = slot.id.startsWith('second'), main = RUNES.map(of).find(Boolean)?.path, other = of(slot.id === 'second-rune-1' ? 'second-rune-2' : 'second-rune-1')
    if (second) return path !== main && (!other || (other.path === path && other.row !== row))
    return (!main || main === path) && other?.path !== path && of('second-rune-2')?.path !== path && (slot.id === 'keystone' || row === Number(slot.id.at(-1)))
  },
  refusal: (_, slot, item) => `${item.name} does not fit ${slot.label} with these runes.`,
  derive(t, ctx, steps) {
    const s = ctx.equipped.champion?.stats, i = ctx.config.inputs, n = Number(i.level) - 1
    const speed_total = (t.speed ?? 0) * (1 + (t.speed_pct ?? 0) / 100)
    if (!s) return { speed_total } as Record<string, number>
    const rate = (s.attackspeed ?? 0) * (1 + ((s.attackspeedperlevel ?? 0) * n * (0.7025 + 0.0175 * n) + t.attack_speed!) / 100), crit = Math.min(1, t.crit! / 100)
    const armour = Math.max(0, Number(i.target_armor) * (1 - t.armor_pen_pct! / 100) - t.lethality!), mr = Math.max(0, Number(i.target_mr) * (1 - t.magic_pen_pct! / 100) - t.magic_pen!)
    const each = t.ad! * (1 + crit * (0.75 + (t.crit_damage ?? 0) / 100))
    steps.push({ label: 'Attacks per second', value: rate }, { label: 'Average basic attack', value: each }, { label: 'Target armour left', value: armour }, { label: 'Target magic resist left', value: mr })
    return { speed_total, crit: crit * 100, attack_dps: (each * rate * 100) / (100 + armour), spell_power: (t.ap! * 100) / (100 + mr), ehp: t.health! * (1 + (t.armor! + t.mr!) / 200) }
  },
})
