import type { CalcContext } from '@/core/types'
import { attributes } from './shared/attributes'
import { numbered, statGame } from './shared/stat-game'

const URL = 'https://github.com/Slushie7/LOTFCalc', TYPES = ['physical', 'holy', 'fire', 'wither'] as const, STATS = ['Strength', 'Agility', 'Radiance', 'Inferno']
const RUNES = ['weapon-rune-1', 'weapon-rune-2', 'weapon-rune-3'], SHIELD_RUNES = ['shield-rune-1', 'shield-rune-2', 'shield-rune-3']
const LETTER: Record<string, string> = { S: 'Strength', A: 'Agility', R: 'Radiance', I: 'Inferno', '*': 'any' }
const effects = (ctx: CalcContext, slots: string[]) => slots.flatMap((s) => (ctx.equipped[s]?.data?.effects as [string, 'add' | 'mul', number][] | undefined) ?? [])
/** Additions first, then multiplications. */
const change = (list: [string, string, number][], name: string, v: number) => list.filter((e) => e[0] === name && e[1] === 'mul').reduce((n, e) => n * e[2], v + list.filter((e) => e[0] === name && e[1] === 'add').reduce((n, e) => n + e[2], 0))
const points = attributes([
  { id: 'strength', label: 'Strength' }, { id: 'agility', label: 'Agility' }, { id: 'endurance', label: 'Endurance' }, { id: 'vitality', label: 'Vitality' }, { id: 'radiance', label: 'Radiance' }, { id: 'inferno', label: 'Inferno' },
], { classSlot: 'class', weaponSlot: 'weapon', requirement(ctx) {
  const req = (ctx.equipped.weapon?.data?.req ?? {}) as Record<string, number>, scale = change(effects(ctx, RUNES), 'WieldRequirements', 1)
  return Object.fromEntries(Object.entries(req).map(([k, v]) => [k, v * scale]))
} })
const metric = (id: string, label: string, group: 'offence' | 'defence' | 'utility', formula: string, digits = 0) => ({ id, label, format: 'number' as const, group, higherIsBetter: true, provenance: 'calculated' as const, digits, objective: true, formula })
const at = (table: number[] | undefined, x: number) => table?.[Math.max(0, Math.min(table.length - 1, Math.floor(x)))] ?? 0

