import type { GameBuilds, Quick } from '.'

export const yuGiOhMasterDuel: GameBuilds = {
  // A core is exactly its archetype: the generator must not fill the free slots with second copies.
  plan: {
    search: (_w, start) => ({ config: start, feasible: true, exhaustive: false, evaluations: 0 }),
    stages: () => [],
    together: (w, config) => ({ config, reasons: Object.fromEntries(Object.keys(w.spec.equip).map((slot) => [slot, slot === 'class' ? 'The archetype of this core' : 'Every Master Duel card of the archetype, one copy each'])) }),
    finish: (w, config) => ({ ...config, slots: Object.fromEntries(Object.keys(config.slots).map((slot) => [slot, w.spec.equip[slot] ?? null])) }),
  },
  specs(d) {
    return d.items.filter((i) => i.kind === 'archetype').map((a): Quick => {
      const cards = d.items.filter((i) => (i.data?.classes as string[] | undefined)?.includes(a.id))
      const equip: Record<string, string> = { class: a.id }
      for (const kind of ['main', 'extra']) cards.filter((c) => c.kind === kind).forEach((c, n) => { equip[`${kind}-${n + 1}`] = c.id })
      return { title: `${a.name}: archetype core`, category: 'core', objective: 'monsters', equip, pool: () => false,summary: `Every ${a.name} card that is in Master Duel, one copy of each.`, when: `You are starting a ${a.name} deck and need to see its pieces.`, avoid: 'You want a finished, tested deck list: this is only the core.', adapt: 'Raise the copies of the cards you want to draw and add support cards up to 40.' }
    })
  },
}
