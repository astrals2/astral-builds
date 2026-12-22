import type { GameBuilds } from './games'
import { climb } from './climb'

/** One build for each skill that item powers or set bonuses name. */
export const themeBuilds = (o: { objective: string; summary(skill: string, cls: string): string; avoid: string; least?: number; numbers?: false }): GameBuilds => ({
  specs(d) {
    const powers = [...d.items.flatMap((i) => (i.data?.powers as { s: string[] }[] | undefined) ?? []), ...Object.values((d.aux.sets ?? {}) as Record<string, { powers: Record<string, { s: string[] }[]> }>).flatMap((s) => Object.values(s.powers).flat())]
    return d.items.filter((i) => i.kind === 'skill' && powers.filter((p) => p.s.includes(i.id)).length >= (o.least ?? 1)).map((s) => {
      const id = (s.data!.classes as string[])[0]!, cls = d.items.find((i) => i.id === id)!.name
      return { title: `${cls}: ${s.name}`, category: 'skill', objective: o.objective, equip: { class: id, skill: s.id }, summary: o.summary(s.name, cls), when: `${s.name} is your main skill.`, avoid: o.avoid, adapt: 'Get the set or the powers with the largest bonus first. Then replace one item at a time.' }
    })
  },
  plan: { search: climb({ sets: 10, top: 12, also: o.numbers === false ? ['boosts'] : ['matches', 'set_bonuses'], evaluations: 12_000 }), stages: (w) => { const all = w.adapter.slots.map((s) => s.id); return [{ objective: 'matches', slots: all, why: 'Has a power that names the main skill' }, ...(o.numbers === false ? [{ objective: 'boosts', slots: all, why: 'Raises the damage of any skill' }, { objective: 'guards', slots: all, why: 'Protects you' }] : [{ objective: 'set_bonuses', slots: all, why: 'Wakes up another set bonus' }])] }, steps: [] },
})
