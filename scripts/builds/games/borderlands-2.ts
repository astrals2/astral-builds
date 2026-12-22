import type { GameBuilds, Quick } from '.'
import type { BuildConfig, GameItem } from '../../../src/core/types'
import { contextFrom, evaluateContext, indexItems } from '../../../src/core/engine'
import type { Work } from '../derive'

const SKILLS = Array.from({ length: 30 }, (_, i) => `skill-${i + 1}`), data = (i: GameItem) => i.data as unknown as { classes: string[]; tree: number; tier: number; cost: number }
const NEXT: Record<string, string[]> = { gun_output: ['critical_output', 'reload', 'magazine', 'toughness'], critical_output: ['gun_output', 'reload', 'magazine', 'toughness'], melee_output: ['toughness', 'movement', 'gun_output'], toughness: ['shield_rate', 'gun_output'], cooldown: ['toughness', 'gun_output'] }
/** Every depth of the three trees is tried. Inside a depth, points go to the skill that adds most for each point, and to the best second goal where a tier must be opened. */
function search(w: Work, start: BuildConfig) {
  const index = indexItems(w.all), hero = start.slots.character!, pool = w.items.filter((i) => i.kind === 'skill' && data(i).classes.includes(hero)), points = Number(start.inputs.level) - 4, goals = [w.spec.objective, ...NEXT[w.spec.objective]!]
  let evaluations = 0
  const config = (list: GameItem[]): BuildConfig => ({ ...start, slots: { ...start.slots, ...Object.fromEntries(SKILLS.map((s, n) => [s, list[n]?.id ?? null])) } }), look = (list: GameItem[]) => { evaluations++; const m = evaluateContext(w.adapter, contextFrom(config(list), index, w.aux)).result.metrics; return goals.map((g) => m[g] ?? 0) }
  const above = (list: GameItem[], tree: number, tier: number) => list.reduce((n, i) => n + (data(i).tree === tree && data(i).tier < tier ? data(i).cost : 0), 0)
  /** Compares goal by goal. */
  const more = (a: number[], b: number[]) => { for (let i = 0; i < a.length; i++) if (Math.abs(a[i]! - b[i]!) > 1e-9) return a[i]! - b[i]!; return 0 }
  type Found = { list: GameItem[]; value: number[] }
  const spend = (from: GameItem[], depth: number[], not?: GameItem): Found => {
    let list = from, value = look(list), left = points - list.reduce((n, i) => n + data(i).cost, 0)
    for (;;) {
      const debt = depth.map((d, t) => Math.max(0, 5 * d - above(list, t, d))), owed = debt.reduce((x, y) => x + y, 0)
      const legal = pool.filter((i) => { const s = data(i); return i !== not && !list.includes(i) && s.tier <= depth[s.tree]! && s.cost <= left && above(list, s.tree, s.tier) >= 5 * s.tier && ((s.tier < depth[s.tree]! && debt[s.tree]! > 0) || left - s.cost >= owed) })
      const scored = legal.map((i) => { const v = look([...list, i]); return { i, v, rate: v.map((x, n) => (x - value[n]!) / data(i).cost) } }).filter((x) => owed > 0 || more(x.v, value) > 0)
      if (!scored.length) return { list, value }
      const top = scored.reduce((x, y) => (more(y.rate, x.rate) > 0 ? y : x))
      list = [...list, top.i]; value = top.v; left -= data(top.i).cost
    }
  }
  const deepest = [0, 1, 2].map((t) => Math.max(...pool.filter((i) => data(i).tree === t).map((i) => data(i).tier))), found: Found[] = []
  for (let a = 0; a <= deepest[0]!; a++) for (let b = 0; b <= deepest[1]!; b++) for (let c = 0; c <= deepest[2]!; c++) if (5 * (a + b + c) <= points) found.push(spend([], [a, b, c]))
  let best: Found = { list: [], value: look([]) }
  // Take one skill out of the best results, drop what it held open, and spend its points again.
  for (const start of found.sort((x, y) => more(y.value, x.value)).slice(0, 8)) {
    let now = start
    for (let changed = true; changed;) {
      changed = false
      for (const out of now.list) {
        let kept = now.list.filter((i) => i !== out)
        for (let n = -1; n !== kept.length;) { n = kept.length; kept = kept.filter((i) => above(kept, data(i).tree, data(i).tier) >= 5 * data(i).tier) }
        const next = [spend(kept, now.list.reduce((d, i) => d.map((x, t) => (t === data(i).tree ? Math.max(x, data(i).tier) : x)), [0, 0, 0]), out), spend(kept, [0, 1, 2].map((t) => Math.max(0, ...kept.filter((i) => data(i).tree === t).map((i) => data(i).tier))), out)].reduce((x, y) => (more(y.value, x.value) > 0 ? y : x))
        if (next.list.every((i) => above(next.list, data(i).tree, data(i).tier) >= 5 * data(i).tier) && more(next.value, now.value) > 0) { now = next; changed = true; break }
      }
    }
    if (more(now.value, best.value) > 0) best = now
  }
  return { config: config([...best.list].sort((x, y) => data(x).tree - data(y).tree || data(x).tier - data(y).tier)), evaluations, exhaustive: false }
}

