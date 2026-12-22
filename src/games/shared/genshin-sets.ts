/** The parts of a four-piece artifact set that are a plain number, copied by hand from the set's text. */
export type HitClass = 'normal' | 'charged' | 'plunge' | 'skill' | 'burst'
export interface SetEffect {
  stat: 'atk_pct' | 'def_pct' | 'crit_rate' | 'em' | 'dmg' | 'dmg_from_er' | 'res_shred' | 'reaction'
  value: number
  /**
   * always: no condition. self: met by attacking or by using a skill or burst.
   * other: needs the party, a reaction, a state of the enemy or lost HP.
   */
  when: 'always' | 'self' | 'other'
  /** Counts as "self" when the hit is of this element: it keeps the enemy in the state the set asks for. */
  own?: string
  /** Only for these kinds of hit. */
  hits?: HitClass[]
  /** Only for hits of this element; 'elemental' is anything but physical. */
  element?: string
  weapons?: string[]
  /** The words it comes from. A test checks that the dataset still says this. */
  quote: string
}
const NC: HitClass[] = ['normal', 'charged'], NCP: HitClass[] = ['normal', 'charged', 'plunge'], SB: HitClass[] = ['skill', 'burst']

export const FOUR_PIECE: Record<string, SetEffect[]> = {
  'a-day-carved-from-rising-winds': [{ stat: 'atk_pct', value: 25, when: 'self', quote: 'ATK is increased by 25%' }, { stat: 'crit_rate', value: 20, when: 'other', quote: 'increases the CRIT Rate of the equipping character by 20%' }],
  berserker: [{ stat: 'crit_rate', value: 24, when: 'other', quote: 'CRIT Rate increases by an additional 24%' }],
  'blizzard-strayer': [{ stat: 'crit_rate', value: 20, when: 'other', own: 'cryo', quote: 'affected by Cryo, their CRIT Rate is increased by 20%' }, { stat: 'crit_rate', value: 20, when: 'other', quote: 'CRIT Rate is increased by an additional 20%' }],
  'bloodstained-chivalry': [{ stat: 'dmg', value: 50, when: 'other', hits: ['charged'], quote: 'increases Charged Attack DMG by 50%' }],
  'brave-heart': [{ stat: 'dmg', value: 30, when: 'other', quote: 'Increases DMG by 30%' }],
  'celestial-gift': [{ stat: 'dmg', value: 20, when: 'other', element: 'elemental', quote: 'gain a 20% Elemental DMG Bonus' }],
  'crimson-witch-of-flames': [
    { stat: 'reaction', value: 15, when: 'always', quote: 'Increases Vaporize and Melt DMG by 15%' },
    { stat: 'dmg', value: 7.5, when: 'self', element: 'pyro', quote: 'increases the 2-Piece Set Bonus by 50% of its starting value' },
    { stat: 'dmg', value: 15, when: 'other', element: 'pyro', quote: 'Max 3 stacks' },
  ],
  'deepwood-memories': [{ stat: 'res_shred', value: 30, when: 'self', element: 'dendro', quote: 'Dendro RES will be decreased by 30%' }],
  'desert-pavilion-chronicle': [{ stat: 'dmg', value: 40, when: 'self', hits: NCP, quote: 'Normal, Charged, and Plunging Attack DMG will increase by 40%' }],
  'disenchantment-in-deep-shadow': [{ stat: 'crit_rate', value: 16, when: 'other', quote: "this attack's CRIT Rate is increased by 16%" }],
  'emblem-of-severed-fate': [{ stat: 'dmg_from_er', value: 25, when: 'always', hits: ['burst'], quote: 'Increases Elemental Burst DMG by 25% of Energy Recharge. A maximum of 75%' }],
  'empyrean-sojourn': [{ stat: 'dmg', value: 25, when: 'always', hits: SB, quote: 'Elemental Skill and Elemental Burst DMG by 25%' }],
  'epochal-advent': [{ stat: 'crit_rate', value: 20, when: 'self', element: 'cryo', quote: 'increases the CRIT Rate of their Cryo DMG by 20%' }],
  'finale-of-the-deep-galleries': [{ stat: 'dmg', value: 60, when: 'other', hits: ['normal', 'burst'], quote: 'Normal Attack DMG is increased by 60% and Elemental Burst DMG is increased by 60%' }],
  'fragment-of-harmonic-whimsy': [{ stat: 'dmg', value: 54, when: 'other', quote: 'deals 18% increased DMG for 6s. Max 3 stacks' }],
  'gladiators-finale': [{ stat: 'dmg', value: 35, when: 'always', hits: ['normal'], weapons: ['Sword', 'Claymore', 'Polearm'], quote: 'increases their Normal Attack DMG by 35%' }],
  'golden-troupe': [{ stat: 'dmg', value: 25, when: 'always', hits: ['skill'], quote: 'Increases Elemental Skill DMG by 25%' }, { stat: 'dmg', value: 25, when: 'other', hits: ['skill'], quote: 'Elemental Skill DMG will be further increased by 25%' }],
  'heart-of-depth': [{ stat: 'dmg', value: 30, when: 'self', hits: NC, quote: 'Normal Attack and Charged Attack DMG by 30%' }],
  'heart-of-the-furnace': [{ stat: 'atk_pct', value: 12, when: 'other', quote: 'ATK by 12%' }],
  'husk-of-opulent-dreams': [{ stat: 'def_pct', value: 24, when: 'other', own: 'geo', quote: 'stack up to 4 times, each providing 6% DEF' }, { stat: 'dmg', value: 24, when: 'other', own: 'geo', element: 'geo', quote: '6% Geo DMG Bonus' }],
  instructor: [{ stat: 'em', value: 120, when: 'other', quote: 'Elemental Mastery by 120' }],
  lavawalker: [{ stat: 'dmg', value: 35, when: 'other', own: 'pyro', quote: 'affected by Pyro by 35%' }],
  'long-nights-oath': [{ stat: 'dmg', value: 75, when: 'self', hits: ['plunge'], quote: 'Plunging Attacks deal 15% increased DMG for 6s. Max 5 stacks' }],
  'marechaussee-hunter': [{ stat: 'crit_rate', value: 36, when: 'other', quote: 'CRIT Rate will be increased by 12% for 5s. Max 3 stacks' }],
  'martial-artist': [{ stat: 'dmg', value: 25, when: 'self', hits: NC, quote: 'Normal Attack and Charged Attack DMG by 25%' }],
  'nighttime-whispers-in-the-echoing-woods': [{ stat: 'dmg', value: 20, when: 'self', element: 'geo', quote: 'gain a 20% Geo DMG Bonus' }, { stat: 'dmg', value: 30, when: 'other', element: 'geo', quote: 'the above effect is increased by 150%' }],
  'noblesse-oblige': [{ stat: 'atk_pct', value: 20, when: 'self', quote: 'ATK by 20%' }],
  'nymphs-dream': [{ stat: 'atk_pct', value: 25, when: 'self', quote: 'ATK will be increased by 7%/16%/25%' }, { stat: 'dmg', value: 15, when: 'self', element: 'hydro', quote: 'Hydro DMG Bonus will be increased by 4%/9%/15%' }],
  'obsidian-codex': [{ stat: 'crit_rate', value: 40, when: 'other', quote: 'CRIT Rate increases by 40%' }],
  'pale-flame': [{ stat: 'atk_pct', value: 18, when: 'self', quote: 'ATK is increased by 9% for 7s. This effect stacks up to 2 times' }, { stat: 'dmg', value: 25, when: 'self', element: 'physical', quote: 'the 2-set effect is increased by 100%' }],
  'resolution-of-sojourner': [{ stat: 'crit_rate', value: 30, when: 'always', hits: ['charged'], quote: 'Charged Attack CRIT Rate by 30%' }],
  'retracing-bolide': [{ stat: 'dmg', value: 40, when: 'other', hits: NC, quote: '40% Normal and Charged Attack DMG' }],
  'scarlet-proof': [{ stat: 'crit_rate', value: 16, when: 'other', quote: 'CRIT Rate by 16%' }],
  'scroll-of-the-hero-of-cinder-city': [{ stat: 'dmg', value: 12, when: 'other', element: 'elemental', quote: 'gain a 12% Elemental DMG Bonus' }, { stat: 'dmg', value: 28, when: 'other', element: 'elemental', quote: 'gain an additional 28% Elemental DMG Bonus' }],
  'shimenawas-reminiscence': [{ stat: 'dmg', value: 50, when: 'self', hits: NCP, quote: 'Normal/Charged/Plunging Attack DMG is increased by 50%' }],
  'tenacity-of-the-millelith': [{ stat: 'atk_pct', value: 20, when: 'self', quote: 'the ATK of all nearby party members is increased by 20%' }],
  thundersoother: [{ stat: 'dmg', value: 35, when: 'other', own: 'electro', quote: 'affected by Electro by 35%' }],
  'unfinished-reverie': [{ stat: 'dmg', value: 50, when: 'other', quote: 'DMG dealt increased by 50%' }],
  'vermillion-hereafter': [{ stat: 'atk_pct', value: 8, when: 'self', quote: 'increasing their ATK by 8%' }, { stat: 'atk_pct', value: 40, when: 'other', quote: 'their ATK will further increase by 10%. This further increase can occur this way a maximum of 4 times' }],
  'vourukashas-glow': [{ stat: 'dmg', value: 10, when: 'always', hits: SB, quote: 'Elemental Skill and Elemental Burst DMG will be increased by 10%' }, { stat: 'dmg', value: 40, when: 'other', hits: SB, quote: 'DMG Bonus is increased by 80% for 5s. This effect increase can have 5 stacks' }],
  'wanderers-troupe': [{ stat: 'dmg', value: 35, when: 'always', hits: ['charged'], weapons: ['Catalyst', 'Bow'], quote: 'Increases Charged Attack DMG by 35%' }],
}
