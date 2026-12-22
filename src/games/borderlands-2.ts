import type { CalcContext, GameItem, MetricDef } from '@/core/types'
import { numbered, statGame } from './shared/stat-game'

const URL = 'https://github.com/seigler/bl2skills.com', SLOTS = 30
interface Part { stat: string; value: number; when?: string; weapon?: string; per?: string }
interface Skill { classes: string[]; tree: number; tier: number; cost: number; parts: Part[] }
const metric = (id: string, label: string, group: MetricDef['group'], formula: string, digits = 0): MetricDef => ({ id, label, format: 'number', group, higherIsBetter: true, provenance: 'estimated', digits, objective: true, formula })
const taken = (ctx: CalcContext) => Object.values(ctx.equipped).filter((i): i is GameItem => i?.kind === 'skill').map((i) => i.data as unknown as Skill)
const budget = (ctx: CalcContext) => Math.max(0, Number(ctx.config.inputs.level) - 4)
/** Every tier needs five points in the tiers above it in the same tree. */
const open = (list: Skill[], s: Skill) => list.reduce((n, x) => n + (x !== s && x.tree === s.tree && x.tier < s.tier ? x.cost : 0), 0) >= 5 * s.tier
const CONDITIONS: [input: string, when: string, label: string, on: boolean, help: string][] = [['kill', 'kill', 'Short bonuses are active', true, 'Kill skills, and bonuses for a few seconds after a reload or hit.'], ['action', 'action', 'Action skill is active', true, 'Decepti0n, the turret, Gunzerking, Phaselock or Buzz Axe Rampage.'], ['shield_down', 'shield-down', 'Shield is empty', false, ''], ['low_health', 'low-health', 'Health is very low', false, 'Counts the highest value.'], ['on_fire', 'fire', 'You are on fire', false, 'For Krieg.'], ['other', 'other', 'Special situations', false, 'First or last bullet, attacks from behind, marked targets and similar.']]

