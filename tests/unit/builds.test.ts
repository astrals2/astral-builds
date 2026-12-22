import { describe, expect, it } from 'vitest'
import { contextFrom, evaluateContext, indexItems } from '@/core/engine'
import { adapters } from '@/games/registry'
import { SPECS } from '../../scripts/builds/specs'
import { dataset, publishedBuilds } from '../helpers'

const all = publishedBuilds()
const games = [...new Set(all.map((b) => b.game))]

describe.each(games)('%s published builds', (game) => {
  const adapter = adapters[game]!, d = dataset(game), index = indexItems(d.items), mine = all.filter((b) => b.game === game)
  it('break no rule and are never empty', () => {
    for (const b of mine) {
      expect(Object.values(b.config.slots).some(Boolean), b.slug).toBe(true)
      expect(evaluateContext(adapter, contextFrom(b.config, index, d.aux)).issues.filter((i) => i.level === 'error'), b.slug).toEqual([])
    }
  })
  it('keep every limit they promise', () => {
    const broken: string[] = []
    for (const s of SPECS.filter((s) => s.game === game && s.limits)) {
      const b = mine.find((b) => b.slug === s.slug), m = b && evaluateContext(adapter, contextFrom(b.config, index, d.aux)).result.metrics
      if (m) for (const l of s.limits!) if ((m[l.metric] ?? 0) < (l.min ?? -Infinity) - 1e-9 || (m[l.metric] ?? 0) > (l.max ?? Infinity) + 1e-9) broken.push(`${s.slug}: ${l.metric} ${m[l.metric]}`)
    }
    expect(broken).toEqual([])
  })
  it('leave no slot empty that a legal item could fill', () => {
    const gaps: string[] = []
    for (const b of mine) for (const slot of adapter.slots) {
      if (b.config.slots[slot.id]) continue
      const ctx = contextFrom(b.config, index, d.aux), limits = SPECS.find((s) => s.game === game && s.slug === b.slug)?.limits?.filter((l) => l.max != null) ?? []
      const fit = d.items.find((i) => slot.kinds.includes(i.kind) && (adapter.accepts?.(ctx, slot, i) ?? true)
        && ((e) => !e.issues.some((x) => x.level === 'error') && limits.every((l) => (e.result.metrics[l.metric] ?? 0) <= l.max! + 1e-9))(evaluateContext(adapter, contextFrom({ ...b.config, slots: { ...b.config.slots, [slot.id]: i.id } }, index, d.aux))))
      if (fit) gaps.push(`${b.slug} ${slot.id}: ${fit.id}`)
    }
    expect(gaps.slice(0, 5), `${gaps.length} open slots`).toEqual([])
  })
})

it('keeps Primed and Galvanized mods out of every slot of the build that promises to avoid them', () => {
  const build = all.find((b) => b.slug === 'soma-prime-starter-mods')!, index = indexItems(dataset('warframe').items)
  expect(Object.values(build.config.slots).map((id) => index.get(id ?? '')?.name ?? '').filter((n) => /^Primed |^Galvanized /.test(n))).toEqual([])
})

it('builds whose title names a level are at that level', () => {
  const named = all.filter((b) => b.game === 'elden-ring').flatMap((b) => { const m = /level (\d+)/.exec(b.title); return m ? [{ title: b.title, says: Number(m[1]), is: b.metrics.level }] : [] })
  expect(named.length).toBeGreaterThan(400)
  expect(named.filter((b) => b.says !== b.is)).toEqual([])
})

describe('armour within a weight budget', () => {
  it('is the best there is', () => {
    const { items } = dataset('dark-souls'), builds = publishedBuilds().filter((b) => b.game === 'dark-souls')
    for (const [slug, stat, max] of [['physical-defence-up-to-5-weight', 'physical', 5], ['poison-resistance-up-to-15-weight', 'poison', 15], ['poise-up-to-25-weight', 'poise', 25]] as const) {
      const [a, b, c, e] = ['head', 'chest', 'arms', 'legs'].map((k) => [[0, 0], ...items.filter((i) => i.kind === k).map((i) => [i.stats[stat]!, i.stats.weight!])]) as [number, number][][]
      let best = 0
      for (const w of a!) for (const x of b!) { const left = max - w[1] - x[1]; if (left < -1e-9) continue; for (const y of c!) for (const z of e!) if (y[1] + z[1] <= left + 1e-9) best = Math.max(best, w[0] + x[0] + y[0] + z[0]) }
      expect(builds.find((q) => q.slug === slug)!.metrics![stat], slug).toBeCloseTo(best, 4)
    }
  })
})

it('never gives a magic a worse Arcane Odyssey build than the pieces every magic can use', () => {
  const mine = publishedBuilds().filter((b) => b.game === 'arcane-odyssey'), index = indexItems(dataset('arcane-odyssey').items)
  for (const [goal, metric] of [['haste', 'haste'], ['size', 'size'], ['range', 'range'], ['pierce', 'pierce'], ['dexterity', 'dexterity'], ['power-with-1000-defence', 'power']] as const) {
    const all = mine.filter((b) => b.slug.endsWith(`-magic-${goal}`)), common = Math.max(...all.filter((b) => !Object.values(b.config.slots).some((id) => id && index.get(id)!.kind !== 'magic' && index.get(id)!.data?.classes)).map((b) => b.metrics[metric]!))
    expect(all).toHaveLength(20); for (const b of all) expect(b.metrics[metric], b.slug).toBeGreaterThanOrEqual(common)
  }
})
