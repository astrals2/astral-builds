import type { GameBuilds, Quick } from '.'

/** A build is published when this many of the seven levels have a talent linked to the ability. */
const LEAST = 4

export const heroesOfTheStorm: GameBuilds = {
  specs(d) {
    const name = new Map(d.items.filter((i) => i.kind === 'hero').map((i) => [i.id, i.name]))
    const tiers = new Map<string, Set<string>>()
    for (const t of d.items) for (const skill of (t.data?.links as string[] | undefined) ?? []) tiers.set(skill, (tiers.get(skill) ?? new Set()).add(t.kind))
    return d.items.filter((i) => i.kind === 'ability' && (tiers.get(i.id)?.size ?? 0) >= LEAST).map((s): Quick => {
      const hero = (s.data!.classes as string[])[0]!, who = name.get(hero)!
      return { title: `${who}: ${s.name}`, category: 'ability', objective: 'linked', equip: { class: hero, skill: s.id }, summary: `${who} talents built around ${s.name}.`, when: `You want ${s.name} to be your main tool this match.`, avoid: 'The enemy team calls for defensive or utility talents instead: this is not considered.', adapt: 'Change the levels without a linked talent to answer the enemy team.' }
    })
  },
  fill: [['quests', 'A quest talent, which grows during the match']],
}
