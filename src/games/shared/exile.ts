import type { CalcContext, GameItem, Issue } from '@/core/types'
import { numbered, statGame, type Totals } from './stat-game'

type Mod = [string, string, number, string[]?, string[]?]
interface Skill { level: number; attack: boolean; types: string[]; flags: string[]; weapons?: string[]; base: Record<string, number[]>; mult: number; eff: number; crit: number | null; time: number; speed: number; extra: number; cooldown: number | null; attackTime: number | null; mods: Mod[] }
interface Support { require: string[]; exclude: string[]; add: string[]; mods: Mod[] }
interface Weapon { dmg: Record<string, number[]>; speed: number; crit: number }
/** The order in which damage changes type: it never goes back. */
const ORDER = ['physical', 'lightning', 'cold', 'fire', 'chaos'], NAME: Record<string, string> = { physical: 'Physical', lightning: 'Lightning', cold: 'Cold', fire: 'Fire', chaos: 'Chaos' }, ELEMENTAL = ['lightning', 'cold', 'fire']
const SUPPORTS = [1, 2, 3, 4, 5].map((i) => `support-${i}`), RANGED = ['Bow', 'Crossbow', 'Wand']
const skillOf = (ctx: CalcContext) => ctx.equipped.skill?.data as unknown as Skill | undefined, supportOf = (i: GameItem) => i.data as unknown as Support
/** The game writes these conditions with the operator after its operands. */
export function matches(expression: string[], types: Set<string>) {
  const stack: boolean[] = []
  for (const t of expression) {
    if (t === 'OR' || t === 'AND') { const b = stack.pop() ?? false, a = stack.pop() ?? false; stack.push(t === 'OR' ? a || b : a && b) } else if (t === 'NOT') stack.push(!stack.pop()); else stack.push(types.has(t))
  }
  return stack.some(Boolean)
}
const typesWith = (ctx: CalcContext, slot?: string) => new Set([...(skillOf(ctx)?.types ?? []), ...SUPPORTS.filter((s) => s !== slot).flatMap((s) => (ctx.equipped[s] ? supportOf(ctx.equipped[s]!).add : []))])
function applies(ctx: CalcContext, slot: string, i: GameItem) { const s = supportOf(i), types = typesWith(ctx, slot); return !skillOf(ctx) || ((!s.require.length || matches(s.require, types)) && !(s.exclude.length && matches(s.exclude, types))) }

