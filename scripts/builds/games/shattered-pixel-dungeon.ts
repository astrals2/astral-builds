import type { GameBuilds, Quick } from '.'

const GOALS = [
  { stat: 'damage_turn', label: 'damage', summary: 'the highest average damage per turn', when: 'You want to end fights quickly.', avoid: 'Enemies keep dodging your hits.' },
  { stat: 'accuracy', label: 'accuracy', summary: 'the highest accuracy', when: 'You fight enemies that are hard to hit.', avoid: 'Your attacks already land and you need more damage.' },
  { stat: 'reach', label: 'reach', summary: 'the longest reach', when: 'You can fight from doorways and corridors and want to strike first.', avoid: 'You mostly fight adjacent enemies.' },
]

export const shatteredPixelDungeon: GameBuilds = {
  specs(d) {
    const weapons = d.items.filter((i) => i.kind === 'weapon')
    return [1, 2, 3, 4, 5].flatMap((tier) => {
      const armor = d.items.find((i) => i.kind === 'armor' && i.stats.tier === tier)!
      const own = weapons.filter((w) => w.stats.tier === tier), used = new Set<string>()
      return GOALS.flatMap(({ stat, label, summary, when, avoid }): Quick[] => {
        const best = [...own].sort((a, b) => b.stats[stat]! - a.stats[stat]! || b.stats.damage_turn! - a.stats.damage_turn! || a.name.localeCompare(b.name))[0]!
        // A goal that no weapon of the tier stands out in would only repeat another build.
        if (used.has(best.id) || own.every((w) => w.stats[stat] === best.stats[stat])) return []
        used.add(best.id)
        return [{
          title: `Tier ${tier} ${label}: ${best.name}`, category: 'tier', objective: stat, equip: { weapon: best.id, armor: armor.id },
          summary: `The tier ${tier} weapon with ${summary}, worn with the ${armor.name}.`,
          when, avoid, adapt: 'Use another weapon of the same tier if you have upgraded or enchanted it: upgrades matter more than base numbers.',
        }]
      })
    })
  },
}
