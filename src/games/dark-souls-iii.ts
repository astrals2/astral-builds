import type { CalcContext } from '@/core/types'
import { attributes } from './shared/attributes'
import { numbered, statGame } from './shared/stat-game'

const URL = 'https://github.com/corvinus2003/AshenBuild', DAMAGE = ['physical', 'magic', 'fire', 'lightning', 'dark'] as const
const ABSORB: [string, string, string][] = [['standard', 'Standard', 'physical'], ['strike', 'Strike', 'physical'], ['slash', 'Slash', 'physical'], ['thrust', 'Thrust', 'physical'], ['magic', 'Magic', 'magic'], ['fire', 'Fire', 'fire'], ['lightning', 'Lightning', 'lightning'], ['dark', 'Dark', 'dark']]
const INFUSIONS = ['Normal', 'Heavy', 'Sharp', 'Refined', 'Simple', 'Crystal', 'Fire', 'Chaos', 'Lightning', 'Deep', 'Dark', 'Poison', 'Blood', 'Raw', 'Blessed', 'Hollow']
interface Variant { req: number[]; curves: number[]; row: number[]; level: number }
const variant = (ctx: CalcContext) => (ctx.equipped.weapon?.data?.variants as Record<string, Variant> | undefined)?.[String(ctx.config.inputs.infusion)]
const twoHanded = (ctx: CalcContext) => !!ctx.config.inputs.two_handed && !ctx.equipped.weapon?.data?.paired && ctx.equipped.weapon?.kind === 'weapon'
const points = attributes([
  { id: 'vigor', label: 'Vigor' }, { id: 'attunement', label: 'Attunement' }, { id: 'endurance', label: 'Endurance' }, { id: 'vitality', label: 'Vitality' }, { id: 'str', label: 'Strength' }, { id: 'dex', label: 'Dexterity' }, { id: 'int', label: 'Intelligence' }, { id: 'fai', label: 'Faith' }, { id: 'luck', label: 'Luck' },
], { classSlot: 'class', weaponSlot: 'weapon', requirement(ctx) {
  const w = ctx.equipped.weapon, r = variant(ctx)?.req ?? (w?.data?.req as number[] | undefined)
  if (!r) return {} as Record<string, number>
  // Bonuses from rings count towards the requirement.
  const plus = (k: string) => ['ring-1', 'ring-2', 'ring-3', 'ring-4'].reduce((n, s) => n + (ctx.equipped[s]?.stats[`plus_${k}`] ?? 0), 0)
  return { str: Math.ceil(twoHanded(ctx) ? r[0]! / 1.5 : r[0]!) - plus('str'), dex: r[1]! - plus('dex'), int: r[2]! - plus('int'), fai: r[3]! - plus('fai') }
} })
const metric = (id: string, label: string, group: 'offence' | 'defence' | 'utility', formula: string, digits = 1) => ({ id, label, format: 'number' as const, group, higherIsBetter: true, provenance: 'calculated' as const, digits, objective: true, formula })