function damage(ctx: CalcContext, second: boolean) {
  const s = skillOf(ctx), held = ctx.equipped.weapon, w = held?.data?.weapon as Weapon | undefined
  if (!s || (s.attack && (!w || (s.weapons && !s.weapons.includes(held!.type!))))) return null
  const types = typesWith(ctx), kind = held?.type ?? '', flags = new Set([s.attack ? 'Attack' : 'Spell', s.attack ? 'Attack' : 'Cast', 'Hit', ...s.flags, ...(s.attack ? ['Weapon', held!.data!.two ? 'Weapon2H' : 'Weapon1H', RANGED.includes(kind) ? 'WeaponRanged' : 'WeaponMelee', kind.split(' ').at(-1)!.replace('Handed', '')] : []), ...(s.attack && s.flags.includes('Melee') ? ['MeleeHit'] : [])])
  const mods: Mod[] = []
  for (const [slot, item] of Object.entries(ctx.equipped)) for (const m of (item?.data?.mods as Mod[] | undefined) ?? []) if ((slot === 'skill' || slot.startsWith('support') || !(m[3]?.includes('Weapon'))) && (m[3] ?? []).every((f) => flags.has(f)) && (!m[4]?.length || m[4].some((k) => types.has(k) || flags.has(k)))) mods.push(m)
  const sum = (names: string[], kind: string) => mods.reduce((n, m) => (m[1] === kind && names.includes(m[0]) ? n + m[2] : n), 0), more = (names: string[]) => mods.reduce((n, m) => (m[1] === 'MORE' && names.includes(m[0]) ? n * (1 + m[2] / 100) : n), 1), scale = (names: string[]) => Math.max(0, 1 + sum(names, 'INC') / 100) * more(names)
  let parts = ORDER.map((t) => { const own = s.attack ? w!.dmg[t] : s.base[t], k = s.attack ? s.mult : 1; return { type: t, path: [t], min: (own?.[0] ?? 0) * k + sum([`${NAME[t]}Min`], 'BASE') * s.eff, max: (own?.[1] ?? 0) * k + sum([`${NAME[t]}Max`], 'BASE') * s.eff } }).filter((p) => p.max > 0)
  for (const from of ORDER) {
    const next: typeof parts = []
    for (const p of parts) {
      if (p.type !== from) { next.push(p); continue }
      const group = [NAME[from]!, ...(from !== 'chaos' ? ['NonChaos'] : []), ...(ELEMENTAL.includes(from) ? ['Elemental'] : []), ''], list = ORDER.filter((t) => t !== from && (second || ORDER.indexOf(t) > ORDER.indexOf(from)))
      const turned = list.map((t) => ({ t, v: Math.max(0, sum(group.flatMap((g) => [`Skill${g}DamageConvertTo${NAME[t]}`, `${g}DamageConvertTo${NAME[t]}`]), 'BASE')) })), total = turned.reduce((n, c) => n + c.v, 0), fit = total > 100 ? 100 / total : 1, left = 1 - Math.min(100, total) / 100
      const child = (t: string, v: number) => ({ type: t, path: second ? [t] : [...p.path, t], min: p.min * v, max: p.max * v })
      // In the second game damage can turn into any type, so a changed part is settled at once and does not change again.
      const made = [...turned.filter((c) => c.v).map((c) => child(c.t, (c.v * fit) / 100)), ...list.map((t) => ({ t, v: sum(group.map((g) => `${g}DamageGainAs${NAME[t]}`), 'BASE') })).filter((c) => c.v).map((c) => child(c.t, c.v / 100))]
      if (left > 0) next.push({ ...p, min: p.min * left, max: p.max * left, type: second ? `done-${p.type}` : p.type })
      next.push(...(second ? made.map((m) => ({ ...m, type: `done-${m.type}` })) : made))
    }
    parts = next
  }
  const byType: Totals = {}
  for (const p of parts) {
    const end = p.type.replace('done-', '')
    if (sum([`DealNo${NAME[end]}`, 'DealNoDamage', ...(ELEMENTAL.includes(end) ? ['DealNoElemental'] : [])], 'FLAG')) continue
    byType[end] = (byType[end] ?? 0) + ((p.min + p.max) / 2) * scale(['Damage', ...p.path.map((t) => `${NAME[t]}Damage`), ...(p.path.some((t) => ELEMENTAL.includes(t)) ? ['ElementalDamage'] : [])])
  }
  const hit = Object.values(byType).reduce((n, v) => n + v, 0), crit = Math.min(100, Math.max(0, ((s.crit ?? (s.attack ? w!.crit : 0)) + sum(['CritChance'], 'BASE')) * scale(['CritChance'])))
  const bonus = second ? 100 * Math.max(0, 1 + sum(['CritMultiplier'], 'INC') / 100) * more(['CritMultiplier']) + sum(['CritMultiplier'], 'BASE') : 50 + sum(['CritMultiplier'], 'BASE')
  const rate = 1 / (1 / ((s.attack ? (s.attackTime ? 1000 / s.attackTime : w!.speed) * (1 + s.speed / 100) : 1 / s.time) * scale(['Speed'])) + s.extra), used = s.cooldown ? Math.min(rate, 1 / s.cooldown) : rate
  return { hit, crit, bonus, rate: used, dps: hit * (1 + (crit / 100) * (bonus / 100)) * used, byType }
}

