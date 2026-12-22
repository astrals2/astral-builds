import type { GameBuilds } from '.'

const CLASS = (t: string | undefined) => (t ?? 'fighter').toLowerCase()
export const leagueOfLegends: GameBuilds = {
  specs: (d) => d.items.filter((i) => i.kind === 'champion').flatMap((c) => {
    const magic = c.data!.leaning === 'magic', base = { category: CLASS(c.type), equip: { champion: c.id }, avoid: 'Following it item by item without looking at the enemy team, or on a champion whose damage comes from ability scaling.', adapt: 'Set the armour and magic resist of the enemy in the simulator and search again.' }
    return [
      magic ? { ...base, title: `${c.name}: ability power`, objective: 'spell_power', summary: 'Six items for the most ability power left after 70 magic resist, at level 18.', when: 'Building damage on a champion that leans on magic.', focus: 'abilities' }
        : { ...base, title: `${c.name}: basic attacks`, objective: 'attack_dps', summary: 'Six items for the most basic attack damage per second on a target with 100 armour, at level 18.', when: 'Building damage on a champion that leans on attack damage.', focus: 'attacks' },
      { ...base, title: `${c.name}: durable`, objective: 'ehp', summary: 'Six items for the most effective health against mixed damage, at level 18.', when: 'Your team needs somebody who survives the fight.', focus: 'survival' },
    ].map(({ focus, ...q }) => ({ ...q, inputs: { focus } }))
  }),
  fill: [['haste', 'Raises ability haste'], ['focus_matches', 'Its text mentions the theme of this build. How strong the effect is was not measured']],
}