const LEVELS = [{ level: 30, when: 'You are on your first playthrough.' }, { level: 50, when: 'You are at the highest level of the base game.' }, { level: 72, when: 'You have the first two level upgrades.' }, { level: 80, when: 'You are at the highest level.' }]
const GOALS: { id: string; category: string; objective: string; inputs?: Record<string, string | boolean>; text: string; avoid: string }[] = [
  { id: 'gun damage', category: 'guns', objective: 'gun_output', text: 'the most gun damage and fire rate', avoid: 'You fight with melee or your action skill.' }, { id: 'critical hits', category: 'guns', objective: 'critical_output', text: 'the most damage on critical hits over time', avoid: 'You rarely hit weak points.' },
  { id: 'gun damage without a shield', category: 'guns', objective: 'gun_output', inputs: { shield_down: true, low_health: true }, text: 'the most gun damage while the shield is empty and health is low', avoid: 'You keep your shield full.' }, { id: 'melee', category: 'melee', objective: 'melee_output', text: 'the most melee damage', avoid: 'You fight from a distance.' },
  { id: 'toughness', category: 'survival', objective: 'toughness', text: 'the most health, shield and damage reduction', avoid: 'You want the fastest kills.' }, { id: 'action skill', category: 'action-skill', objective: 'cooldown', text: 'the fastest action skill cooldown', avoid: 'You seldom use the action skill.' },
]
const TYPES = [['pistol', 'pistols'], ['sniper-rifle', 'sniper rifles'], ['assault-rifle', 'assault rifles'], ['shotgun', 'shotguns']] as const
export const borderlands2: GameBuilds = {
  specs(d) {
    return d.items.filter((i) => i.kind === 'character').flatMap((c) => LEVELS.flatMap((l) => {
      const parts = d.items.filter((i) => i.kind === 'skill' && data(i).classes.includes(c.id)).flatMap((i) => i.data!.parts as { stat: string; value: number; weapon?: string; when?: string }[]), has = (stats: string[], when?: string[]) => parts.some((p) => stats.includes(p.stat) && p.value > 0 && !p.weapon && (!when || when.includes(p.when ?? ''))), shared = { equip: { character: c.id }, when: l.when, adapt: 'Fill the skills from the top tier down. Take the skills you like most first when tiers allow it.' }
      return [...GOALS.filter((g) => (g.objective !== 'cooldown' || has(['cooldown'])) && (g.objective !== 'critical_output' || has(['critical'])) && (!g.inputs || has(['gun', 'fire_rate'], ['shield-down', 'low-health']))).map((g): Quick => ({ ...shared, title: `${c.name}: ${g.id}, level ${l.level}`, category: g.category, objective: g.objective, inputs: { level: l.level, ...g.inputs }, summary: `${c.name} the ${c.type} with ${g.text} from ${l.level - 4} skill points.`, avoid: g.avoid })),
        ...TYPES.filter(([t]) => parts.some((p) => p.weapon === t && p.stat !== 'magazine' && p.when !== 'last')).map(([t, name]): Quick => ({ ...shared, title: `${c.name}: ${name}, level ${l.level}`, category: 'guns', objective: 'critical_output', inputs: { level: l.level, weapon: t, ...(parts.some((p) => p.weapon === t && p.when === 'shield-down') && { shield_down: true }) }, summary: `${c.name} the ${c.type} with the most damage on critical hits with ${name} from ${l.level - 4} skill points.`, avoid: 'You carry other types of weapon.' }))]
    }))
  },
  plan: { search, stages: (w) => ['critical_output', 'toughness', 'melee_output', 'cooldown', 'reload', 'movement', 'grenade', 'effect_chance', 'shield_rate', 'magazine', 'accuracy'].filter((o) => o !== w.spec.objective).map((objective) => ({ objective, slots: SKILLS, why: `Raises ${w.adapter.metrics.find((m) => m.id === objective)!.label.replace(/, 100 without skills| \(%\)/, '').toLowerCase()}` })), steps: ['Put all points in every listed skill. Some are listed only because they open the next tier.', 'Conditions such as kill skills are in the inputs. Turn them off to see the build without them.'] },
}
