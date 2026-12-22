import type { GameBuilds, Quick } from '.'

const GOALS = [
  { key: 'damage', objective: 'damage', title: 'hardest hitting', reason: 'the highest base damage', best: (v: number) => -v },
  { key: 'weight', objective: 'weight', title: 'lightest', reason: 'the lowest weight', best: (v: number) => v },
  { key: 'techniques', objective: 'techniques', title: 'most techniques', reason: 'the most weapon techniques', best: (v: number) => -v },
]

export const cataclysmDda: GameBuilds = {
  specs(d) {
    const weapons = d.items.filter((i) => i.kind === 'weapon')
    return d.items.filter((i) => i.kind === 'style').flatMap((style) => {
      const own = weapons.filter((w) => (w.data!.classes as string[]).includes(style.id))
      const used = new Set<string>()
      return GOALS.flatMap((goal): Quick[] => {
        // Damage breaks ties, so a light or many-technique weapon is still the strongest of its group.
        const pick = [...own].sort((a, b) => goal.best(a.stats[goal.key]!) - goal.best(b.stats[goal.key]!) || b.stats.damage! - a.stats.damage! || a.id.localeCompare(b.id))[0]
        if (!pick || used.has(pick.id)) return []
        used.add(pick.id)
        return [{ title: `${style.name}: ${goal.title}`, category: 'melee', objective: goal.objective, equip: { class: style.id, weapon: pick.id }, summary: `${style.name} with the ${pick.name}, the weapon of this style with ${goal.reason}.`, when: `You know ${style.name} and want ${goal.reason}.`, avoid: 'The target resists the damage type of this weapon: this is not considered.', adapt: 'Take any other weapon the style accepts if you cannot find this one.' }]
      })
    })
  },
}
