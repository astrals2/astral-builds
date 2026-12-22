import type { GameBuilds } from '.'

export const mobileLegends: GameBuilds = {
  specs: (d) => d.items.filter((i) => i.kind === 'hero').flatMap((h) => {
    const cls = ['assassin', 'fighter', 'mage', 'marksman', 'support', 'tank'].find((c) => h.type!.toLowerCase().includes(c)) ?? 'fighter', magic = h.data!.leaning === 'magic'
    const base = { category: cls, equip: { hero: h.id }, avoid: 'Relying on critical hits: critical chance is not in the source, so those items are undervalued here.' }
    return [
      magic ? { ...base, title: `${h.name}: magic damage`, objective: 'magic_after', summary: 'Six pieces for the most magic power left after 100 defence.', when: 'The hero’s skills scale with magic power.' }
        : cls === 'marksman' ? { ...base, title: `${h.name}: basic attacks`, objective: 'attack_rating', summary: 'Six pieces for the most physical attack after 100 defence, multiplied by attack speed.', when: 'The hero fights with basic attacks.' }
          : { ...base, title: `${h.name}: physical damage`, objective: 'physical_power', summary: 'Six pieces for the most physical attack left after 100 defence.', when: 'The hero’s skills scale with physical attack.' },
      { ...base, title: `${h.name}: durable`, objective: 'durability', summary: 'Six pieces for the most effective HP against mixed damage.', when: 'You start fights or protect the team.', avoid: 'Being the only source of damage in your team.' },
    ]
  }),
}
