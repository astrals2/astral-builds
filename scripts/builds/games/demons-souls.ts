import type { GameBuilds, Quick } from '.'
import type { GameItem } from '../../../src/core/types'
import { slugify } from '../../ingest/util'

const ARMOUR = ['head', 'chest', 'arms', 'legs']
const best = (items: GameItem[]) => [...items].sort((a, b) => (b.stats.physical_attack ?? 0) - (a.stats.physical_attack ?? 0) || (a.stats.weight ?? 0) - (b.stats.weight ?? 0) || a.id.localeCompare(b.id))[0]
const needs = (i: GameItem) => { const n = i.data!.required as Record<string, number>; return `${n.str} Strength, ${n.dex} Dexterity, ${n.magic} Magic and ${n.faith} Faith` }
const wields = (who: GameItem, i: GameItem) => Object.entries(i.data!.required as Record<string, number>).every(([k, v]) => (who.stats[k] ?? 0) >= v)

/** A weapon whose note says its special attack is unlocked in one area is a tool for that fight. */
const oneFight = (i: GameItem) => i.effects.some((e) => /unlocks special attack in/i.test(e))

export const demonsSouls: GameBuilds = {
  plan: { leaveOut: oneFight },
  specs: (d) => {
    const weapons = d.items.filter((i) => i.kind === 'weapon' && i.stats.physical_attack && !oneFight(i))
    const byType = [...new Set(weapons.map((w) => w.type!))].map((type): Quick => {
      const w = best(weapons.filter((x) => x.type === type))!
      return { title: `${type}: ${w.name}`, category: 'weapon', objective: 'physical_attack', equip: { weapon: w.id }, slots: [],
        summary: `${w.name} has the highest printed physical damage of its group (${type}). It needs ${needs(w)}.`, when: `You want to use this kind of weapon: ${type}.`, avoid: 'Your attributes are far from its requirements, or you rely on attribute bonuses, which are not calculated.', adapt: 'Read the weapon page for where to get it and how it upgrades.' }
    })
    // Classes that reach the same weapon share one build.
    const starts = new Map<string, { weapon: GameItem; classes: GameItem[] }>()
    for (const who of d.items.filter((i) => i.kind === 'class')) {
      const w = best(weapons.filter((x) => wields(who, x) && !x.data!.twoHanded))
      if (w) (starts.get(w.id) ?? starts.set(w.id, { weapon: w, classes: [] }).get(w.id)!).classes.push(who)
    }
    const byClass = [...starts.values()].map(({ weapon, classes }): Quick => ({
      title: `${classes[0]!.name} start: ${weapon.name} and shield`, category: 'class', objective: 'physical_attack', equip: { class: classes[0]!.id, weapon: weapon.id }, slots: ['shield'],
      summary: `The strongest one-handed weapon the starting attributes of ${classes.map((c) => c.name).join(', ')} can wield, with a shield they can hold.`, when: 'Early game, before you raise attributes.', avoid: 'You already raised Strength or Dexterity: stronger weapons open up.', adapt: 'Check the location of the weapon: some are far from the start.',
    }))
    const armour = ([['physical_defence', 'physical defence'], ['magic_defence', 'magic defence'], ['fire_defence', 'fire defence'], ['bleed', 'bleed resistance'], ['poison', 'poison resistance'], ['plague', 'plague resistance']] as const).flatMap(([metric, label]) => [Infinity, 15].map((max): Quick => ({
      title: `Armour: most ${label}${max === Infinity ? '' : `, weight up to ${max}`}`, category: 'armour', objective: metric, equip: {}, slots: ARMOUR, ...(max !== Infinity && { limits: [{ metric: 'weight', max }] }),
      summary: `The four armour pieces with the most ${label}${max === Infinity ? ', ignoring weight' : ` while weighing ${max} or less together`}.`, when: `You need ${label}.`, avoid: max === Infinity ? 'Your equip burden is low: heavy sets slow your roll.' : 'Weight is not a problem for you.', adapt: 'Armour for one body type cannot be mixed with armour for the other. Replace pieces you have not found.',
    })))
    return [...byType, ...byClass, ...armour].filter((s, i, all) => all.findIndex((o) => slugify(o.title) === slugify(s.title)) === i)
  },
  fill: [
    ['physical_attack', 'Adds physical damage, which the main goal leaves open.'],
    ['guard_break', 'Raises guard break reduction, which the main goal leaves open.'],
    ['physical_defence', 'Raises physical defence, which the main goal leaves open.'],
  ],
}
