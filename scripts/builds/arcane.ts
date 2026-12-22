import type { BuildConfig, GameItem } from '../../src/core/types'
import { contextFrom, evaluateContext, indexItems } from '../../src/core/engine'
import type { Work } from './derive'

/** The best piece with its enchantment, modifier and gems, for one group of insanity, drawback and "only one" rules. */
interface Dressed { ids: (string | null)[]; one?: string; piece: string; classes?: string[]; stats: Float64Array; insanity: number; drawback: number }
const STATS = ['power', 'defense', 'size', 'dexterity', 'range', 'haste', 'regeneration', 'resistance', 'pierce'], ATLANTEAN: [number, number][] = [[0, 13], [1, 116], [2, 38], [3, 38], [4, 38], [5, 38]]
const vector = (i: GameItem | null | undefined) => STATS.map((s) => i?.stats[s] ?? 0)
let known: Map<string, Dressed[]> | undefined
/** Every way to dress every piece. Worked out once: it does not depend on the goal. */
function wardrobe(all: GameItem[]) {
  if (known) return known
  known = new Map()
  const of = (kind: string) => all.filter((i) => i.kind === kind), gems = of('gem').map((g) => ({ id: g.id, v: vector(g), drawback: g.stats.drawback ?? 0 })), enchantments = of('enchantment'), modifiers = of('modifier')
  const sets = new Map<number, { ids: string[]; v: number[]; drawback: number }[]>()
  const handfuls = (n: number): { ids: string[]; v: number[]; drawback: number }[] => {
    if (!sets.has(n)) sets.set(n, n === 0 ? [{ ids: [], v: STATS.map(() => 0), drawback: 0 }] : handfuls(n - 1).flatMap((h) => gems.filter((g) => (h.ids.at(-1) ?? '') <= g.id && h.drawback + g.drawback <= 2).map((g) => ({ ids: [...h.ids, g.id], v: h.v.map((x, i) => x + g.v[i]!), drawback: h.drawback + g.drawback }))))
    return sets.get(n)!
  }
  for (const kind of ['chestplate', 'leggings', 'accessory']) {
    const list: Dressed[] = []
    for (const p of of(kind)) for (const m of [null, ...modifiers.filter((m) => !p.data!.atlantean || m.data?.atlantean)]) for (const e of enchantments) {
      if (m?.data?.atlantean && e.data?.clash) continue
      const own = vector(p).map((x, i) => x + vector(e)[i]! + (m?.data?.atlantean ? 0 : vector(m)[i]!)), has = vector(p).map((x, i) => x !== 0 || vector(e)[i] !== 0)
      for (const h of handfuls(Number(p.data!.sockets) + (m?.data?.socket ? 1 : 0))) {
        const drawback = (p.stats.drawback ?? 0) + h.drawback, stats = Float64Array.from(own, (x, i) => x + h.v[i]!), bonus = m?.data?.atlantean ? ATLANTEAN.find(([i]) => !has[i] && !h.v[i]) : undefined
        if (drawback > 2) continue
        if (bonus) stats[bonus[0]]! += bonus[1]
        list.push({ ids: [p.id, e.id, m?.id ?? null, ...h.ids], piece: p.id, one: (p.data!.unique as string[])[1], classes: p.data!.classes as string[] | undefined, stats, insanity: (m?.stats.insanity ?? 0) - (p.stats.warding ?? 0) - (e.stats.warding ?? 0), drawback })
      }
    }
    known.set(kind, list)
  }
  return known
}
/**
 * Prices the minimums and solves every price exactly over the insanity and drawback limits. The game trades one stat for another at almost the same rate everywhere,
 * so prices alone only find extremes: from each answer, change one whole dressed piece at a time to the best that still meets every minimum.
 */
