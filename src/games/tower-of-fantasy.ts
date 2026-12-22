import type { CalcContext, GameItem, MetricDef } from '@/core/types'
import { statGame } from './shared/stat-game'

const URL = 'https://github.com/apache1123/tof-tools', WEAPONS = ['weapon-1', 'weapon-2', 'weapon-3']
interface Buff { id: string; pieces?: number; stars: [number, number]; parts: { kind: string; value: number; elements?: string[]; main?: string }[]; main?: string; notMain?: string; any?: string[]; resonance?: string; notResonance?: string; count?: [string, number][]; others?: [string, number]; different?: number }
const RESONANCE: [string, string][] = [['DPS', 'Attack'], ['Defense', 'Fortitude'], ['Support', 'Benediction']]
const metric = (id: string, label: string, formula: string, format: MetricDef['format'] = 'percent', digits = 1): MetricDef => ({ id, label, format, group: 'offence', higherIsBetter: true, provenance: 'estimated', digits, objective: true, formula })

/** The buffs that are active, each counted once. Damage buffs add up inside one source and multiply between sources. */
function active(ctx: CalcContext) {
  const team = WEAPONS.map((s) => ctx.equipped[s]).filter((x): x is GameItem => !!x), main = ctx.equipped['weapon-1'], ids = team.map((w) => w.id), elements = team.flatMap((w) => w.data!.elements as string[]), types = team.map((w) => w.type)
  const resonance = RESONANCE.find(([t]) => types.filter((x) => x === t).length > 1)?.[1] ?? (RESONANCE.every(([t]) => types.includes(t)) ? 'Balance' : 'None')
  const met = (b: Buff, stars: number) => stars >= b.stars[0] && stars <= b.stars[1] && (!b.main || b.main === main?.id) && (!b.notMain || b.notMain !== main?.id) && (!b.any || b.any.some((x) => ids.includes(x))) && (!b.resonance || b.resonance === resonance) && (!b.notResonance || b.notResonance !== resonance)
    && (!b.count || b.count.some(([e, n]) => elements.filter((x) => x === e).length === n)) && (!b.others || team.filter((w) => !(w.data!.elements as string[]).includes(b.others![0])).length === b.others[1]) && (!b.different || new Set(elements).size === b.different)
  const found = new Map<string, { source: string; buff: Buff }>(), take = (source: string, list: unknown, stars: number, pieces = 0) => { for (const b of (list as Buff[] | undefined) ?? []) if (pieces >= (b.pieces ?? 0) && met(b, stars)) found.set(`${source}:${b.id}`, { source, buff: b }) }
  take('team', ctx.aux.team, 0)
  take('trait', ctx.equipped.trait?.data?.buffs, 0)
  for (const [n, w] of WEAPONS.entries()) {
    const a = ctx.equipped[`matrix-${n + 1}-1`], b = ctx.equipped[`matrix-${n + 1}-2`]
    take('weapon', ctx.equipped[w]?.data?.buffs, Number(ctx.config.inputs.weapon_stars))
    if (!ctx.equipped[w]) continue
    for (const m of [a, b]) take('matrix', m?.data?.buffs, Number(ctx.config.inputs.matrix_stars), a && b && a.id === b.id ? 4 : 2)
  }
  return { found: [...found.values()], main, resonance }
}

