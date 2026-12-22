import type { GameBuilds, Quick } from '.'

const MOVES = ['infantry', 'armored', 'cavalry', 'flying']

export const fireEmblemHeroes: GameBuilds = {
  // The hero's own kit is already complete: there is nothing to search for.
  plan: {
    search: (_w, start) => ({ config: start, feasible: true, exhaustive: false, evaluations: 0 }),
    together: (w, config) => ({ config, reasons: Object.fromEntries(Object.keys(w.spec.equip).map((slot) => [slot, slot === 'class' ? 'The hero of this build' : 'The last skill this hero learns for the slot'])) }),
  },
  specs(d) {
    return d.items.filter((i) => i.kind === 'hero').flatMap((h): Quick[] => {
      const equip: Record<string, string> = { class: h.id }
      for (const s of d.items) if ((s.data?.classes as string[] | undefined)?.includes(h.id)) equip[s.kind] = s.id
      const category = MOVES.find((m) => m === h.type?.toLowerCase())
      return category ? [{ title: `${h.name}: own kit`, category, objective: 'atk', equip, summary: `${h.name} with the last skill they learn for each slot.`, when: 'You use this hero without inheriting skills from others.', avoid: 'You have inherited skills that replace parts of this kit.', adapt: 'Replace one slot at a time with a skill inherited from another hero.' }] : []
    })
  },
}
