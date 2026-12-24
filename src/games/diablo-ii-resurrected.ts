import type { CalcContext, GameItem } from '@/core/types'
import { numbered, statGame, type Totals } from './shared/stat-game'

const URL = 'https://github.com/blizzhackers/d2data', RES = ['fire', 'cold', 'light', 'poison'], NAME: Record<string, string> = { fire: 'Fire', cold: 'Cold', light: 'Lightning', poison: 'Poison', magic: 'Magic' }
/** The game numbers skill trees from 0, three for each class, in this order. */
export const TREES: Record<string, string[]> = {
  'class-amazon': ['Bow and Crossbow', 'Passive and Magic', 'Javelin and Spear'], 'class-sorceress': ['Fire', 'Lightning', 'Cold'], 'class-necromancer': ['Curses', 'Poison and Bone', 'Summoning'], 'class-paladin': ['Combat', 'Offensive Auras', 'Defensive Auras'],
  'class-barbarian': ['Combat', 'Masteries', 'Warcries'], 'class-druid': ['Summoning', 'Shape Shifting', 'Elemental'], 'class-assassin': ['Traps', 'Shadow Disciplines', 'Martial Arts'], 'class-warlock': ['Demon', 'Eldritch', 'Chaos'],
}
interface Weapon { base: number[]; one?: number[]; ed: number; ed_level: number; add: number[]; str: number; dex: number; hands: string }
interface Hero { code: string; base: Totals; life: number; perLevel: number; perVit: number }
const weaponOf = (i?: GameItem) => i?.data?.weapon as Weapon | undefined, heroOf = (ctx: CalcContext) => ctx.equipped.class?.data as unknown as Hero | undefined, levelOf = (ctx: CalcContext) => Number(ctx.config.inputs.level)
const pieces = (ctx: CalcContext, set: unknown) => Object.values(ctx.equipped).filter((i) => i?.data?.set === set).length
function read(item: GameItem, ctx: CalcContext): Totals {
  const out: Totals = {}, level = levelOf(ctx), add = (o: Totals) => { for (const [k, v] of Object.entries(o)) { if (k.endsWith('_level')) { const id = k.slice(0, -6); out[id] = (out[id] ?? 0) + Math.floor(v * level) } else out[k] = (out[k] ?? 0) + v } }
  add(item.stats); delete out.need_str; delete out.need_dex
  const steps = item.data?.steps as Record<string, Totals> | undefined
  if (steps) { const have = pieces(ctx, item.data!.set); for (const [n, bonus] of Object.entries(steps)) if (Number(n) <= have) add(bonus) }
  return out
}
/** Points in an attribute so that every equipped item can be worn. An item does not help itself. */
const pointsFor = (ctx: CalcContext, t: Totals, stat: 'str' | 'dex', base: number) => Math.max(0, ...Object.values(ctx.equipped).map((i) => (i?.stats[`need_${stat}`] ?? 0) - base - (t[stat] ?? 0) + (i ? (read(i, ctx)[stat] ?? 0) : 0)))
function spend(ctx: CalcContext, t: Totals) {
  const h = heroOf(ctx)
  if (!h) return null
  const str = pointsFor(ctx, t, 'str', h.base.str!), dex = pointsFor(ctx, t, 'dex', h.base.dex!)
  return { str, dex, vit: 5 * (levelOf(ctx) - 1) - str - dex }
}
const stat = (id: string, label: string, group: 'offence' | 'defence' | 'utility') => ({ id, label, group, digits: 0 })
const metric = (id: string, label: string, group: 'offence' | 'defence' | 'utility', provenance: 'calculated' | 'community', formula: string) => ({ id, label, format: 'number' as const, group, higherIsBetter: true, provenance, digits: 0, objective: true, formula })

