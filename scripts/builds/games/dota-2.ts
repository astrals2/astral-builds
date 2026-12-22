import type { GameBuilds } from '.'

export const dota2: GameBuilds = {
  specs: (d) => d.items.filter((i) => i.kind === 'hero').flatMap((h) => {
    const has = (r: string) => h.tags.includes(r), category = ['Carry', 'Support', 'Nuker', 'Durable', 'Initiator'].find(has)?.toLowerCase() ?? 'other', base = { category, equip: { hero: h.id }, avoid: 'Reading it as a buy order, or buying it whatever the enemy team is. Active items are judged by their stats only.' }
    const spells = has('Nuker') || has('Support') || h.type === 'Intelligence'
    return [
      { ...base, title: `${h.name}: attack damage`, objective: 'attack_dps', summary: 'Six items for the most attack damage per second at level 25 on a target with 15 armour.', when: 'Playing the hero around normal attacks, late in the game.' },
      { ...base, title: `${h.name}: durable`, objective: 'ehp', summary: 'Six items for the most effective health against mixed damage at level 25.', when: 'You start fights or have to survive them.' },
      ...(spells ? [{ ...base, title: `${h.name}: spells`, objective: 'spell_amp', summary: 'Items that amplify spells, then the largest mana pool.', when: 'Most of the hero’s damage comes from abilities.' }] : []),
    ]
  }),
  fill: [['mana', 'Raises maximum mana'], ['ehp', 'Raises effective health']],
}
