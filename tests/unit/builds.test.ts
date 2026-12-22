import { describe, expect, it } from 'vitest'
import { contextFrom, evaluateContext, indexItems } from '@/core/engine'
import type { BuildConfig } from '@/core/types'
import { adapters } from '@/games/registry'
import builds from '../../data/builds.json'
import { dataset } from '../helpers'

const all = builds as unknown as { game: string; slug: string; config: BuildConfig; guide: string }[]
const games = [...new Set(all.map((b) => b.game))]

describe.each(games)('%s published builds', (game) => {
  const adapter = adapters[game]!, d = dataset(game), index = indexItems(d.items), mine = all.filter((b) => b.game === game)
  it('break no rule and are never empty', () => {
    for (const b of mine) {
      expect(Object.values(b.config.slots).some(Boolean), b.slug).toBe(true)
      expect(evaluateContext(adapter, contextFrom(b.config, index, d.aux)).issues.filter((i) => i.level === 'error'), b.slug).toEqual([])
    }
  })
  it('leave no slot empty that a legal item could fill', () => {
    const gaps: string[] = []
    for (const b of mine) for (const slot of adapter.slots) {
      if (b.config.slots[slot.id]) continue
      const ctx = contextFrom(b.config, index, d.aux)
      const fit = d.items.find((i) => slot.kinds.includes(i.kind) && (adapter.accepts?.(ctx, slot, i) ?? true)
        && !evaluateContext(adapter, contextFrom({ ...b.config, slots: { ...b.config.slots, [slot.id]: i.id } }, index, d.aux)).issues.some((x) => x.level === 'error'))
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
  const named = (builds as unknown as { title: string; metrics: Record<string, number | null> }[]).flatMap((b) => { const m = /level (\d+)/.exec(b.title); return m ? [{ title: b.title, says: Number(m[1]), is: b.metrics.level }] : [] })
  expect(named.length).toBeGreaterThan(400)
  expect(named.filter((b) => b.says !== b.is)).toEqual([])
})
