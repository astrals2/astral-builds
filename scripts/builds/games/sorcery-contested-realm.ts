import type { GameBuilds, Quick } from '.'

export const sorceryContestedRealm: GameBuilds = {
  // The core is already complete: there is nothing to search for.
  plan: {
    search: (_w, start) => ({ config: start, feasible: true, exhaustive: false, evaluations: 0 }),
    together: (w, config) => ({ config, reasons: Object.fromEntries(Object.keys(w.spec.equip).map((slot) => [slot, slot === 'class' ? 'The tribe of this core' : 'A card of the tribe, one copy'])) }),
  },
  specs(d) {
    return d.items.filter((i) => i.kind === 'tribe').map((t): Quick => {
      const cards = d.items.filter((i) => i.kind === 'card' && (i.data?.classes as string[]).includes(t.id))
      const equip: Record<string, string> = { class: t.id }
      cards.forEach((c, n) => { equip[`card-${n + 1}`] = c.id })
      return { title: `${t.name}: tribe core`, category: 'core', objective: 'cost', equip, summary: `The ${t.name} spellbook cards, one copy of each.`, when: `You want to see the pieces of a ${t.name} deck.`, avoid: 'You want a finished, tested deck list: this is only the core.', adapt: 'Raise the copies you want to draw, pick an Avatar and add Sites that meet the element thresholds.' }
    })
  },
}