export const diablo2Resurrected = statGame({
  slug: 'diablo-ii-resurrected', adapterVersion: '1.0.0', browseBy: ['tree'], sourceUrl: URL,
  slots: [{ id: 'class', label: 'Class', kinds: ['class'], group: 'Character', required: true }, ...([['weapon', 'Weapon'], ['shield', 'Shield'], ['helm', 'Helm'], ['armor', 'Armour'], ['gloves', 'Gloves'], ['belt', 'Belt'], ['boots', 'Boots'], ['amulet', 'Amulet']] as const).map(([id, label]) => ({ id, label, kinds: [id], group: 'Equipment' })), ...numbered('ring', 'Ring', 2, ['ring'], 'Equipment'), ...numbered('charm', 'Unique charm', 3, ['charm'], 'Inventory')],
  kinds: { class: 'Classes', weapon: 'Weapons', shield: 'Shields', helm: 'Helms', armor: 'Body armour', gloves: 'Gloves', belt: 'Belts', boots: 'Boots', amulet: 'Amulets', ring: 'Rings', charm: 'Unique charms' },
  inputs: [
    { id: 'level', label: 'Character level', group: 'attributes', type: 'number', default: 90, min: 1, max: 99 },
    { id: 'difficulty', label: 'Difficulty', group: 'conditions', type: 'select', default: 'hell', options: [{ value: 'normal', label: 'Normal' }, { value: 'nightmare', label: 'Nightmare' }, { value: 'hell', label: 'Hell' }] },
    { id: 'tree', label: 'Skill tree', group: 'conditions', type: 'select', default: 'none', options: [{ value: 'none', label: 'None' }, ...Object.entries(TREES).flatMap(([id, list], c) => list.map((t, i) => ({ value: String(c * 3 + i), label: `${id[6]!.toUpperCase()}${id.slice(7)}: ${t}` })))] },
  ],
  stats: [
    stat('fcr', 'Faster cast rate (%)', 'offence'), stat('ias', 'Increased attack speed (%)', 'offence'), stat('life_leech', 'Life stolen per hit (%)', 'offence'), stat('mana_leech', 'Mana stolen per hit (%)', 'offence'), stat('crushing', 'Crushing blow (%)', 'offence'), stat('deadly', 'Deadly strike (%)', 'offence'), stat('open_wounds', 'Open wounds (%)', 'offence'), stat('attack_rating', 'Attack rating from items', 'offence'),
    ...[...RES, 'magic'].flatMap((e) => [stat(`extra_${e}`, `${NAME[e]} skill damage (%)`, 'offence'), stat(`pierce_${e}`, `Enemy ${NAME[e]!.toLowerCase()} resistance reduced (%)`, 'offence')]),
    stat('fhr', 'Faster hit recovery (%)', 'defence'), stat('dr_flat', 'Damage reduced by', 'defence'), stat('mdr_flat', 'Magic damage reduced by', 'defence'), stat('replenish', 'Life replenished', 'defence'), stat('frw', 'Faster run (%)', 'utility'), stat('mf', 'Magic find (%)', 'utility'), stat('gold', 'Extra gold (%)', 'utility'), stat('experience', 'Extra experience (%)', 'utility'), stat('mana_regen', 'Mana regeneration (%)', 'utility'),
  ],
  metrics: [
    metric('tree_skills', 'Added levels to the chosen skill tree', 'offence', 'calculated', 'skills'), metric('weapon_damage', 'Average weapon hit before skills', 'offence', 'community', 'hit'),
    metric('life', 'Life', 'defence', 'community', 'life'), metric('ehp', 'Effective life against physical hits', 'defence', 'community', 'life'), metric('defence', 'Defence', 'defence', 'calculated', 'attributes'),
    ...RES.map((r) => metric(`res_${r}`, `${NAME[r]} resistance (%)`, 'defence', 'calculated', 'resist')), metric('res_lowest', 'Lowest of fire, cold and lightning resistance (%)', 'defence', 'calculated', 'resist'), metric('dr_pct', 'Physical damage reduced (%)', 'defence', 'community', 'life'),
    metric('points_str', 'Points in strength', 'utility', 'calculated', 'attributes'), metric('points_dex', 'Points in dexterity', 'utility', 'calculated', 'attributes'), metric('points_vit', 'Points left for vitality', 'utility', 'calculated', 'attributes'),
  ],
  formulas: [
    { id: 'skills', name: 'Skill levels', expression: 'All skills + skills of your class + skills of the chosen tree', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'chosen tree', meaning: 'Bonuses to a single skill are not counted' }] },
    { id: 'hit', name: 'Weapon hit', expression: '(Base × (1 + weapon ED) + added damage) × (1 + (Str × bonus + Dex × bonus) ÷ 100 + other ED)', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'ED', meaning: 'Enhanced damage' }, { symbol: 'bonus', meaning: 'Strength and dexterity bonus of the weapon, from the game files' }] },
    { id: 'life', name: 'Life', expression: '(Class life + level + vitality) × (1 + life %) + added life. Effective life = life ÷ (1 − physical reduction, 50% at most)', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'Class life', meaning: 'Starting life, life per level and life per vitality of each class, from the game files' }] },
    { id: 'attributes', name: 'Attribute points', expression: '5 points per level: enough strength and dexterity to wear everything, the rest in vitality', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'Points left', meaning: 'Below zero, the equipment cannot be worn at this level' }] },
    { id: 'resist', name: 'Resistance', expression: 'Items + difficulty penalty, up to 75% + added maximum (95% at most)', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'penalty', meaning: 'Resistance penalty of the difficulty, from the game files' }] },
  ],
  statLabels: { str: 'Strength', dex: 'Dexterity', vit: 'Vitality', energy: 'Energy', mana: 'Mana', mana_pct: 'Mana (%)', life_pct: 'Life (%)', all_skills: 'All skills', skills_own: 'Skills of your class', need_str: 'Strength needed', need_dex: 'Dexterity needed', block: 'Chance to block (%)', enhanced_damage: 'Enhanced damage (%)', dmg_min: 'Minimum damage', dmg_max: 'Maximum damage', defence_melee: 'Defence against melee', defence_missile: 'Defence against missiles',
    ...Object.fromEntries(RES.map((r) => [`max_${r}`, `Maximum ${NAME[r]!.toLowerCase()} resistance (%)`])), ...Object.fromEntries(Object.entries(TREES).flatMap(([id, list], c) => [[`skills_${id.slice(6, 9)}`, `${id[6]!.toUpperCase()}${id.slice(7)} skills`], ...list.map((t, i) => [`tab_${c * 3 + i}`, `${t} skills`])])),
    ...Object.fromEntries([['defence', 'Defence'], ['life', 'Life'], ['mana', 'Mana'], ['str', 'Strength'], ['dex', 'Dexterity'], ['vit', 'Vitality'], ['mf', 'Magic find (%)'], ['gold', 'Extra gold (%)'], ['attack_rating', 'Attack rating'], ['deadly', 'Deadly strike (%)'], ['res_light', 'Lightning resistance (%)'], ['defence_missile', 'Defence against missiles']].map(([k, l]) => [`${k}_level`, `${l} per level`])) },
  categories: [{ id: 'skills', label: 'Skill levels' }, { id: 'weapon', label: 'Weapon damage' }, { id: 'magic-find', label: 'Magic find' }, { id: 'tank', label: 'Tank' }, { id: 'levelling', label: 'Levelling' }],
  limitations: ['Damage of skills is not calculated: only the levels that items add to them.', 'Properties that roll are taken at their middle.', 'Empty sockets, rare, magic and crafted items, and jewels are not included. Runewords are shown in one good base for each use.', 'A second weapon in the other hand is not included, for Barbarians and Assassins.', 'Attribute points and resistances from quests are not counted, so real characters have a little more.', 'Effects that start by chance, auras and charges are shown as text but not counted.'],
  read,
  fits(ctx, slot, item) {
    if (Number(item.data?.level ?? 0) > levelOf(ctx)) return false
    const w = ctx.equipped.weapon?.data
    return !(slot.id === 'shield' && w?.two) || (w?.two === 'bar' && heroOf(ctx)?.code === 'bar')
  },
  refusal: (ctx, slot, item) => (Number(item.data?.level ?? 0) > levelOf(ctx) ? `${item.name} needs level ${item.data!.level}.` : slot.id === 'shield' ? `${ctx.equipped.weapon!.name} uses both hands.` : null),
  derive(t, ctx) {
    const h = heroOf(ctx), p = spend(ctx, t), at = (k: string) => t[k] ?? 0, tree = String(ctx.config.inputs.tree), code = h?.code ?? '', level = levelOf(ctx)
    const penalty = (ctx.aux.penalty as Totals)[String(ctx.config.inputs.difficulty)] ?? 0, res = Object.fromEntries(RES.map((r) => [`res_${r}`, Math.min(95, 75 + at(`max_${r}`), at(`res_${r}`) + penalty)]))
    const w = weaponOf(ctx.equipped.weapon), str = (h?.base.str ?? 0) + (p?.str ?? 0) + at('str'), dex = (h?.base.dex ?? 0) + (p?.dex ?? 0) + at('dex')
    const range = w && (ctx.equipped.shield && w.one ? w.one : w.base), hit = w && range ? ((range[0]! + range[1]!) / 2 * (1 + (w.ed + Math.floor(w.ed_level * level)) / 100) + (w.add[0]! + w.add[1]! + at('dmg_min') + at('dmg_max')) / 2) * (1 + (str * w.str + dex * w.dex) / 10_000 + at('enhanced_damage') / 100) : null
    const life = h && p ? (h.life + h.perLevel * (level - 1) + h.perVit * (Math.max(0, p.vit) + at('vit'))) * (1 + at('life_pct') / 100) + at('life') : null, reduced = Math.min(50, at('dr_pct'))
    const own = tree !== 'none' && Object.keys(TREES).indexOf(ctx.equipped.class?.id ?? '') === Math.floor(Number(tree) / 3)
    return { tree_skills: at('all_skills') + at('skills_own') + at(`skills_${code}`) + (own ? at(`tab_${tree}`) : 0), weapon_damage: hit, life, ehp: life == null ? null : life / (1 - reduced / 100), dr_pct: reduced, defence: at('defence') + Math.floor(dex / 4), ...res, res_lowest: Math.min(res.res_fire!, res.res_cold!, res.res_light!), points_str: p?.str ?? null, points_dex: p?.dex ?? null, points_vit: p?.vit ?? null }
  },
  rules(ctx, t) { const p = spend(ctx, t); return p && p.vit < 0 ? [{ level: 'error', message: `This equipment needs ${p.str} points in strength and ${p.dex} in dexterity, more than level ${levelOf(ctx)} gives.` }] : [] },
})
