import type { GameBuilds, Quick } from '.'

const title = (s: string) => s[0]!.toUpperCase() + s.slice(1)

export const nethack: GameBuilds = {
  fill: [['protection', 'Raises the armor class bonus where the main goal is indifferent.']],
  specs(d) {
    const weapons = d.items.filter((i) => i.kind === 'weapon')
    const bySkill = [...new Set(weapons.map((w) => w.type!))].sort().map((skill): Quick => {
      const best = weapons.filter((w) => w.type === skill).sort((a, b) => b.stats.damage_small! + b.stats.damage_large! - a.stats.damage_small! - a.stats.damage_large! || a.name.localeCompare(b.name))[0]!
      return {
        title: `${title(skill)}: ${best.name}`, category: 'weapon', objective: 'protection', equip: { weapon: best.id },
        summary: `The ${best.name}, the ${skill} weapon with the highest base damage, with the armor that gives the biggest bonus.`,
        when: `Your character has skill in ${skill}.`, avoid: 'Your role cannot advance this skill, or an artifact serves you better.', adapt: 'Wear what you have found, checking that metal armor does not ruin your spellcasting.',
      }
    })
    const stats: [string, string][] = [['protection', 'armor class bonus'], ['cancellation', 'magic cancellation']]
    return [...stats.map(([stat, label]): Quick => ({
      title: `Most ${label}`, category: 'statistic', objective: stat, equip: {},
      summary: `The equipment with the best ${label}.`, when: `You want as much ${label} as possible.`, avoid: 'You care about weight or item properties.', adapt: 'Replace pieces you have not found with the next best.',
    })), ...bySkill]
  },
}
