import type { GameAdapter, GameItem } from '@/core/types'
import { GENERATIONS } from './pokemon-generations'
import { numbered, statGame } from './shared/stat-game'

const URL = 'https://github.com/smogon/pokemon-showdown'
interface Move { hits: number; physical: boolean }

export const pokemonGames: GameAdapter[] = GENERATIONS.map(({ gen, slug }) => statGame({
  slug, adapterVersion: '1.0.0', sourceUrl: URL, classSlot: 'pokemon',
  slots: [{ id: 'pokemon', label: 'Pokémon', kinds: ['pokemon'], group: 'Pokémon', required: true }, ...numbered('move', 'Move', 4, ['move'], 'Moves')],
  kinds: { pokemon: 'Pokémon', move: 'Moves' }, categories: [{ id: 'attacker', label: 'Attacker' }],
  limitations: ['Only damaging moves are compared. Status moves, priority, secondary effects and abilities are left out.', 'Damage uses base statistics, without level, nature, held items or training values.', 'Each defending type is counted alone and equally. Pokémon with two types are not modelled.', 'Moves that need a charge or a recharge, or that only work in special situations, are left out.', 'Where to get each move in the game is not listed.'],
  stats: [], statLabels: { hp: 'HP', attack: 'Attack', defense: 'Defense', special_attack: gen === 1 ? 'Special' : 'Special Attack', special_defense: 'Special Defense', speed: 'Speed', power: 'Power', accuracy: 'Accuracy' },
  metrics: [
    { id: 'coverage', label: 'Average damage against all types', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'estimated', digits: 1, objective: true, formula: 'coverage' },
    { id: 'super_effective', label: 'Types hit super effectively', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', digits: 0, objective: true, formula: 'super' },
  ],
  formulas: [
    { id: 'coverage', name: 'Average damage', expression: 'For each type, the best of power × hits × accuracy × same-type bonus × effectiveness × attacking statistic ÷ 100; then the average', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'same-type bonus', meaning: '1.5 when the move has one of the types of the Pokémon' }] },
    { id: 'super', name: 'Super effective types', expression: 'Types that at least one move hits for double damage', provenance: 'calculated', sourceUrl: URL, variables: [] },
  ],
  derive(_t, ctx) {
    const mon = ctx.equipped.pokemon, chart = ctx.aux.types as Record<string, Record<string, number>>
    const moves = [1, 2, 3, 4].map((n) => ctx.equipped[`move-${n}`]).filter((m): m is GameItem => !!m)
    if (!mon) return { coverage: 0, super_effective: 0 }
    let total = 0, good = 0
    const types = Object.values(chart)
    for (const taken of types) {
      let best = 0, top = 0
      for (const m of moves) {
        const d = m.data as unknown as Move, code = taken[m.type!] ?? 0, factor = code === 1 ? 2 : code === 2 ? 0.5 : code === 3 ? 0 : 1
        const value = (m.stats.power! * d.hits * m.stats.accuracy! / 100) * ((mon.data!.types as string[]).includes(m.type!) ? 1.5 : 1) * factor * (d.physical ? mon.stats.attack! : mon.stats.special_attack!) / 100
        best = Math.max(best, value); top = Math.max(top, factor)
      }
      total += best; good += top > 1 ? 1 : 0
    }
    return { coverage: total / types.length, super_effective: good }
  },
  fits: (ctx, slot, item) => slot.id === 'pokemon' || !ctx.equipped.pokemon || (ctx.equipped.pokemon.data!.moves as string[]).includes(item.id),
  refusal: (ctx, _slot, item) => `${ctx.equipped.pokemon!.name} cannot learn ${item.name} in these games.`,
}))
