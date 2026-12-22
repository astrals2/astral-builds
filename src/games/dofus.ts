import type { CalcContext, Issue } from '@/core/types'
import { numbered, statGame, type SetDef } from './shared/stat-game'

const URL = 'https://github.com/Wembie/dofus-forge', ELEMENTS = { earth: 'strength', fire: 'intelligence', water: 'chance', air: 'agility', neutral: 'strength' } as const, NAMES: Record<string, string> = { strength: 'Strength', intelligence: 'Intelligence', chance: 'Chance', agility: 'Agility', vitality: 'Vitality', wisdom: 'Wisdom' }
const DOFUS = [1, 2, 3, 4, 5, 6].map((n) => `dofus-${n}`), GEAR = ['hat', 'cape', 'amulet', 'ring-1', 'ring-2', 'belt', 'boots', 'weapon', 'shield', 'pet', ...DOFUS]
type Spell = [name: string, ap: number, perTurn: number, hit: number, crit: number, critHit: number]
/** The first 100 points in an element cost 1 each, the next 100 cost 2, then 3, then 4. */
export const cost = (stat: string, n: number) => (stat === 'vitality' ? n : stat === 'wisdom' ? 3 * n : Math.min(n, 100) + 2 * Math.max(0, Math.min(n, 200) - 100) + 3 * Math.max(0, Math.min(n, 300) - 200) + 4 * Math.max(0, n - 300))
const level = (ctx: CalcContext) => Number(ctx.config.inputs.level), one = (id: string, label: string) => ({ id, label, kinds: [id], group: 'Equipment' })
function setBonuses(ctx: CalcContext) {
  const pieces = new Map<unknown, number>(), sets = ctx.aux.sets as Record<string, SetDef>
  for (const s of GEAR) { const id = ctx.equipped[s]?.data?.set; if (id && sets[String(id)]) pieces.set(id, (pieces.get(id) ?? 0) + 1) }
  return [...pieces.values()].reduce((n, p) => n + p - 1, 0)
}
const metric = (id: string, label: string, group: 'offence' | 'defence' | 'utility', formula: string, digits = 0) => ({ id, label, format: 'number' as const, group, higherIsBetter: true, provenance: 'calculated' as const, digits, objective: true, formula })