export const lordsOfTheFallen = statGame({
  slug: 'lords-of-the-fallen-2023', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [
    { id: 'class', label: 'Starting class', kinds: ['class'], group: 'Character', required: true }, { id: 'weapon', label: 'Weapon or catalyst', kinds: ['weapon', 'catalyst'], group: 'Weapon', required: true }, ...numbered('weapon-rune', 'Weapon rune', 3, ['weapon-rune'], 'Weapon'),
    { id: 'shield', label: 'Shield', kinds: ['shield'], group: 'Shield' }, ...numbered('shield-rune', 'Shield rune', 3, ['shield-rune'], 'Shield'),
    { id: 'head', label: 'Head', kinds: ['head'], group: 'Armour' }, { id: 'torso', label: 'Torso', kinds: ['torso'], group: 'Armour' }, { id: 'arms', label: 'Arms', kinds: ['arms'], group: 'Armour' }, { id: 'legs', label: 'Legs', kinds: ['legs'], group: 'Armour' },
  ],
  kinds: { class: 'Starting classes', weapon: 'Weapons', catalyst: 'Catalysts', shield: 'Shields', 'weapon-rune': 'Runes in a weapon', 'shield-rune': 'Runes in a shield', head: 'Head armour', torso: 'Torso armour', arms: 'Arm armour', legs: 'Leg armour' },
  inputs: [{ id: 'two_handed', label: 'Two-handed', group: 'conditions', type: 'boolean', default: false, help: 'Attack rating counts 1.17 times.' }, ...points.inputs],
  stats: [
    ...TYPES.map((t) => ({ id: `ar_${t}`, label: `Attack rating: ${t}`, group: 'offence' as const, digits: 0 })),
    ...TYPES.map((t) => ({ id: `def_${t}`, label: `${t[0]!.toUpperCase()}${t.slice(1)} defence`, group: 'defence' as const })), ...['bleed', 'burn', 'frost', 'ignite', 'poison', 'smite'].map((r) => ({ id: `res_${r}`, label: `${r[0]!.toUpperCase()}${r.slice(1)} resistance`, group: 'defence' as const })),
    { id: 'poise', label: 'Poise', group: 'defence' }, { id: 'block_physical', label: 'Shield: physical damage blocked (%)', group: 'defence' }, { id: 'block_stability', label: 'Shield: stability (%)', group: 'defence' }, { id: 'weight', label: 'Weight', group: 'utility', lowerIsBetter: true },
  ],
  metrics: [
    metric('ar_total', 'Attack rating', 'offence', 'ar'), metric('spell_power', 'Spell power', 'offence', 'ar'), metric('hp', 'Health', 'defence', 'character'), metric('ehp', 'Effective health against physical damage', 'defence', 'ehp'), metric('def_total', 'Defence against all four damage types', 'defence', 'ehp'),
    metric('mana', 'Mana', 'utility', 'character'), metric('stamina', 'Stamina', 'utility', 'character'), metric('max_load', 'Maximum weight', 'utility', 'character', 1),
    { id: 'load', label: 'Weight load', format: 'percent', group: 'utility', higherIsBetter: false, provenance: 'calculated', digits: 1, formula: 'character' }, metric('level', 'Level', 'utility', 'character'),
  ],
  formulas: [
    { id: 'ar', name: 'Attack rating', expression: 'AR = Σ base × (1 + Σ scaling ÷ 100 × curve(attribute) ÷ 100) × two-handed bonus', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'base', meaning: 'Damage of one type at the highest upgrade' }, { symbol: 'scaling', meaning: 'Strength and Agility raise physical, Radiance raises holy and wither, Inferno raises fire and wither. Both raise spell power' }, { symbol: 'runes', meaning: 'Added values count before multiplied ones. This order was not confirmed in the game' }] },
    { id: 'ehp', name: 'Effective health', expression: 'Effective health = Health × (600 + defence) ÷ 600', provenance: 'calculated', sourceUrl: URL, variables: [] },
    { id: 'character', name: 'Character values', expression: 'Read from the game curves for each attribute. Level = Σ attributes − 53', provenance: 'calculated', sourceUrl: URL, variables: [] },
  ],
  statLabels: { ...Object.fromEntries(['holy', 'fire', 'wither'].map((k) => [`block_${k}`, `Shield: ${k} damage blocked (%)`])) },
  categories: [{ id: 'one-handed', label: 'One-handed' }, { id: 'two-handed', label: 'Two-handed' }, { id: 'ranged', label: 'Ranged' }, { id: 'magic', label: 'Magic' }],
  limitations: ['Attack rating is not damage: enemy defence and the motion of each attack are left out.', 'Status build-up, throwables and spells are not calculated.', 'Runes that work only on a hit or a kill show their text but are not counted.', 'One copy of each rune is used, because the source does not say how many a player can own.', 'Weapons and shields are always at their highest upgrade.'],
  fits(ctx, slot, item) {
    if (slot.id === 'shield') return !ctx.config.inputs.two_handed
    const owner = slot.id.startsWith('weapon-rune') ? ctx.equipped.weapon : slot.id.startsWith('shield-rune') ? ctx.equipped.shield : undefined
    if (!item.kind.endsWith('-rune')) return true
    const socket = (owner?.data?.sockets as string[] | undefined)?.[Number(slot.id.at(-1)) - 1]
    return socket === '*' || socket === item.data!.socket
  },
  refusal(ctx, slot, item) {
    if (slot.id === 'shield') return 'A two-handed weapon leaves no hand for a shield.'
    const owner = slot.id.startsWith('weapon') ? ctx.equipped.weapon : ctx.equipped.shield, socket = (owner?.data?.sockets as string[] | undefined)?.[Number(slot.id.at(-1)) - 1]
    return socket ? `${item.name} does not fit a ${LETTER[socket] ?? socket} socket.` : `${owner?.name ?? 'Nothing'} has no socket here.`
  },
  derive(t, ctx) {
    const own = effects(ctx, RUNES), worn = effects(ctx, SHIELD_RUNES), n = (k: string) => t[k] ?? 0, attr = (name: string) => change(worn, name, Number(ctx.config.inputs[name.toLowerCase()]))
    const character = ctx.aux.character as Record<string, number[]>, scaling = ctx.aux.scaling as Record<string, number[]>, d = ctx.equipped.weapon?.data
    const all = ['Strength', 'Agility', 'Endurance', 'Vitality', 'Radiance', 'Inferno'].reduce((a, k) => a + attr(k), 0), hp = change(worn, 'MaxHealth', at(character.hp, attr('Vitality')))
    const max_load = change(worn, 'MaxEquipLoad', at(character.load, attr('Vitality') + attr('Endurance')) + 10)
    const weightOf = (slot: string, list: typeof own) => (ctx.equipped[slot]?.stats.weight ?? 0) * (change(list, 'Weight', 1) - 1)
    const weight = n('weight') + weightOf('weapon', own) + weightOf('shield', worn)
    const defence = Object.fromEntries(TYPES.map((k) => [`def_${k}`, change(worn, `Defense${k[0]!.toUpperCase()}${k.slice(1)}`, n(`def_${k}`) + all + 2 * (k === 'physical' ? attr('Strength') : k === 'fire' ? attr('Inferno') : attr('Radiance')))]))
    const out: Record<string, number | null> = { ...Object.fromEntries(TYPES.map((k) => [`ar_${k}`, 0])), ...defence }
    let ar_total: number | null = null, spell_power: number | null = null
    if (d?.damage) {
      const damage = (d.damage as number[]).map((b, i) => (b ? change(own, ['DamagePhysical', 'DamageHoly', 'DamageFire', 'DamageWither', 'SpellPower'][i]!, b) : 0)), curves = d.curves as (string | null)[]
      // A weapon that does not scale with an attribute gains nothing from its rune.
      const [s, a, r, i] = (d.scaling as number[]).map((v, k) => (v ? (Math.max(0, change(own, `Scaling${STATS[k]}`, v)) / 100) * (curves[k] ? at(scaling[curves[k]!], attr(STATS[k]!)) / 100 : 0) : 0)) as [number, number, number, number]
      const two = ctx.config.inputs.two_handed ? 1.17 * Number(d.two) * change(own, 'TwoHandingDamageMultiplier', 1) : 1
      out.ar_physical = damage[0]! * (1 + s + a) * two; out.ar_holy = damage[1]! * (1 + r) * two; out.ar_fire = damage[2]! * (1 + i) * two; out.ar_wither = damage[3]! * (1 + r + i) * two
      if (ctx.equipped.weapon!.kind === 'catalyst') spell_power = damage[4]! * (1 + r + i)
      else ar_total = TYPES.reduce((x, k) => x + out[`ar_${k}`]!, 0)
    }
    return { ...out, ar_total, spell_power, hp, ehp: (hp * (600 + defence.def_physical!)) / 600, def_total: TYPES.reduce((x, k) => x + defence[`def_${k}`]!, 0), poise: change(worn, 'MaxPoise', n('poise')), mana: at(character.mana, attr('Radiance') + attr('Inferno')),
      stamina: at(character.stamina, attr('Endurance')), weight, max_load, load: weight / max_load, level: points.sum(ctx) - 53 }
  },
  rules: points.rules, allocation: points.allocation,
})
