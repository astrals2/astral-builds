import type { CalcContext, GameItem, MetricDef } from '@/core/types'
import { statGame } from './shared/stat-game'

const URL = 'https://github.com/jonathanavis96/ospulse', MELEE = ['stab', 'slash', 'crush'] as const
const SLOTS: [string, string][] = [['weapon', 'Weapon'], ['shield', 'Shield'], ['ammo', 'Ammunition'], ['head', 'Head'], ['cape', 'Cape'], ['neck', 'Neck'], ['body', 'Body'], ['legs', 'Legs'], ['hands', 'Hands'], ['feet', 'Feet'], ['ring', 'Ring']], SKILLS = ['attack', 'strength', 'defence', 'ranged', 'magic', 'prayer']
/** What each kind of weapon fires. Bows that make their own arrows, thrown weapons and the blowpipe use nothing from this slot. */
const fires = (w?: GameItem): RegExp | null => (!w ? null : /ballista/i.test(w.name) ? /javelin/i : /atlatl/i.test(w.name) ? /atlatl/i : /crossbow/i.test(w.name) ? /bolt/i : /bow\b/i.test(w.name) && !/crystal|faerdhinen|craw's|webweaver/i.test(w.name) ? /arrow/i : null)
const TIERS = ['bronze', 'iron', 'steel', 'mithril', 'adamant', 'rune', 'amethyst', 'dragon']
/** The best arrow a bow can fire, as a place in TIERS. Community knowledge. */
const tierOf = (name: string) => (/oak/i.test(name) ? 2 : /willow|comp bow/i.test(name) ? 3 : /maple/i.test(name) ? 4 : /yew/i.test(name) ? 5 : /magic|seercull/i.test(name) ? 6 : /^(?:short|long)bow/i.test(name) ? 1 : 7)
function shoots(w: GameItem | undefined, a: GameItem): boolean {
  if (/blessing/i.test(a.name)) return true
  const re = fires(w)
  if (!re?.test(a.name)) return false
  // Bolts that belong to one crossbow, and crossbows that take nothing else.
  const own = [/ascension/i, /antler/i, /kebbit/i, /bolt rack/i, /silvthrill/i].find((r) => r.test(a.name)), only = [[/ascension/i, /ascension/i], [/hunters' sunlight/i, /antler/i], [/hunters' crossbow/i, /kebbit/i], [/karil/i, /bolt rack/i], [/silvthrill/i, /silvthrill/i]].find(([r]) => r!.test(w!.name))
  if (only || own) return !!only && only[1]!.test(a.name)
  if (/crossbow/i.test(w!.name)) return !/dragon .*bolts/i.test(a.name) || /dragon|armadyl|zaryte/i.test(w!.name)
  const at = TIERS.findIndex((t) => a.name.toLowerCase().includes(t))
  return !/arrow/i.test(a.name) || at < 0 || at <= tierOf(w!.name)
}
const ranged = (w: GameItem) => (w.stats.ranged_attack ?? 0) > Math.max(0, ...MELEE.map((t) => w.stats[`${t}_attack`] ?? 0))
const metric = (id: string, label: string, group: MetricDef['group'], formula: string, digits = 2): MetricDef => ({ id, label, format: 'number', group, higherIsBetter: true, provenance: formula === 'mean' ? 'calculated' : 'estimated', digits, objective: true, formula })
const chance = (attack: number, defence: number) => (attack > defence ? 1 - (defence + 2) / (2 * (attack + 1)) : attack / (2 * (defence + 1)))
const level = (ctx: CalcContext, k: string) => Number(ctx.config.inputs[k] ?? 99)

export const oldSchoolRunescape = statGame({
  slug: 'old-school-runescape', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: SLOTS.map(([id, label]) => ({ id, label, kinds: [id], group: ['weapon', 'shield', 'ammo'].includes(id) ? 'Weapons' : 'Armour' })), kinds: Object.fromEntries(SLOTS.map(([id, label]) => [id, label])),
  categories: [{ id: 'melee', label: 'Melee' }, { id: 'ranged', label: 'Ranged' }, { id: 'magic', label: 'Magic' }, { id: 'defence', label: 'Defence' }, { id: 'prayer', label: 'Prayer' }],
  limitations: ['Only the bonuses on the equipment screen count. Passive effects are left out: Twisted bow, Scythe of vitur, Osmumten\'s fang, Tumeken\'s shadow, Void, crystal armour, salve amulets and slayer helmets do more than shown here.', 'Potions, prayers and special attacks are left out.', 'Quest and untradeable requirements are not in the data. Skill levels are, for most items.', 'Whether a weapon needs both hands, and what a bow can fire, is read from its name.', 'Spells are not in the data, so magic is compared by accuracy and bonus damage only.', 'The data does not separate items of free worlds from members items.'],
  statLabels: { speed: 'Attack speed (ticks)' },
  inputs: [...SKILLS.map((id) => ({ id, label: `${id[0]!.toUpperCase()}${id.slice(1)} level`, group: 'attributes' as const, type: 'number' as const, default: 99, min: 1, max: 99 })), { id: 'target_defence', label: 'Target defence level', group: 'target', type: 'number', default: 100, min: 1, max: 500, help: 'For magic, use the target\'s magic level.' }, { id: 'target_bonus', label: 'Target defence bonus', group: 'target', type: 'number', default: 50, min: -64, max: 1000 }],
  stats: [
    ...MELEE.map((t) => ({ id: `${t}_attack`, label: `${t[0]!.toUpperCase()}${t.slice(1)} attack`, group: 'offence' as const, digits: 0 })), { id: 'magic_attack', label: 'Magic attack', group: 'offence', digits: 0 }, { id: 'ranged_attack', label: 'Ranged attack', group: 'offence', digits: 0 }, { id: 'strength', label: 'Melee strength', group: 'offence', digits: 0 }, { id: 'ranged_strength', label: 'Ranged strength', group: 'offence', digits: 0 }, { id: 'magic_damage', label: 'Magic damage (%)', group: 'offence' },
    ...MELEE.map((t) => ({ id: `${t}_defence`, label: `${t[0]!.toUpperCase()}${t.slice(1)} defence`, group: 'defence' as const, digits: 0 })), { id: 'magic_defence', label: 'Magic defence', group: 'defence', digits: 0 }, { id: 'ranged_defence', label: 'Ranged defence', group: 'defence', digits: 0 }, { id: 'prayer', label: 'Prayer bonus', group: 'utility', digits: 0 },
  ],
  metrics: [metric('dps', 'Damage per second', 'offence', 'dps'), metric('max_hit', 'Maximum hit', 'offence', 'max', 0), metric('accuracy', 'Chance to hit (%)', 'offence', 'accuracy', 1), metric('spell_damage', 'Spell damage that lands (%)', 'offence', 'spell', 1), metric('melee_defence', 'Average melee defence', 'defence', 'mean', 1)],
  formulas: [
    { id: 'max', name: 'Maximum hit', expression: '⌊(effective level × (strength bonus + 64) + 320) ÷ 640⌋', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'effective level', meaning: 'Level + 8, and 3 more for the aggressive melee stance' }] },
    { id: 'accuracy', name: 'Chance to hit', expression: 'Attack roll A = effective level × (attack bonus + 64). Defence roll D = (level + 9) × (bonus + 64). If A > D: 1 − (D + 2) ÷ (2 × (A + 1)); if not: A ÷ (2 × (D + 1))', provenance: 'estimated', sourceUrl: URL, variables: [] },
    { id: 'dps', name: 'Damage per second', expression: 'Chance to hit × maximum hit ÷ 2 ÷ (ticks × 0.6)', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'ticks', meaning: 'Attack speed. One less for ranged weapons, which use the rapid stance' }], notes: 'Melee uses the best attack type of the weapon.' },
    { id: 'spell', name: 'Spell damage that lands', expression: 'Chance to hit × (100% + magic damage)', provenance: 'estimated', sourceUrl: URL, variables: [], notes: 'As a share of what the spell would do if it always hit and you had no bonus.' },
    { id: 'mean', name: 'Average', expression: '(stab + slash + crush) ÷ 3', provenance: 'calculated', sourceUrl: URL, variables: [] },
  ],
  fits(ctx, slot, item) {
    const need = (item.data?.need ?? {}) as Record<string, number>, w = ctx.equipped.weapon
    if (SKILLS.some((k) => (need[k] ?? 0) > level(ctx, k))) return false
    if (slot.id === 'shield') return !w?.data?.both
    return slot.id !== 'ammo' || !w || shoots(w, item)
  },
  refusal(ctx, slot, item) {
    const need = (item.data?.need ?? {}) as Record<string, number>, low = SKILLS.find((k) => (need[k] ?? 0) > level(ctx, k))
    if (low) return `${item.name} needs level ${need[low]} in ${low}.`
    // The shield and the ammunition carry the message, so one mistake is reported once.
    return slot.id === 'shield' ? `${ctx.equipped.weapon!.name} needs both hands.` : slot.id === 'ammo' ? `${ctx.equipped.weapon!.name} does not fire ${item.name}.` : null
  },
  derive(t, ctx, steps) {
    const w = ctx.equipped.weapon, target = (Number(ctx.config.inputs.target_defence ?? 100) + 9) * (Number(ctx.config.inputs.target_bonus ?? 50) + 64), out: Record<string, number | null> = { melee_defence: (t.stab_defence! + t.slash_defence! + t.crush_defence!) / 3, spell_damage: chance((level(ctx, 'magic') + 9) * (t.magic_attack! + 64), target) * (100 + t.magic_damage!) }
    if (!w?.stats.speed) return { ...out, dps: null, max_hit: null, accuracy: null }
    const far = ranged(w), type = MELEE.reduce((a, b) => ((w.stats[`${b}_attack`] ?? 0) > (w.stats[`${a}_attack`] ?? 0) ? b : a)), ticks = w.stats.speed - (far ? 1 : 0), strength = far ? t.ranged_strength! - (fires(w) ? 0 : ctx.equipped.ammo?.stats.ranged_strength ?? 0) : t.strength!
    const max = Math.floor(((level(ctx, far ? 'ranged' : 'strength') + (far ? 8 : 11)) * (strength + 64) + 320) / 640), hit = chance((level(ctx, far ? 'ranged' : 'attack') + 8) * ((far ? t.ranged_attack! : t[`${type}_attack`]!) + 64), target)
    steps.push({ label: 'Maximum hit', value: max }, { label: 'Seconds between attacks', value: ticks * 0.6 })
    return { ...out, max_hit: max, accuracy: hit * 100, dps: ticks > 0 ? (hit * max) / 2 / (ticks * 0.6) : null }
  },
})
