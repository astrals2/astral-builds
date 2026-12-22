import type { GameBuilds, Quick } from '.'
import { contextFrom, evaluateContext, indexItems } from '../../../src/core/engine'
import type { BuildConfig, GameItem } from '../../../src/core/types'
import { GENERATIONS } from '../../../src/games/pokemon-generations'
import type { Work } from '../derive'

const MOVES = ['move-1', 'move-2', 'move-3', 'move-4']
/** Adds the move that raises the average most, then tries to swap each one until nothing improves. */
function search(w: Work, start: BuildConfig) {
  const index = indexItems(w.all), known = new Set(index.get(start.slots.pokemon!)!.data!.moves as string[]), pool = w.items.filter((i) => known.has(i.id))
  let evaluations = 0
  const config = (list: GameItem[]): BuildConfig => ({ ...start, slots: { ...start.slots, ...Object.fromEntries(MOVES.map((s, n) => [s, list[n]?.id ?? null])) } })
  const value = (list: GameItem[]) => { evaluations++; return evaluateContext(w.adapter, contextFrom(config(list), index, w.aux)).result.metrics[w.spec.objective] ?? 0 }
  let list: GameItem[] = [], best = 0
  while (list.length < 4) {
    const next = pool.filter((i) => !list.includes(i)).map((i) => ({ i, v: value([...list, i]) })).sort((a, b) => b.v - a.v)[0]
    if (!next) break
    list = [...list, next.i]; best = next.v
  }
  for (let changed = true; changed;) {
    changed = false
    for (let at = 0; at < list.length; at++) for (const i of pool) {
      if (list.includes(i)) continue
      const trial = list.map((x, n) => (n === at ? i : x)), v = value(trial)
      if (v > best + 1e-9) { list = trial; best = v; changed = true }
    }
  }
  return { config: config(list), evaluations, exhaustive: false }
}

const builds: GameBuilds = {
  specs(d) {
    return d.items.filter((i) => i.kind === 'pokemon').map((p): Quick => ({
      title: `${p.name}: attacking moves`, category: 'attacker', objective: 'coverage', equip: { pokemon: p.id }, pool: (i) => (p.data!.moves as string[]).includes(i.id),
      summary: `Offensive suggestion, not a complete build. Four damaging moves for ${p.name} (${p.tags.join(' and ')}) with the most average damage against every type.`,
      when: `You use ${p.name} as an attacker in the story or in casual battles.`, avoid: 'You need status moves, setup or support.',
      adapt: 'Swap the weakest of the four for a status or setup move that suits your team.',
    }))
  },
  plan: { search, stages: () => [], steps: ['Moves come from the learnset of this generation: by level, machine, tutor or breeding.'] },
}
export const pokemonBuilds = Object.fromEntries(GENERATIONS.map((g) => [g.slug, builds]))
