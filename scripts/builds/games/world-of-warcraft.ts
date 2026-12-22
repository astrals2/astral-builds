import type { GameBuilds, Quick } from '.'

export const worldOfWarcraft: GameBuilds = {
  origin: 'Published by SimulationCraft, not play-tested.',
  // Each published profile is one build: there is nothing to search for.
  plan: {
    search: (_w, start) => ({ config: start, feasible: true, exhaustive: false, evaluations: 0 }),
    together: (w, config) => ({ config, reasons: Object.fromEntries(Object.keys(w.spec.equip).map((slot) => [slot, slot === 'class' ? 'The specialisation of this profile' : 'Listed in the SimulationCraft profile'])) }),
  },
  specs: (d) => d.items.filter((i) => i.kind === 'profile').map((p): Quick => ({
    title: p.name, category: p.type!.toLowerCase().replace(' ', '-'), objective: 'pieces',
    // An empty slot of the profile stays empty: nothing is added to what was published.
    equip: { class: p.id, ...(p.data!.gear as Record<string, string>) }, pool: () => false,
    summary: `SimulationCraft’s default raid profile for ${p.name}.`, when: 'You want a reference set of gear and talents for raiding this specialisation.',
    avoid: 'You do not have this tier’s gear, or you play dungeons or player versus player: the profile is made for raid simulation.',
    adapt: 'Simulate your own character before replacing pieces: the best choice depends on what you own.',
  })),
}
