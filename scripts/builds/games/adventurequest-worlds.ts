import type { GameBuilds, Quick } from '.'

export const adventureQuestWorlds: GameBuilds = {
  origin: 'Recommended on the AQW Wiki, not play-tested.',
  // The wiki names the enhancement of each class: there is nothing to search for.
  plan: {
    search: (_w, start) => ({ config: start, feasible: true, exhaustive: false, evaluations: 0 }),
    together: (w, config) => ({ config, reasons: Object.fromEntries(Object.keys(w.spec.equip).map((slot) => [slot, slot === 'class' ? 'The class of this build' : 'Recommended on the class page'])) }),
  },
  specs: (d) => d.items.filter((i) => i.kind === 'class').map((c): Quick => ({
    title: `${c.name}: ${c.type} enhancement`, category: c.type!.toLowerCase(), objective: 'skills',
    equip: { class: c.id, ...(c.data!.gear as Record<string, string>) }, pool: () => false,
    summary: `${c.name} with the ${c.type} enhancement. The wiki’s advice reads: ${c.data!.advice as string}.`,
    when: `You have the ${c.name} class and want the enhancement the wiki recommends for it.`,
    avoid: `You do not own ${c.name}, or your weapon’s special effect changes which enhancement suits it.`,
    adapt: 'Read the class page for how to obtain it and for notes on its skills.',
  })),
}
