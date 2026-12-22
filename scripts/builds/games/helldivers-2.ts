import type { GameItem } from '../../../src/core/types'
import type { GameBuilds, Quick } from '.'

const LIMITS = [{ metric: 'support_weapons', max: 1 }, { metric: 'backpacks', max: 1 }], STRATAGEMS = [1, 2, 3, 4].map((n) => `stratagem-${n}`), GEAR = ['secondary', 'grenade', 'armor', 'booster', ...STRATAGEMS]
const NAME: Record<string, [string, string]> = {
  fire: ['fire', 'You want to block paths and burn groups.'], gas: ['gas', 'You want to blind and slow groups.'], stun: ['stun and slow', 'Fast enemies reach your team too often.'], explosive: ['explosions', 'You destroy nests, factories and groups.'], electric: ['electricity', 'You fight close to many weak enemies.'], stealth: ['stealth', 'You take objectives without a fight.'], melee: ['melee', 'You fight hand to hand.'], sidearm: ['sidearm and shield', 'You fight with one hand and block with the other.'], recoil: ['recoil and handling', 'Your weapon kicks too much.'], ammo: ['reload and ammunition', 'You run dry in long fights.'],
  sentries: ['sentries', 'You defend one place.'], mobility: ['mobility', 'You run between objectives.'], grenades: ['throwables', 'You throw more than you shoot.'], survival: ['survival', 'You die too often.'], heavy: ['heavy armour', 'Your team needs an answer to tanks and other large enemies.'], crowds: ['crowds', 'Your team drowns in small enemies.'],
}
/** The theme each weapon points to. Read from its traits; where they say nothing, from its class and recoil. The last step is our choice. */
function themeOf(i: GameItem): string {
  const t = i.effects.join(' ')
  for (const [re, theme] of [[/Incendiary/, 'fire'], [/Caustic|Stimulative/, 'gas'], [/Stun/, 'stun'], [/Suppressed/, 'stealth'], [/Explosive/, 'explosive']] as const) if (re.test(t)) return /Stimulative/.test(t) ? 'survival' : theme
  if (i.type === 'Melee') return 'melee'
  if (i.kind === 'secondary') return 'sidearm'
  if (/ARC-/.test(i.name)) return 'electric'
  if (i.type === 'Shotgun') return 'crowds'
  if (i.type === 'Submachine Gun') return 'sidearm'
  if ((i.stats.recoil ?? 0) >= 25) return 'recoil'
  return i.stats.capacity == null || /Heat/.test(t) ? 'mobility' : 'ammo'
}
const avoid = 'Reading it as a damage ranking: the source has no damage for stratagems.', adapt = 'Change stratagems to suit the enemy, but keep one answer to heavy armour.'
export const helldivers2: GameBuilds = {
  specs(d) {
    const of = (kind: string) => d.items.filter((i) => i.kind === kind), dps = (i: GameItem) => ((i.stats.capacity ?? 0) < 6 || ((i.stats.fire_rate ?? 0) >= 1000 && i.stats.capacity! < 20) ? 0 : (i.stats.damage ?? 0) * (i.stats.fire_rate ?? 0)), best = of('primary').sort((a, b) => dps(b) - dps(a))
    const themed = (i: GameItem, theme: string, category: string, equip: Record<string, string>): Quick => ({ title: `${i.name}: ${NAME[theme]![0]}`, category, objective: 'focus_matches', equip, inputs: { focus: theme }, slots: GEAR, limits: LIMITS, summary: `Weapons, armour, stratagems and booster that go with ${i.name} around one theme: ${NAME[theme]![0]}.`, when: NAME[theme]![1], avoid, adapt })
    return [
      ...of('primary').flatMap((i) => { const equip = { primary: i.id }; return [themed(i, themeOf(i), 'theme', equip), themed(i, 'heavy', 'anti-tank', equip)] }),
      ...of('secondary').map((i) => { const theme = themeOf(i); return themed(i, theme, 'sidearm', { secondary: i.id, primary: (best.find((p) => themeOf(p) === theme) ?? best[0]!).id }) }),
      ...Object.entries(NAME).map(([theme, [name, when]]): Quick => { const p = best.find((x) => themeOf(x) === theme) ?? best[0]!; return { title: `Role: ${name}`, category: 'role', objective: 'focus_matches', equip: { primary: p.id }, inputs: { focus: theme }, slots: GEAR, limits: LIMITS, summary: `A full loadout around one theme: ${name}.`, when, avoid, adapt } }),
    ]
  },
  plan: {
    stages: () => [
      { objective: 'focus_matches', slots: STRATAGEMS, inputs: { focus: 'heavy' }, limits: LIMITS, why: 'Deals with heavily armoured enemies' }, { objective: 'focus_matches', slots: STRATAGEMS, inputs: { focus: 'crowds' }, limits: LIMITS, why: 'Deals with groups' },
      { objective: 'grenade_damage', slots: ['grenade'], why: 'The most damage of any throwable' }, { objective: 'secondary_dps', slots: ['secondary'], why: 'The most damage per second of any sidearm' }, { objective: 'focus_matches', slots: ['armor', 'booster'], inputs: { focus: 'survival' }, why: 'Helps you stay alive' }, { objective: 'armor_rating', slots: ['armor'], why: 'The highest armour rating' },
    ],
    steps: ['Items are matched to a theme by the words in their traits and text.', 'No build carries two support weapons or two backpacks.'],
  },
}
