import type { CalcContext, GameItem, Issue } from '@/core/types'
import { statGame } from './shared/stat-game'

const URL = 'https://github.com/gatheringhallstudios/MHGenDatabase', GEAR = ['weapon', 'head', 'chest', 'arms', 'waist', 'legs'], LABEL: Record<string, string> = { weapon: 'Weapon', head: 'Head', chest: 'Chest', arms: 'Arms', waist: 'Waist', legs: 'Legs' }
const ELEMENTS = ['fire', 'water', 'thunder', 'ice', 'dragon'], COLOURS = ['red', 'orange', 'yellow', 'green', 'blue', 'white', 'purple'], SHARP = [0.5, 0.75, 1, 1.05, 1.2, 1.32, 1.39]
/** Points each goal asks for, in the skill trees that help it. Which skills belong to a goal is our choice. */
export const GOALS: Record<string, { label: string; points: Record<string, number> }> = {
  raw: { label: 'Raw damage, blades', points: { Attack: 20, 'Critical Up': 10, Tenderizer: 10, Handicraft: 10 } },
  shot: { label: 'Raw damage, ranged', points: { Attack: 20, 'Critical Up': 10, Tenderizer: 10, Expert: 10 } },
  ...Object.fromEntries(ELEMENTS.flatMap((e) => { const T = e[0]!.toUpperCase() + e.slice(1); return [[e, { label: `${T} element, blades`, points: { [`${T} Atk`]: 15, Elemental: 10, 'Crit Element': 10, Handicraft: 10 } }], [`${e}-shot`, { label: `${T} element, ranged`, points: { [`${T} Atk`]: 15, Elemental: 10, 'Crit Element': 10, Expert: 10 } }]] })),
  guard: { label: 'Blocking', points: { Guard: 15, 'Guard Up': 10, Defense: 20 } }, comfort: { label: 'Staying alive', points: { Evasion: 15, Health: 15, Defense: 20 } },
}
interface Rank { points: number; name: string; text: string }
const owner = (id: string) => id.replace(/-deco-\d$/, ''), points = (i: GameItem) => (i.data?.points ?? {}) as Record<string, number>
const metric = (id: string, label: string, group: 'offence' | 'defence' | 'utility', provenance: 'calculated' | 'unverified', formula: string, digits = 0) => ({ id, label, format: 'number' as const, group, higherIsBetter: true, provenance, digits, objective: true, formula })
const goalOf = (ctx: CalcContext) => GOALS[String(ctx.config.inputs.goal)] ?? GOALS.raw!