function search(w: Work, magic: string | null, seeds: Dressed[][]) {
  const goal = STATS.indexOf(w.spec.objective), mins = (w.spec.limits ?? []).filter((l) => l.min != null).map((l) => ({ at: STATS.indexOf(l.metric), min: l.min! })), rooms = [...wardrobe(w.all)].flatMap(([kind, list]) => { const mine = list.filter((x) => !x.classes || (!!magic && x.classes.includes(magic))); return kind === 'accessory' ? [1, 2, 3].map((n) => ({ slot: `accessory-${n}`, list: mine })) : [{ slot: kind, list: mine }] })
  type Suit = { score: number; parts: Dressed[] }
  let best: { goal: number; total: number; parts: Dressed[] } | undefined, evaluations = 0, ceiling = Infinity, tight: number[] = []
  const starts = new Map<string, Dressed[]>()
  const improve = (from: Dressed[]) => {
    const parts = [...from], total = (x: Dressed) => STATS.reduce((n, _, i) => n + x.stats[i]! / SCALE[i]!, 0)
    const judge = (sums: number[]) => mins.reduce((n, m, k) => n + Math.max(0, m.min - sums[k]!) / SCALE[m.at]!, 0)
    let now = { short: judge(mins.map((m) => parts.reduce((n, p) => n + p.stats[m.at]!, 0))), goal: parts.reduce((n, p) => n + p.stats[goal]!, 0) }
    for (let moved = true; moved;) {
      moved = false
      rooms.forEach(({ list }, at) => {
        const rest = parts.filter((_, i) => i !== at), sums = mins.map((m) => rest.reduce((n, p) => n + p.stats[m.at]!, 0)), goalOf = rest.reduce((n, p) => n + p.stats[goal]!, 0), insanity = rest.reduce((n, p) => n + p.insanity, 0), drawback = rest.reduce((n, p) => n + p.drawback, 0)
        const barred = new Set(rest.flatMap((p) => [p.piece, ...(p.one ? [p.one] : [])]))
        let pick: Dressed | undefined, top = now
        for (const x of list) {
          if (insanity + x.insanity > 1 || drawback + x.drawback > 2) continue
          let short = 0
          for (let k = 0; k < mins.length; k++) { const lack = mins[k]!.min - sums[k]! - x.stats[mins[k]!.at]!; if (lack > 0) short += lack / SCALE[mins[k]!.at]! }
          const g = goalOf + x.stats[goal]!
          if (short > top.short + 1e-9 || (short > top.short - 1e-9 && g <= top.goal + 1e-9) || barred.has(x.piece) || (x.one && barred.has(x.one))) continue
          pick = x; top = { short, goal: g }
        }
        evaluations += list.length
        if (pick) { parts[at] = pick; now = top; moved = true }
      })
    }
    if (now.short > 0) return
    const all = parts.reduce((n, p) => n + total(p), 0)
    if (!best || now.goal > best.goal || (now.goal === best.goal && all > best.total)) best = { goal: now.goal, total: all, parts }
  }
  /** Changes two pieces together, among the best few hundred at the price that gives the lowest ceiling. */
  const pairs = () => {
    const from = best!, short = new Map<Dressed[], Dressed[]>(), score = (x: Dressed) => tight.reduce((n, w, i) => n + w * x.stats[i]!, 0)
    for (const { list } of rooms) if (!short.has(list)) short.set(list, list.map((x) => ({ x, s: score(x) })).sort((a, b) => b.s - a.s).slice(0, 500).map((y) => y.x))
    let top = from.goal, found: Dressed[] | undefined
    for (let a = 0; a < rooms.length; a++) for (let b = a + 1; b < rooms.length; b++) {
      const rest = from.parts.filter((_, i) => i !== a && i !== b), add = (f: (p: Dressed) => number) => rest.reduce((n, p) => n + f(p), 0), sums = mins.map((m) => add((p) => p.stats[m.at]!)), base = add((p) => p.stats[goal]!), insanity = add((p) => p.insanity), drawback = add((p) => p.drawback), barred = new Set(rest.flatMap((p) => [p.piece, ...(p.one ? [p.one] : [])]))
      for (const x of short.get(rooms[a]!.list)!) {
        if (barred.has(x.piece) || (x.one && barred.has(x.one))) continue
        for (const y of short.get(rooms[b]!.list)!) {
          const g = base + x.stats[goal]! + y.stats[goal]!
          if (g <= top || insanity + x.insanity + y.insanity > 1 || drawback + x.drawback + y.drawback > 2 || y.piece === x.piece || (y.one && (y.one === x.one || barred.has(y.one))) || barred.has(y.piece) || mins.some((m, k) => sums[k]! + x.stats[m.at]! + y.stats[m.at]! < m.min)) continue
          top = g; found = from.parts.map((p, i) => (i === a ? x : i === b ? y : p))
        }
        evaluations += 500
      }
    }
    if (found) improve(found)
    return !!found
  }
  const solve = (prices: number[]) => {
    const weight = STATS.map((_, i) => (i === goal ? 1 : 0) + mins.reduce((n, m, k) => n + (m.at === i ? prices[k]! : 0), 0) + 1e-5 / SCALE[i]!)
    const tops = new Map<Dressed[], { x: Dressed; score: number }[]>()
    for (const { list } of rooms) if (!tops.has(list)) {
      const groups = new Map<string, { x: Dressed; score: number }[]>()
      for (const x of list) {
        evaluations++
        let score = 0
        for (let i = 0; i < weight.length; i++) score += weight[i]! * x.stats[i]!
        const key = `${x.insanity}|${x.drawback}|${x.one ?? ''}`, g = groups.get(key) ?? groups.set(key, []).get(key)!, same = g.findIndex((y) => y.x.piece === x.piece)
        if (same >= 0) { if (g[same]!.score >= score) continue; g.splice(same, 1) }
        if (g.length < 3 || score > g.at(-1)!.score) { g.push({ x, score }); g.sort((a, b) => b.score - a.score); if (g.length > 3) g.pop() }
      }
      tops.set(list, [...groups.values()].flat())
    }
    let states = new Map<string, Suit & { insanity: number; drawback: number }>([['', { score: 0, parts: [], insanity: 0, drawback: 0 }]])
    for (const { list } of rooms) {
      const next: typeof states = new Map()
      for (const s of states.values()) for (const { x, score } of tops.get(list)!) {
        if (s.drawback + x.drawback > 2 || s.parts.some((p) => p.piece === x.piece || (p.one && p.one === x.one))) continue
        const insanity = s.insanity + x.insanity, drawback = s.drawback + x.drawback, parts = [...s.parts, x], key = `${insanity}|${drawback}|${parts.map((p) => p.one ?? '').filter(Boolean).sort().join()}`
        if (s.score + score > (next.get(key)?.score ?? -Infinity)) next.set(key, { score: s.score + score, parts, insanity, drawback })
      }
      states = next
    }
    const done = [...states.values()].filter((s) => s.insanity <= 1).sort((a, b) => b.score - a.score)[0]
    if (!done) return undefined
    starts.set(done.parts.map((p) => p.ids.join()).join('|'), done.parts)
    // No set that meets the minimums can score more than this.
    const bound = done.score - mins.reduce((n, m, k) => n + prices[k]! * m.min, 0)
    if (bound < ceiling) { ceiling = bound; tight = weight }
  }
  const grid = mins.length > 1 ? [0, 0.3, 0.6, 0.8, 0.9, 1, 1.1, 1.4, 2, 4] : [0, 0.3, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.2, 1.4, 2, 4, 10], price = (k: number, at: number) => at * (SCALE[goal]! / SCALE[mins[k]!.at]!)
  if (!mins.length) solve([])
  else if (mins.length === 1) for (const a of grid) solve([price(0, a)])
  else for (const a of grid) for (const b of grid) solve([price(0, a), price(1, b)])
  for (const s of [...seeds, ...starts.values()]) improve(s)
  if (mins.length) for (let again = true; again && best;) again = pairs()
  if (process.env.GAP) console.log(w.spec.slug, 'found', (best as { goal: number } | undefined)?.goal, 'ceiling', ceiling.toFixed(1), 'starts', starts.size)
  if (!best) throw new Error(`${w.spec.slug}: no build meets the limits`)
  return { best: best as { goal: number; total: number; parts: Dressed[] }, evaluations }
}
/** The answer with pieces every magic can use, for each goal. */
const shared = new Map<string, Dressed[]>()
export function arcane(w: Work, start: BuildConfig) {
  const key = JSON.stringify([w.spec.objective, w.spec.limits]), common = shared.get(key) ?? shared.set(key, search(w, null, []).best.parts).get(key)!
  const { best, evaluations } = search(w, w.spec.equip.magic!, [common]), slots = { ...start.slots }
  const names = ['chestplate', 'leggings', 'accessory-1', 'accessory-2', 'accessory-3']
  names.forEach((slot, n) => { const [piece, enchantment, modifier, ...gems] = best.parts[n]!.ids; slots[slot] = piece!; slots[`${slot}-enchantment`] = enchantment!; slots[`${slot}-modifier`] = modifier!; gems.forEach((g, i) => { slots[`${slot}-gem-${i + 1}`] = g }) })
  const config = { ...start, slots }, got = evaluateContext(w.adapter, contextFrom(config, indexItems(w.all), w.aux)).result.metrics[w.spec.objective]
  if (Math.abs(got! - best.goal) > 1e-6) throw new Error(`${w.spec.slug}: the search expected ${best.goal} and the calculator says ${got}`)
  return { config, evaluations, exhaustive: false }
}
/** Rough size of one step of each number, so prices and ties are comparable. */
const SCALE = [13, 116, 38, 38, 38, 38, 38, 38, 38]