export const borderlands2 = statGame({
  slug: 'borderlands-2', adapterVersion: '1.0.0', sourceUrl: URL, classSlot: 'character',
  slots: [{ id: 'character', label: 'Vault Hunter', kinds: ['character'], group: 'Character', required: true }, ...numbered('skill', 'Skill', SLOTS, ['skill'], 'Skills')], kinds: { character: 'Vault Hunters', skill: 'Skills' },
  categories: [{ id: 'guns', label: 'Guns' }, { id: 'melee', label: 'Melee' }, { id: 'survival', label: 'Survival' }, { id: 'action-skill', label: 'Action skill' }],
  limitations: ['Weapons, shields, relics and class mods are not in the source. Only skills are compared.', 'Every listed skill has all its points. Partly filled skills are left out.', 'Bonuses of one kind add together and different kinds multiply. This is an estimate: the source does not state the game formula.', 'Effects without a plain percentage, such as novas, extra shots, healing and Deathtrap, are shown but not counted.', 'Bonuses that work only in Fight for Your Life are not counted.', 'The texts are for the game without the Unofficial Community Patch.'],
  inputs: [{ id: 'level', label: 'Level', group: 'attributes', type: 'number', min: 5, max: 80, step: 1, default: 72, help: 'One skill point for each level from 5.' }, { id: 'weapon', label: 'Weapon type', group: 'attributes', type: 'select', default: 'any', options: [['any', 'Any'], ['pistol', 'Pistol'], ['sniper-rifle', 'Sniper rifle'], ['assault-rifle', 'Assault rifle'], ['shotgun', 'Shotgun']].map(([value, label]) => ({ value: value!, label: label! })) },
    ...CONDITIONS.map(([id, , label, on, help]) => ({ id, label, group: 'conditions' as const, type: 'boolean' as const, default: on, ...(help && { help }) })), { id: 'bloodlust', label: 'Bloodlust stacks', group: 'conditions', type: 'number', min: 0, max: 100, step: 1, default: 50 }, { id: 'anarchy', label: 'Anarchy stacks', group: 'conditions', type: 'number', min: 0, max: 400, step: 1, default: 100 }],
  statLabels: { points: 'Points', gun: 'Gun damage (%)', critical: 'Critical hit damage (%)', fire_rate: 'Fire rate (%)', reload: 'Reload speed (%)', magazine: 'Magazine size (%)', accuracy: 'Accuracy (%)', melee: 'Melee damage (%)', grenade: 'Grenade damage (%)', explosive: 'Explosive damage (%)', burn: 'Burn damage (%)', health: 'Maximum health (%)', movement: 'Movement speed (%)', shield: 'Shield capacity (%)', shield_rate: 'Shield recharge rate (%)', shield_delay: 'Shield recharge delay (%)', reduction: 'Damage reduction (%)', effect_chance: 'Elemental effect chance (%)', cooldown: 'Action skill cooldown rate (%)' },
  stats: [],
  metrics: [metric('gun_output', 'Gun damage over time, 100 without skills', 'offence', 'gun'), metric('critical_output', 'Critical hits over time, 100 without skills', 'offence', 'critical'), metric('melee_output', 'Melee damage, 100 without skills', 'offence', 'melee'), metric('toughness', 'Health and shield, 100 without skills', 'defence', 'tough'), metric('cooldown', 'Action skill cooldown rate (%)', 'utility', 'sum'), metric('reload', 'Reload speed (%)', 'offence', 'sum'), metric('magazine', 'Magazine size (%)', 'offence', 'sum'), metric('grenade', 'Grenade damage (%)', 'offence', 'sum'), metric('effect_chance', 'Elemental effect chance (%)', 'offence', 'sum'), metric('movement', 'Movement speed (%)', 'utility', 'sum'), metric('shield_rate', 'Shield recharge rate (%)', 'defence', 'sum'), metric('accuracy', 'Accuracy (%)', 'offence', 'sum'), { ...metric('points', 'Skill points spent', 'utility', 'sum'), higherIsBetter: false, objective: false }],
  formulas: [
    { id: 'gun', name: 'Gun damage over time', expression: '100 × (1 + gun damage) × (1 + fire rate)', provenance: 'estimated', sourceUrl: URL, variables: [] }, { id: 'critical', name: 'Critical hits over time', expression: 'Gun damage over time × (1 + critical hit damage)', provenance: 'estimated', sourceUrl: URL, variables: [] }, { id: 'melee', name: 'Melee damage', expression: '100 × (1 + melee damage)', provenance: 'estimated', sourceUrl: URL, variables: [] },
    { id: 'tough', name: 'Health and shield', expression: '100 × (1 + (health + shield capacity) ÷ 2) ÷ (1 − damage reduction)', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'health, shield capacity', meaning: 'Percentages, for a character with as much shield as health' }] }, { id: 'sum', name: 'Sum', expression: 'Σ skills whose condition is met', provenance: 'estimated', sourceUrl: URL, variables: [] },
  ],
  fits(ctx, slot, item) {
    if (item.kind !== 'skill') return true
    const now = ctx.equipped[slot.id], list = Object.values(ctx.equipped).filter((i): i is GameItem => i?.kind === 'skill' && i !== now).map((i) => i.data as unknown as Skill), s = item.data as unknown as Skill
    return open(list, s) && list.reduce((n, x) => n + x.cost, 0) + s.cost <= budget(ctx)
  },
  refusal: (ctx, _slot, item) => (open(taken(ctx), item.data as unknown as Skill) ? 'There are not enough skill points.' : `${item.name} needs five points in every tier above it.`),
  read: () => ({}),
  derive(_t, ctx, steps): Record<string, number | null> {
    const on = new Set(CONDITIONS.filter(([id]) => ctx.config.inputs[id] === true).map(([, w]) => w)), sum: Record<string, number> = {}, list = taken(ctx)
    const most = 150 + (Object.values(ctx.equipped).some((i) => i?.id === 'mechromancer-preshrunk-cyberpunk') ? 250 : 0)
    for (const s of list) for (const p of s.parts) if ((!p.when || on.has(p.when)) && (!p.weapon || p.weapon === ctx.config.inputs.weapon)) sum[p.stat] = (sum[p.stat] ?? 0) + p.value * (p.per === 'bloodlust' ? Number(ctx.config.inputs.bloodlust) : p.per === 'anarchy' ? Math.min(most, Number(ctx.config.inputs.anarchy)) : 1)
    const v = (k: string) => sum[k] ?? 0, gun = 100 * (1 + v('gun') / 100) * (1 + v('fire_rate') / 100), points = list.reduce((n, s) => n + s.cost, 0)
    steps.push({ label: 'Skill points', value: points })
    return { gun_output: gun, critical_output: gun * (1 + v('critical') / 100), melee_output: 100 + v('melee'), toughness: (100 * (1 + (v('health') + v('shield')) / 200)) / (1 - Math.min(80, v('reduction')) / 100), points, ...Object.fromEntries(['cooldown', 'reload', 'magazine', 'grenade', 'effect_chance', 'movement', 'shield_rate', 'accuracy'].map((k) => [k, v(k)])) }
  },
})