export const towerOfFantasy = statGame({
  slug: 'tower-of-fantasy', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [{ id: 'weapon-1', label: 'Main weapon', kinds: ['weapon'], group: 'Weapons', required: true }, { id: 'weapon-2', label: 'Second weapon', kinds: ['weapon'], group: 'Weapons' }, { id: 'weapon-3', label: 'Third weapon', kinds: ['weapon'], group: 'Weapons' }, { id: 'trait', label: 'Simulacrum trait', kinds: ['trait'], group: 'Simulacrum' },
    ...['Main', 'Second', 'Third'].flatMap((w, n) => [1, 2].map((p) => ({ id: `matrix-${n + 1}-${p}`, label: `${w} weapon matrices ${p}`, kinds: ['matrix'], group: 'Matrices' })))],
  kinds: { weapon: 'Weapons', trait: 'Simulacrum traits', matrix: 'Matrices' },
  categories: ['Flame', 'Frost', 'Physical', 'Volt', 'Altered'].map((e) => ({ id: e.toLowerCase(), label: e })),
  limitations: ['Every buff counts as always active and at full stacks. Many last only a few seconds in the game.', 'It compares how much each choice multiplies damage. The skill damage of the weapons is not in the source, so two main weapons cannot be compared with each other.', 'Some matrices work only on the weapon that is in use. The source does not mark which, so check the text in the game before you put them on an off-hand weapon.', 'Healing, shatter, charge and survival are not in the source.', 'Armor, relics, Smart Servants and the target are left out.', 'Buffs that apply to only one type of attack are left out.'],
  inputs: [
    { id: 'weapon_stars', label: 'Weapon stars', group: 'attributes', type: 'number', min: 0, max: 6, step: 1, default: 0, help: 'Applies to all three weapons.' }, { id: 'matrix_stars', label: 'Matrix stars', group: 'attributes', type: 'number', min: 0, max: 3, step: 1, default: 0, help: 'Applies to all matrices.' },
    { id: 'attack', label: 'Base attack', group: 'attributes', type: 'number', min: 1, max: 1_000_000, step: 100, default: 33_000, help: 'Attack for the element of the main weapon. The default is the one the source uses.' }, { id: 'crit', label: 'Critical rate from your gear (%)', group: 'attributes', type: 'number', min: 0, max: 100, step: 1, default: 60 },
  ],
  stats: [],
  metrics: [metric('damage', 'Damage multiplier for the main weapon', 'damage', 'number', 3), metric('attack', 'Attack bonus', 'sum'), metric('elemental', 'Elemental damage bonus', 'product'), metric('final', 'Final damage bonus', 'product'), metric('crit_rate', 'Critical rate', 'sum'), metric('crit_damage', 'Critical damage', 'sum'), metric('buffs', 'Active buffs', 'sum', 'number', 0)],
  formulas: [
    { id: 'damage', name: 'Damage multiplier', expression: '(1 + flat ÷ base attack) × (1 + attack) × (1 + critical rate × critical damage) × (1 + elemental) × (1 + final)', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'flat', meaning: 'Attack that buffs add as a plain number' }] },
    { id: 'product', name: 'Elemental and final damage', expression: 'Π sources (1 + Σ buffs of that source) − 1', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'source', meaning: 'Weapon, matrix, trait or team' }] },
    { id: 'sum', name: 'Sum of buffs', expression: 'Σ active buffs for the element of the main weapon', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'critical damage', meaning: 'Starts at 50%' }] },
  ],
  read: () => ({}),
  derive(_t, ctx, steps): Record<string, number | null> {
    const { found, main, resonance } = active(ctx)
    if (!main) return {}
    const element = main.data!.element as string, sum: Record<string, number> = {}, by: Record<string, Record<string, number>> = { element: {}, final: {} }
    for (const { source, buff } of found) for (const p of buff.parts) {
      if ((p.elements && !p.elements.includes(element)) || (p.main && p.main !== main.id)) continue
      if (by[p.kind]) by[p.kind]![source] = (by[p.kind]![source] ?? 0) + p.value; else sum[p.kind] = (sum[p.kind] ?? 0) + p.value
    }
    const product = (kind: string) => Object.values(by[kind]!).reduce((n, v) => n * (1 + v), 1), rate = Math.min(1, Number(ctx.config.inputs.crit) / 100 + (sum.rate ?? 0)), critical = 0.5 + (sum.critical ?? 0), attack = sum.attack ?? 0
    steps.push({ label: `Weapon resonance: ${resonance}`, value: found.length })
    return { damage: (1 + (sum.flat ?? 0) / Number(ctx.config.inputs.attack)) * (1 + attack) * (1 + rate * critical) * product('element') * product('final'), attack, elemental: product('element') - 1, final: product('final') - 1, crit_rate: rate, crit_damage: critical, buffs: found.length }
  },
})