export const dofus = statGame({
  slug: 'dofus', adapterVersion: '1.0.0', sourceUrl: URL, sets: 'highest',
  slots: [{ id: 'class', label: 'Class', kinds: ['class'], group: 'Character', required: true }, one('hat', 'Hat'), one('cape', 'Cloak'), one('amulet', 'Amulet'), ...numbered('ring', 'Ring', 2, ['ring'], 'Equipment'), one('belt', 'Belt'), one('boots', 'Boots'), one('weapon', 'Weapon'), one('shield', 'Shield'), { id: 'pet', label: 'Pet or mount', kinds: ['pet', 'mount'], group: 'Equipment' }, ...numbered('dofus', 'Dofus or trophy', 6, ['dofus'], 'Dofus and trophies')],
  kinds: { class: 'Classes', hat: 'Hats', cape: 'Cloaks', amulet: 'Amulets', ring: 'Rings', belt: 'Belts', boots: 'Boots', weapon: 'Weapons', shield: 'Shields', pet: 'Pets', mount: 'Mounts', dofus: 'Dofus and trophies' },
  inputs: [
    { id: 'level', label: 'Level', group: 'attributes', type: 'number', default: 200, min: 1, max: 200 }, { id: 'element', label: 'Element', group: 'conditions', type: 'select', default: 'earth', options: Object.keys(ELEMENTS).map((e) => ({ value: e, label: e[0]!.toUpperCase() + e.slice(1) })) },
    { id: 'scrolls', label: 'Scrolls: +100 in every characteristic', group: 'attributes', type: 'boolean', default: false }, ...Object.entries(NAMES).map(([k, label]) => ({ id: `points_${k}`, label: `Points in ${label}`, group: 'attributes' as const, type: 'number' as const, default: 0, min: 0, max: k === 'vitality' ? 995 : 398 })),
  ],
  stats: [
    ...['strength', 'intelligence', 'chance', 'agility'].map((s) => ({ id: s, label: NAMES[s]!, group: 'offence' as const, digits: 0 })), { id: 'power', label: 'Power', group: 'offence', digits: 0 }, { id: 'crit', label: 'Critical (%)', group: 'offence', digits: 0 }, { id: 'crit_damage', label: 'Critical damage', group: 'offence', digits: 0 }, { id: 'spell_pct', label: 'Spell damage (%)', group: 'offence', digits: 0 }, { id: 'heals', label: 'Heals', group: 'offence', digits: 0 },
    ...['earth', 'fire', 'water', 'air', 'neutral'].map((e) => ({ id: `res_${e}`, label: `${e[0]!.toUpperCase()}${e.slice(1)} resistance (%)`, group: 'defence' as const, digits: 0 })), { id: 'lock', label: 'Lock', group: 'defence', digits: 0 }, { id: 'dodge', label: 'Dodge', group: 'defence', digits: 0 },
    { id: 'ap', label: 'AP', group: 'utility', digits: 0 }, { id: 'mp', label: 'MP', group: 'utility', digits: 0 }, { id: 'range', label: 'Range', group: 'utility', digits: 0 }, { id: 'wisdom', label: 'Wisdom', group: 'utility', digits: 0 }, { id: 'initiative', label: 'Initiative', group: 'utility', digits: 0 }, { id: 'summons', label: 'Summons', group: 'utility', digits: 0 }, { id: 'prospecting', label: 'Prospecting', group: 'utility', digits: 0 },
  ],
  metrics: [metric('turn', 'Damage of the best turn with this element', 'offence', 'turn'), metric('hp', 'Health', 'defence', 'hp'), metric('ehp', 'Effective health', 'defence', 'ehp')],
  formulas: [
    { id: 'turn', name: 'Best turn', expression: 'Damage = base × (100 + characteristic + Power) ÷ 100 + elemental damage + Damage', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'base', meaning: 'Middle of the spell’s damage at its highest grade; critical hits use their own value plus Critical Damage' }, { symbol: 'best turn', meaning: 'The class’s spells of this element that give the most damage for the AP, within casts per turn. A spell and its variant are never mixed' }] },
    { id: 'hp', name: 'Health', expression: 'Health = 55 + 5 × (level − 1) + Vitality', provenance: 'calculated', sourceUrl: URL, variables: [] },
    { id: 'ehp', name: 'Effective health', expression: 'Effective health = Health ÷ (1 − average resistance)', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'average resistance', meaning: 'Mean of the five elements, each limited to 50%' }] },
  ],
  statLabels: { vitality: 'Vitality', damage: 'Damage', dmg_earth: 'Earth damage', dmg_fire: 'Fire damage', dmg_water: 'Water damage', dmg_air: 'Air damage', dmg_neutral: 'Neutral damage' },
  categories: [{ id: 'earth', label: 'Earth' }, { id: 'fire', label: 'Fire' }, { id: 'water', label: 'Water' }, { id: 'air', label: 'Air' }, { id: 'tank', label: 'Tank' }],
  limitations: ['Only the first damage line of a spell counts. Delayed damage, poison, buffs, states, cooldowns and the turns before are left out.', 'Special effects of Dofus, trophies and weapons are named but not calculated.', 'Smithmagic, such as an extra AP or MP, is not included.', 'Items that roll a range count at its middle.', 'The target has no resistance.'],
  fits: (ctx, _, item) => Number(item.data?.level ?? 0) <= level(ctx), refusal: (_, __, item) => `${item.name} needs level ${item.data!.level}.`,
  base: (ctx) => ({ ap: level(ctx) >= 100 ? 7 : 6, mp: 3, summons: 1, prospecting: 100, ...Object.fromEntries(Object.keys(NAMES).map((k) => [k, Number(ctx.config.inputs[`points_${k}`]) + (ctx.config.inputs.scrolls ? 100 : 0)])) }),
  derive(t, ctx) {
    const n = (k: string) => t[k] ?? 0, element = String(ctx.config.inputs.element) as keyof typeof ELEMENTS, ap = Math.min(12, n('ap')), mult = (100 + Math.max(0, n(ELEMENTS[element]) + n('power'))) / 100, flat = n('damage') + n(`dmg_${element}`), more = 1 + n('spell_pct') / 100
    const groups = (ctx.equipped.class?.data?.spells as Record<string, Spell[][]> | undefined)?.[element]
    // best[a] is the most damage for a AP. Each group is a spell and its variant: casts of one or the other.
    let best: number[] = Array<number>(Math.max(0, ap) + 1).fill(0)
    for (const group of groups ?? []) {
      const next = best.slice()
      for (const [, cast, per, hit, crit, critHit] of group) {
        const p = Math.max(0, Math.min(100, crit ? crit + n('crit') : 0)) / 100, value = ((1 - p) * (hit * mult + flat) + p * (critHit * mult + flat + n('crit_damage'))) * more
        for (let k = 1; k <= per && k * cast <= ap; k++) for (let a = k * cast; a <= ap; a++) next[a] = Math.max(next[a]!, best[a - k * cast]! + k * value)
      }
      best = next
    }
    const hp = 55 + 5 * (level(ctx) - 1) + n('vitality'), res = ['earth', 'fire', 'water', 'air', 'neutral'].reduce((a, e) => a + Math.min(50, n(`res_${e}`)), 0) / 500
    return { ap, mp: Math.min(6, n('mp')), range: Math.min(6, n('range')), turn: ctx.equipped.class ? best.at(-1)! : null, hp, ehp: hp / (1 - res) }
  },
  rules(ctx, t) {
    const issues: Issue[] = [], spent = Object.keys(NAMES).reduce((n, k) => n + cost(k, Number(ctx.config.inputs[`points_${k}`])), 0), have = 5 * (level(ctx) - 1)
    if (spent > have) issues.push({ level: 'error', message: `These points cost ${spent}. A level ${level(ctx)} character has ${have}.` })
    for (const s of GEAR) for (const [stat, op, value] of (ctx.equipped[s]?.data?.conditions as [string, string, number][] | undefined) ?? []) {
      const own = stat === 'set_bonus' ? setBonuses(ctx) : (t[stat] ?? 0)
      if (op === '<' ? own >= value : own <= value) issues.push({ level: 'error', slot: s, message: `${ctx.equipped[s]!.name} needs ${stat === 'set_bonus' ? 'set bonuses' : (NAMES[stat] ?? stat.toUpperCase())} ${op === '<' ? 'below' : 'above'} ${value}. This build has ${own}.` })
    }
    return issues
  },
})
