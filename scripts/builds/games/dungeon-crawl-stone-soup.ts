import type { GameBuilds, Quick } from '.'
import type { GameItem } from '../../../src/core/types'

const title = (s: string) => s[0]!.toUpperCase() + s.slice(1)

export const dungeonCrawlStoneSoup: GameBuilds = {
  fill: [['ac', 'Raises armor class where the main goal is indifferent.'], ['shield', 'Raises the shield value where the main goal is indifferent.']],
  specs(d) {
    const weapons = d.items.filter((i) => i.kind === 'weapon')
    const best = (list: GameItem[], score: (w: GameItem) => number) => [...list].sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name))[0]!
    const bySkill = [...new Set(weapons.map((w) => w.type!))].sort().flatMap((skill): Quick[] => {
      const own = weapons.filter((w) => w.type === skill)
      const hard = best(own, (w) => w.stats.damage!), quick = best(own, (w) => w.stats.damage! / w.stats.delay!)
      const build = (weapon: GameItem, label: string, why: string): Quick => ({
        title: `${title(skill)}: ${weapon.name}`, category: 'weapon', objective: 'ac', equip: { weapon: weapon.id },
        summary: `The ${weapon.name}, the ${skill} weapon with ${why}, with the armor that gives the most armor class.`,
        when: `You train ${skill} and want ${label}.`, avoid: 'Your Armor skill and Strength are too low for heavy armor, or you cast spells often.', adapt: 'Wear lighter body armor if encumbrance hurts your spells or evasion.',
      })
      return [build(hard, 'the hardest hits', 'the highest base damage'), ...(quick.id === hard.id ? [] : [build(quick, 'damage over time', 'the most base damage for its delay')])]
    })
    return [{ title: 'Most armor class', category: 'statistic', objective: 'ac', equip: {}, summary: 'The armor with the most armor class in every slot.', when: 'You want as much armor class as possible.', avoid: 'You care about evasion, stealth or spells.', adapt: 'Replace pieces you have not found with the next best.' }, ...bySkill]
  },
}
