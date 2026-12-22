import type { GameBuilds, Quick } from '.'

const STAGES = [{ rarity: 2, name: 'early', when: 'You are before the first bosses are behind you.' }, { rarity: 3, name: 'pre-Hardmode', when: 'You are preparing for Hardmode.' }, { rarity: 6, name: 'Hardmode', when: 'You are in the middle of Hardmode.' }, { rarity: 11, name: 'endgame', when: 'You have access to the rarest items.' }]
const GOALS = [{ id: 'damage', category: 'damage', objective: 'dps', text: 'the most damage per second' }, { id: 'defense', category: 'survival', objective: 'defense', text: 'the most defense' }, { id: 'movement', category: 'mobility', objective: 'movement', text: 'the most movement speed' }]
export const terraria: GameBuilds = {
  specs: () => STAGES.flatMap((s) => GOALS.map((g): Quick => ({ title: `${s.name[0]!.toUpperCase()}${s.name.slice(1)}: ${g.id}`, category: g.category, objective: g.objective, equip: {}, inputs: { rarity: s.rarity }, summary: `Gear with ${g.text} at rarity ${s.rarity} or lower.`, when: s.when, avoid: 'You want a set bonus or a single damage class: neither is counted.', adapt: 'Use the matching armor set when its bonus suits your weapon.' }))),
}
