import type { GameBuilds, Quick } from '.'

export const arknights: GameBuilds = {
  // One build for each skill an operator can bring: there is nothing to search for.
  plan: {
    search: (_w, start) => ({ config: start, feasible: true, exhaustive: false, evaluations: 0 }),
    together: (w, config) => ({ config, reasons: Object.fromEntries(Object.keys(w.spec.equip).map((slot) => [slot, slot === 'class' ? 'The operator of this build' : slot === 'skill' ? 'The skill this build is about' : 'The module of this operator that adds the most attack'])) }),
  },
  specs(d) {
    const of = (kind: string, id: string) => d.items.filter((i) => i.kind === kind && (i.data?.classes as string[] | undefined)?.includes(id))
    return d.items.filter((i) => i.kind === 'operator').flatMap((o): Quick[] => {
      const best = of('module', o.id).sort((a, b) => (b.stats.atk ?? 0) - (a.stats.atk ?? 0))[0]
      return of('skill', o.id).map((s) => ({
        title: `${o.name}: ${s.name}`, category: o.type!.toLowerCase(), objective: 'atk_per_second',
        equip: { class: o.id, skill: s.id, ...(best && { module: best.id }) },
        summary: `${o.name} fully raised, bringing ${s.name}.`, when: `You have chosen ${s.name} and want the operator’s maximum numbers.`,
        avoid: 'You need a squad or a stage strategy: this covers one operator.', adapt: 'Change the skill for the stage, and the module if you have another.',
      }))
    })
  },
}
