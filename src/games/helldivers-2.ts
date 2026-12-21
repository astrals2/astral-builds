import type { CalcStep, GameAdapter, Issue } from '@/core/types'

export const helldivers2: GameAdapter = {
  slug: 'helldivers-2', adapterVersion: '1.0.0',
  slots: [
    { id: 'primary', label: 'Primary', kinds: ['primary'], group: 'Weapons', required: true }, { id: 'secondary', label: 'Secondary', kinds: ['secondary'], group: 'Weapons' },
    { id: 'grenade', label: 'Throwable', kinds: ['grenade'], group: 'Weapons' }, { id: 'armor', label: 'Armour', kinds: ['armor'], group: 'Equipment' }, { id: 'booster', label: 'Booster', kinds: ['booster'], group: 'Equipment' },
  ],
  inputs: [{ id: 'target_health', label: 'Target health', group: 'target', type: 'number', default: 500, min: 1, max: 50000, help: 'Unarmoured health pool to deplete.' }],
  metrics: [
    ...(['primary', 'secondary'] as const).flatMap((k) => {
      const name = k === 'primary' ? 'Primary' : 'Secondary'
      return [
        { id: `${k}_dps`, label: `${name} DPS while firing`, format: 'number' as const, group: 'offence' as const, higherIsBetter: true, provenance: 'estimated' as const, objective: true, digits: 0, formula: 'dps' },
        { id: `${k}_magazine`, label: `${name} damage per magazine`, format: 'number' as const, group: 'offence' as const, higherIsBetter: true, provenance: 'calculated' as const, objective: true, digits: 0, formula: 'magazine' },
        { id: `${k}_shots`, label: `${name} shots to deplete target`, format: 'number' as const, group: 'offence' as const, higherIsBetter: false, provenance: 'estimated' as const, digits: 0, formula: 'shots' },
      ]
    }),
    { id: 'armor_rating', label: 'Armour rating', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'unverified', objective: true, digits: 0 },
    { id: 'speed', label: 'Speed', format: 'number', group: 'utility', higherIsBetter: true, provenance: 'unverified', objective: true, digits: 0 },
    { id: 'stamina_regen', label: 'Stamina regeneration', format: 'number', group: 'utility', higherIsBetter: true, provenance: 'unverified', objective: true, digits: 0 },
  ],
  formulas: [
    { id: 'dps', name: 'DPS while firing', expression: 'DPS = Damage × RoundsPerMinute ÷ 60', provenance: 'estimated', sourceUrl: 'https://github.com/helldivers-2/json', variables: [{ symbol: 'Damage', meaning: 'Listed damage per shot, before armour' }], notes: 'Wrong for charge-up and single-shot weapons, whose listed fire rate is not a real cadence.' },
    { id: 'magazine', name: 'Damage per magazine', expression: 'Magazine = Damage × Capacity', provenance: 'calculated', sourceUrl: 'https://github.com/helldivers-2/json', variables: [{ symbol: 'Capacity', meaning: 'Rounds before reloading' }] },
    { id: 'shots', name: 'Shots to deplete', expression: 'Shots = ⌈Health ÷ Damage⌉', provenance: 'estimated', sourceUrl: 'https://github.com/helldivers-2/json', variables: [{ symbol: 'Health', meaning: 'Value you entered' }], notes: 'Ignores armour penetration and weak points.' },
  ],
  categories: [{ id: 'terminids', label: 'Terminids' }, { id: 'automatons', label: 'Automatons' }, { id: 'illuminate', label: 'Illuminate' }, { id: 'light', label: 'Light armour' }, { id: 'heavy', label: 'Heavy armour' }],
  kinds: { primary: 'Primaries', secondary: 'Secondaries', grenade: 'Throwables', armor: 'Armour', booster: 'Boosters' },
  statLabels: { damage: 'Damage', capacity: 'Capacity', recoil: 'Recoil', fire_rate: 'Rounds per minute', penetration: 'Penetration', outer_radius: 'Outer radius (m)', fuse_time: 'Fuse (s)', armor_rating: 'Armour rating', speed: 'Speed', stamina_regen: 'Stamina regeneration' },
  limitations: ['The only openly licensed dataset stopped changing on 2025-02-07. Current in-game values differ.', 'Stratagems are absent from that dataset, so loadouts here are incomplete.', 'Armour penetration, weak points and enemy factions are not modelled.'],
  validate(ctx) {
    const issues: Issue[] = [{ level: 'warning', message: 'Values date from 2025-02-07 and predate later balance patches.' }]
    if ((ctx.equipped.primary?.stats.fire_rate ?? 0) >= 1000 && (ctx.equipped.primary?.stats.capacity ?? 0) < 20) issues.push({ level: 'warning', slot: 'primary', message: 'This weapon does not fire continuously, so its DPS is not meaningful.' })
    return issues
  },
  calculate(ctx) {
    const metrics: Record<string, number | null> = Object.fromEntries(helldivers2.metrics.map((m) => [m.id, null])), steps: CalcStep[] = []
    for (const k of ['primary', 'secondary']) {
      const s = ctx.equipped[k]?.stats
      if (!s?.damage) continue
      if (s.fire_rate) { metrics[`${k}_dps`] = (s.damage * s.fire_rate) / 60; steps.push({ label: `${k} rounds per second`, value: s.fire_rate / 60 }) }
      if (s.capacity) metrics[`${k}_magazine`] = s.damage * s.capacity
      metrics[`${k}_shots`] = Math.ceil(Number(ctx.config.inputs.target_health) / s.damage)
      steps.push({ label: `${k} damage per shot`, value: s.damage })
    }
    for (const k of ['armor_rating', 'speed', 'stamina_regen']) metrics[k] = ctx.equipped.armor?.stats[k] ?? null
    return { metrics, steps }
  },
}