export function exileGame(o: { slug: string; version: string; repo: string; second?: boolean }) {
  const URL = `https://github.com/${o.repo}`, second = !!o.second, worn: [string, string][] = [['weapon', 'Weapon'], ['offhand', 'Off hand'], ['helmet', 'Helmet'], ['body', 'Body armour'], ['gloves', 'Gloves'], ['boots', 'Boots'], ['belt', 'Belt'], ['amulet', 'Amulet']]
  const metric = (id: string, label: string, digits: number, formula: string, format: 'number' | 'percent' = 'number') => ({ id, label, format, group: 'offence' as const, higherIsBetter: true, provenance: 'community' as const, digits, objective: true, formula })
  const stat = (id: string, label: string, group: 'defence' | 'utility' = 'defence') => ({ id, label, group, digits: 0 })
  return statGame({
    slug: o.slug, adapterVersion: o.version, sourceUrl: URL,
    slots: [{ id: 'skill', label: 'Skill gem', kinds: ['skill'], group: 'Skill', required: true }, ...numbered('support', 'Support gem', 5, ['support'], 'Skill'), ...worn.map(([id, label]) => ({ id, label, kinds: [id], group: 'Equipment' })), ...numbered('ring', 'Ring', 2, ['ring'], 'Equipment')],
    kinds: { skill: 'Skill gems', support: 'Support gems', ...Object.fromEntries(worn), weapon: 'Weapons', offhand: 'Shields, quivers and foci', ring: 'Rings' },
    stats: [stat('life', 'Life from items'), stat('life_inc', 'Increased life (%)'), stat('energy_shield', 'Energy shield from items'), stat('energy_shield_inc', 'Increased energy shield (%)'), stat('armour', 'Base armour'), stat('evasion', 'Base evasion'), stat('res_fire', 'Fire resistance from items (%)'), stat('res_cold', 'Cold resistance from items (%)'), stat('res_lightning', 'Lightning resistance from items (%)'), stat('res_chaos', 'Chaos resistance from items (%)'), stat('movement', 'Movement speed (%)', 'utility'), stat('strength', 'Strength from items', 'utility'), stat('dexterity', 'Dexterity from items', 'utility'), stat('intelligence', 'Intelligence from items', 'utility')],
    metrics: [metric('dps', 'Damage per second before resistances', 0, 'dps'), metric('hit', 'Average hit without critical', 1, 'hit'), metric('rate', 'Uses per second', 2, 'rate'), metric('crit_chance', 'Critical chance (%)', 1, 'dps'), ...ORDER.map((t) => metric(`hit_${t}`, `${NAME[t]} part of the hit`, 1, 'hit')), { id: 'res_total', label: 'Fire, cold and lightning resistance from items (%)', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'calculated', digits: 0, objective: true, formula: 'total' }, { id: 'mana_cost', label: 'Mana cost', format: 'number', group: 'utility', higherIsBetter: false, provenance: 'community', digits: 0, objective: false, formula: 'rate' }],
    formulas: [
      { id: 'hit', name: 'Hit', expression: '(Base + added × effectiveness), changed between types, × (1 + Σ increased) × Π (1 + more)', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'Base', meaning: 'Damage of the spell at gem level 20, or of the weapon × the damage multiplier of the attack' }, { symbol: 'changed', meaning: second ? 'Converted damage uses only the bonuses of its last type' : 'Converted damage uses the bonuses of every type it has been' }] },
      { id: 'rate', name: 'Uses per second', expression: 'Attack or cast speed × (1 + Σ increased) × Π (1 + more), limited by the cooldown', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'cooldown', meaning: 'Skills that store several uses are not limited' }] },
      { id: 'dps', name: 'Damage per second', expression: 'Hit × (1 + critical chance × critical bonus) × uses per second', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'critical bonus', meaning: `${second ? 100 : 50}% before items and gems` }] },
    ],
    statLabels: { weapon_dps: 'Weapon damage per second', cost: 'Cost multiplier (%)', mana: 'Mana', mana_inc: 'Increased mana (%)', accuracy: 'Accuracy' },
    categories: [{ id: 'attack', label: 'Attacks' }, { id: 'spell', label: 'Spells' }],
    limitations: ['The passive tree, ascendancies, flasks, auras, runes, jewels and rare items are not included, so real characters do several times this damage. The numbers compare gems and unique items with each other.', 'Each use counts as one hit on one enemy: extra projectiles, repeats, damage over time and ailments are not counted.', 'Gem and item effects that depend on a condition are shown as text but not counted.', 'Minions, totems, traps, mines, brands, triggered skills and auras are not listed, because their damage does not come from your own casts or attacks.', 'Every attack is assumed to hit. Two weapons at once, attribute requirements and mana are not checked.'],
    fits(ctx, slot, item) {
      if (item.kind === 'support') return applies(ctx, slot.id, item)
      const s = skillOf(ctx), held = ctx.equipped.weapon
      if (slot.id === 'weapon') return !s?.attack || !s.weapons || s.weapons.includes(item.type!)
      if (slot.id === 'offhand' && held) return item.type === 'Quiver' ? held.type === 'Bow' : !held.data!.two
      return slot.id !== 'offhand' || item.type !== 'Quiver'
    },
    refusal: (ctx, slot, item) => (item.kind === 'support' ? `${item.name} does not support ${ctx.equipped.skill!.name}.` : slot.id === 'weapon' ? `${ctx.equipped.skill!.name} cannot be used with this type of weapon.` : `${item.name} cannot be held with this weapon.`),
    read(item, _ctx, slot) { const { weapon_dps: _w, cost: _c, mana: _m, ...rest } = item.stats; return slot.startsWith('support') || slot === 'skill' ? {} : rest },
    derive(t, ctx) {
      const d = damage(ctx, second), cost = ctx.equipped.skill?.stats.mana
      return { dps: d?.dps ?? null, hit: d?.hit ?? null, rate: d?.rate ?? null, crit_chance: d?.crit ?? null, ...Object.fromEntries(ORDER.map((x) => [`hit_${x}`, d ? (d.byType[x] ?? 0) : null])), res_total: t.res_fire! + t.res_cold! + t.res_lightning!, mana_cost: cost ? SUPPORTS.reduce((n, s) => n * (ctx.equipped[s] ? (second ? 1 : 0) + (ctx.equipped[s]!.stats.cost ?? (second ? 0 : 100)) / 100 : 1), cost) : null }
    },
    rules: (ctx): Issue[] => (skillOf(ctx)?.attack && !ctx.equipped.weapon ? [{ level: 'warning', slot: 'weapon', message: `${ctx.equipped.skill!.name} is an attack, so its damage needs a weapon.` }] : []),
  })
}
