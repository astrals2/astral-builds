import type { GameBuilds, Quick } from '.'
import type { Work } from '../derive'

const GOALS: { id: string; name: string; objective: string; battle: string; inputs: Record<string, number>; text: string; when: string }[] = [
  { id: 'attack', name: 'highest attack', objective: 'main_attack', battle: 'x-attack', inputs: {}, text: 'the most Attack or Sp. Atk, whichever it uses,', when: 'You want damage that does not depend on scoring.' },
  { id: 'goals', name: 'attack after six goals', objective: 'main_attack', battle: 'goal-getter', inputs: { goals: 6 }, text: 'the most Attack or Sp. Atk after six goals,', when: 'You can score early and often.' },
  { id: 'moves', name: 'frequent moves', objective: 'moves_per_minute', battle: 'x-attack', inputs: {}, text: 'the most uses of both moves per minute,', when: 'You fight with moves more than with basic attacks.' },
  { id: 'hp', name: 'highest HP', objective: 'hp', battle: 'potion', inputs: {}, text: 'the most HP,', when: 'You hold the front or a goal zone.' },
  { id: 'defences', name: 'highest defenses', objective: 'defences', battle: 'full-heal', inputs: {}, text: 'the most Defense and Sp. Def together,', when: 'Several opponents hit you at once.' },
  { id: 'speed', name: 'movement speed', objective: 'speed', battle: 'x-speed', inputs: {}, text: 'the most movement speed,', when: 'You move between lanes and chase or escape.' },
]
const TANK = ['hp', 'defences']
export const pokemonUnite: GameBuilds = {
  specs(d) {
    return d.items.filter((i) => i.kind === 'pokemon').flatMap((p) => GOALS.map((g): Quick => ({
      title: `${p.name}: ${g.name}`, category: p.type!.toLowerCase().replace(' ', '-'), objective: g.objective, equip: { pokemon: p.id, battle: g.battle }, inputs: g.inputs, summary: `Held items and moves that give ${p.name} ${g.text} at level 15, from the numbers of October 2021.`, when: g.when, avoid: 'You need exact current numbers. The game has changed since October 2021.', adapt: 'Use the held items you have at the highest level. A high-level item is better than the listed one at a low level.',
    })))
  },
  plan: {
    stages: (w: Work) => {
      const fit = (objective: string, slots: string[], why: string) => ({ objective, slots, why }), moves = ['move-1', 'move-2'], held = ['held-1', 'held-2', 'held-3'], tank = TANK.includes(w.spec.objective)
      return [...(tank ? [fit('care_moves', moves, 'Heals or strengthens')] : []), fit('moves_per_minute', moves, 'Has the shortest cooldown'), ...(tank ? ['hp', 'defences'] : ['main_attack', 'moves_per_minute', 'critical_hit_rate', 'hp']).map((o) => fit(o, held, `Raises ${o === 'hp' ? 'HP' : o === 'defences' ? 'Defense and Sp. Def' : o === 'main_attack' ? 'the attack this Pokémon uses' : o === 'critical_hit_rate' ? 'the critical-hit rate' : 'how often moves can be used'}`))]
    },
    steps: ['The battle item is our choice for this goal: the source has only its cooldown and text.', 'Moves have no damage numbers in the source.'],
  },
}