export const monsterHunterGenerationsUltimate = statGame({
  slug: 'monster-hunter-generations-ultimate', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [...GEAR.map((id) => ({ id, label: LABEL[id]!, kinds: [id], group: 'Equipment', ...(id === 'weapon' && { required: true }) })), ...GEAR.flatMap((g) => [1, 2, 3].map((n) => ({ id: `${g}-deco-${n}`, label: `${LABEL[g]} decoration ${n}`, kinds: ['decoration'], group: 'Decorations' })))],
  kinds: { weapon: 'Weapons', head: 'Head armour', chest: 'Chest armour', arms: 'Arm armour', waist: 'Waist armour', legs: 'Leg armour', decoration: 'Decorations' },
  inputs: [{ id: 'goal', label: 'Skills you want', group: 'conditions', type: 'select', default: 'raw', options: Object.entries(GOALS).map(([value, g]) => ({ value, label: g.label })) }],
  stats: [{ id: 'defense', label: 'Defence (full upgrade)', group: 'defence', digits: 0 }, ...ELEMENTS.map((e) => ({ id: `res_${e}`, label: `${e[0]!.toUpperCase()}${e.slice(1)} resistance`, group: 'defence' as const, digits: 0 }))],
  metrics: [metric('goal_score', 'Goal score: points, plus 10 for each wanted skill that is active', 'offence', 'calculated', 'goal'), metric('goal_points', 'Points towards the skills you want', 'offence', 'calculated', 'goal'), metric('goal_active', 'Wanted skills that are active', 'offence', 'calculated', 'goal'), metric('weapon_power', 'Weapon raw with sharpness and affinity', 'offence', 'unverified', 'weapon'), metric('element', 'Weapon element', 'offence', 'calculated', 'printed'), metric('affinity', 'Affinity (%)', 'offence', 'calculated', 'printed'), metric('skills_active', 'Active skills', 'utility', 'calculated', 'goal')],
  formulas: [
    { id: 'goal', name: 'Skill points', expression: 'A skill is active when its points on every piece add up to the number it needs', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'Points towards the skills you want', meaning: 'Added points of each wanted skill, never more than it needs' }] },
    { id: 'printed', name: 'Printed value', expression: 'The value printed on the weapon and its parts', provenance: 'calculated', sourceUrl: URL, variables: [] },
    { id: 'weapon', name: 'Weapon raw', expression: 'Raw × sharpness × (1 + 0.25 × affinity)', provenance: 'unverified', sourceUrl: URL, variables: [{ symbol: 'sharpness', meaning: 'Multipliers known from later games of the series. No source confirms them for this game' }, { symbol: 'affinity', meaning: 'Weapon affinity plus Critical Eye, whose text gives 10, 20 and 30%' }] },
  ],
  statLabels: { raw: 'Raw', affinity: 'Affinity (%)', size: 'Decoration size', ...Object.fromEntries(ELEMENTS.map((e) => [`element_${e}`, `${e[0]!.toUpperCase()}${e.slice(1)} element`])) },
  categories: ['Great Sword', 'Long Sword', 'Sword and Shield', 'Dual Blades', 'Hammer', 'Hunting Horn', 'Lance', 'Gunlance', 'Switch Axe', 'Charge Blade', 'Insect Glaive', 'Light Bowgun', 'Heavy Bowgun', 'Bow'].map((label) => ({ id: label.toLowerCase().replace(/ /g, '-'), label })),
  limitations: ['The strength of most skills is not in the data, so there is no damage number: only which skills are active.', 'Talismans are random, so none is included. A good one frees several decoration slots.', 'Hunter Arts, styles and ammunition are not included.'],
  fits(ctx, slot, item) {
    if (item.kind === 'decoration') { const g = owner(slot.id), used = [1, 2, 3].map((n) => `${g}-deco-${n}`).reduce((n, s) => n + (s === slot.id ? 0 : (ctx.equipped[s]?.stats.size ?? 0)), 0); return used + item.stats.size! <= Number(ctx.equipped[g]?.data?.slots ?? 0) }
    const hunter = item.data?.hunter
    return !hunter || GEAR.every((g) => { const o = ctx.equipped[g]; return g === slot.id || !o || ((o.data!.hunter === 'both' || hunter === 'both' || o.data!.hunter === hunter || slot.id === 'weapon') && (!o.data!.gender || !item.data!.gender || o.data!.gender === item.data!.gender)) })
  },
  refusal: (ctx, slot, item) => (item.kind === 'decoration' ? `${item.name} needs ${item.stats.size} free slots in ${ctx.equipped[owner(slot.id)]?.name ?? 'this piece'}.` : slot.id === 'weapon' ? null : `${item.name} is not for this hunter: check blade or gunner armour, and male or female armour.`),
  read: (item) => ({ ...item.stats, ...Object.fromEntries(Object.entries(points(item)).map(([k, v]) => [`pt_${k}`, v])) }),
  derive(t, ctx) {
    const skills = ctx.aux.skills as Record<string, Rank[]>, goal = goalOf(ctx).points, w = ctx.equipped.weapon, at = (k: string) => t[`pt_${k}`] ?? 0
    const active = Object.keys(t).filter((k) => k.startsWith('pt_')).flatMap((k) => skills[k.slice(3)]?.filter((r) => r.points > 0 && r.points <= t[k]!).slice(-1) ?? [])
    const expert = Math.min(3, Math.floor((at('Expert') - 5) / 5)), affinity = Math.max(-100, Math.min(100, (t.affinity ?? 0) + (at('Expert') >= 10 ? 10 * expert : 0)))
    const bars = w?.data?.sharpness as Record<string, number>[] | null | undefined, bar = bars?.[Math.min(bars.length - 1, at('Handicraft') >= 15 ? 2 : at('Handicraft') >= 10 ? 1 : 0)], best = bar ? COLOURS.findLastIndex((c) => bar[c]! > 0) : -1
    const goal_points = Object.entries(goal).reduce((n, [k, need]) => n + Math.min(need, at(k)), 0), goal_active = Object.entries(goal).filter(([k, need]) => at(k) >= need).length
    return { goal_score: goal_points + 10 * goal_active, goal_points, goal_active, skills_active: active.length, affinity,
      weapon_power: w ? w.stats.raw! * (best >= 0 ? SHARP[best]! : 1) * (1 + affinity / 400) : null, element: w ? Math.max(0, ...ELEMENTS.map((e) => w.stats[`element_${e}`] ?? 0)) : null }
  },
  rules(ctx, t) {
    const skills = ctx.aux.skills as Record<string, Rank[]>
    return Object.keys(t).filter((k) => k.startsWith('pt_') && t[k]! <= -10).flatMap((k): Issue[] => { const bad = skills[k.slice(3)]?.filter((r) => r.points < 0 && r.points >= t[k]!).at(-1); return bad ? [{ level: 'warning', message: `${bad.name} is active: ${bad.text}` }] : [] })
  },
})