export const darkSouls3 = statGame({
  slug: 'dark-souls-iii', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [
    { id: 'class', label: 'Starting class', kinds: ['class'], group: 'Character', required: true }, { id: 'weapon', label: 'Weapon', kinds: ['weapon', 'catalyst'], group: 'Weapon', required: true },
    { id: 'head', label: 'Head', kinds: ['head'], group: 'Armour' }, { id: 'chest', label: 'Chest', kinds: ['chest'], group: 'Armour' }, { id: 'hands', label: 'Hands', kinds: ['hands'], group: 'Armour' }, { id: 'legs', label: 'Legs', kinds: ['legs'], group: 'Armour' },
    ...numbered('ring', 'Ring', 4, ['ring'], 'Rings'),
  ],
  kinds: { class: 'Starting classes', weapon: 'Weapons', catalyst: 'Catalysts', head: 'Head armour', chest: 'Chest armour', hands: 'Hand armour', legs: 'Leg armour', ring: 'Rings' },
  inputs: [
    { id: 'infusion', label: 'Infusion', group: 'conditions', type: 'select', default: 'Normal', options: (ctx) => Object.keys((ctx.equipped.weapon?.data?.variants as object | undefined) ?? Object.fromEntries(INFUSIONS.map((i) => [i, 1]))).map((value) => ({ value, label: value })) },
    { id: 'two_handed', label: 'Two-handed', group: 'conditions', type: 'boolean', default: false, help: 'Strength counts 1.5 times. Paired weapons do not change.' },
    ...points.inputs,
  ],
  stats: [
    ...DAMAGE.map((d) => ({ id: `ar_${d}`, label: `Attack rating: ${d}`, group: 'offence' as const })),
    ...ABSORB.map(([id, label]) => ({ id, label: `${label} absorption (%)`, group: 'defence' as const })),
    { id: 'poise', label: 'Poise', group: 'defence' },
    { id: 'res_bleed', label: 'Bleed resistance', group: 'defence' }, { id: 'res_poison', label: 'Poison resistance', group: 'defence' }, { id: 'res_frost', label: 'Frost resistance', group: 'defence' }, { id: 'res_curse', label: 'Curse resistance', group: 'defence' },
    { id: 'weight', label: 'Weight', group: 'utility', lowerIsBetter: true },
  ],
  metrics: [
    metric('ar_total', 'Attack rating', 'offence', 'ar', 0), metric('spell_buff', 'Spell buff', 'offence', 'buff', 0), metric('absorption', 'Average absorption (%)', 'defence', 'absorption'),
    metric('max_load', 'Maximum equip load', 'utility', 'load'), { id: 'load', label: 'Equip load', format: 'percent', group: 'utility', higherIsBetter: false, provenance: 'calculated', digits: 1, formula: 'load' }, metric('level', 'Soul level', 'utility', 'level', 0),
  ],
  formulas: [
    { id: 'ar', name: 'Attack rating', expression: 'AR = Σ base × (1 + Σ scaling × curve(attribute))', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'base', meaning: 'Damage of one type at the highest upgrade' }, { symbol: 'scaling', meaning: 'How strongly the weapon scales with an attribute' }, { symbol: 'curve', meaning: 'Share of the scaling reached at that attribute level' }] },
    { id: 'buff', name: 'Spell buff', expression: 'Spell buff = 100 × (1 + Σ scaling × curve(attribute)), rounded down', provenance: 'calculated', sourceUrl: URL, variables: [] },
    { id: 'absorption', name: 'Absorption', expression: 'Absorption = 1 − Π (1 − absorption of each piece)', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'Average', meaning: 'Mean of the four physical and four elemental types' }] },
    { id: 'load', name: 'Equip load', expression: 'Maximum = (40 + Vitality) × ring bonuses', provenance: 'calculated', sourceUrl: URL, variables: [] },
    { id: 'level', name: 'Soul level', expression: 'Soul level = Σ attributes − 89', provenance: 'calculated', sourceUrl: URL, variables: [] },
  ],
  statLabels: { load_pct: 'Equip load (%)', ...Object.fromEntries(['vigor', 'endurance', 'vitality', 'str', 'dex', 'int', 'fai'].map((k) => [`plus_${k}`, points.inputs.find((i) => i.id === k)!.label])), ...Object.fromEntries(DAMAGE.flatMap((d) => [[`abs_${d}`, `${d[0]!.toUpperCase()}${d.slice(1)} absorption (%)`], [`atk_${d}`, `${d[0]!.toUpperCase()}${d.slice(1)} attack (%)`]])) },
  categories: [{ id: 'attack', label: 'Highest attack' }, { id: 'physical', label: 'Physical' }, { id: 'magic', label: 'Spells' }],
  limitations: ['Attack rating is not damage: enemy absorption and the motion of each attack are left out.', 'Bleed, frost and poison build-up are not calculated.', 'HP, FP and stamina are left out, because the source copied their tables from a wiki. Points in Vigor, Attunement and Endurance are a choice, not a result.',
    'Rings that work only at some moment, such as Lloyd’s Sword Ring, show their text but are not counted.', 'Weapons are always at their highest upgrade. Shields and bows are not in the data in enough detail.'],
  read(item) {
    if (item.kind !== 'ring') return Object.fromEntries(Object.entries(item.stats).map(([k, v]) => (ABSORB.some(([id]) => id === k) ? [`left_${k}`, Math.log(1 - v / 100)] : [k, v])))
    return Object.fromEntries(Object.entries(item.stats).flatMap(([k, v]): [string, number][] => {
      if (k.startsWith('abs_')) return ABSORB.filter(([, , t]) => `abs_${t}` === k).map(([id]) => [`left_${id}`, Math.log(1 - v / 100)])
      return k.startsWith('atk_') || k === 'load_pct' ? [[`ln_${k}`, Math.log(1 + v / 100)]] : [[k, v]]
    }))
  },
  derive(t, ctx, steps) {
    const n = (k: string) => t[k] ?? 0, attr = (k: string) => Number(ctx.config.inputs[k]) + n(`plus_${k}`), curves = ctx.aux.curves as Record<string, number[]>
    const curve = (id: number, v: number) => (curves[id]?.[Math.max(0, Math.min(99, Math.floor(v)))] ?? 0) / 100
    const w = ctx.equipped.weapon, v = variant(ctx), out: Record<string, number | null> = Object.fromEntries(DAMAGE.map((d) => [`ar_${d}`, 0]))
    const str = twoHanded(ctx) ? Math.min(99, Math.floor(attr('str') * 1.5)) : attr('str'), max_load = (40 + attr('vitality')) * Math.exp(n('ln_load_pct'))
    let ar_total: number | null = null, spell_buff: number | null = null
    if (v) {
      const r = v.row, g = v.curves, s = (i: number) => r[5 + i]! / 100, blessed = ctx.config.inputs.infusion === 'Blessed'
      const parts = [
        r[0]! * (1 + s(0) * curve(g[0]!, str) + s(1) * curve(g[0]!, attr('dex')) + s(4) * curve(g[0]!, attr('luck')) + (blessed ? s(3) * curve(g[0]!, attr('fai')) : 0)), r[1]! * (1 + s(2) * curve(g[1]!, attr('int'))),
        r[2]! * (1 + s(2) * curve(g[2]!, attr('int')) + s(3) * curve(g[2]!, attr('fai'))), r[3]! * (1 + s(3) * curve(g[3]!, attr('fai'))), r[4]! * (1 + s(2) * curve(g[4]!, attr('int')) + s(3) * curve(g[4]!, attr('fai'))),
      ]
      const light = ['ring-1', 'ring-2', 'ring-3', 'ring-4'].some((x) => ctx.equipped[x]?.data?.special === 'flynn')
      DAMAGE.forEach((d, i) => { out[`ar_${d}`] = parts[i]! * Math.exp(n(`ln_atk_${d}`)) })
      if (light) steps.push({ label: 'Flynn’s Ring is not counted', value: 0 })
      ar_total = DAMAGE.reduce((a, d) => a + out[`ar_${d}`]!, 0)
    }
    if (w?.kind === 'catalyst') {
      const c = w.data!.curves as number[], b = w.data!.buff as number[]
      // Sunless and holy buffs from Archdeacon's Great Staff are fixed at 100 in the game.
      spell_buff = w.id === 'archdeacons-great-staff' ? 100 : Math.floor(100 * (1 + (b[0]! * curve(c[0]!, attr('int')) + b[1]! * curve(c[1]!, attr('fai'))) / 100) + 1e-9)
    }
    for (const [id] of ABSORB) out[id] = (1 - Math.exp(n(`left_${id}`))) * 100
    return { ...out, ar_total, spell_buff, absorption: ABSORB.reduce((a, [id]) => a + out[id]!, 0) / 8, max_load, load: n('weight') / max_load, level: points.sum(ctx) - 89 }
  },
  rules: (ctx, t) => [
    ...points.rules(ctx),
    ...(ctx.equipped.weapon?.kind === 'weapon' && !variant(ctx) ? [{ level: 'error' as const, slot: 'weapon', message: `${ctx.equipped.weapon.name} cannot take the ${String(ctx.config.inputs.infusion)} infusion.` }] : []),
    ...((t.weight ?? 0) > 0.7 * (40 + Number(ctx.config.inputs.vitality) + (t.plus_vitality ?? 0)) * Math.exp(t.ln_load_pct ?? 0) ? [{ level: 'warning' as const, message: 'Equip load is above 70%, so rolls are slow.' }] : []),
  ],
  allocation: points.allocation,
})
