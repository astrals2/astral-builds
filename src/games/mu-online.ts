import type { CalcContext } from '@/core/types'
import { statGame } from './shared/stat-game'

const URL = 'https://github.com/MUnique/OpenMU'
const SLOTS = [['weapon', 'Weapon'], ['shield', 'Shield'], ['helm', 'Helm'], ['armor', 'Armor'], ['pants', 'Pants'], ['gloves', 'Gloves'], ['boots', 'Boots']] as const
const wide = (ctx: CalcContext) => !!ctx.equipped.weapon?.data?.wide

export const muOnline = statGame({
  slug: 'mu-online', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [{ id: 'class', label: 'Class', kinds: ['class'], group: 'Class', required: true }, ...SLOTS.map(([id, label]) => ({ id, label, kinds: [id], group: label }))],
  kinds: { class: 'Classes', weapon: 'Weapons', shield: 'Shields', helm: 'Helms', armor: 'Armors', pants: 'Pants', gloves: 'Gloves', boots: 'Boots' },
  categories: [{ id: 'statistic', label: 'Best by statistic' }],
  stats: [
    { id: 'damage_max', label: 'Maximum damage', group: 'offence' },
    { id: 'damage_min', label: 'Minimum damage', group: 'offence' },
    { id: 'attack_speed', label: 'Attack speed', group: 'offence' },
    { id: 'magic_power', label: 'Magic power', group: 'offence' },
    { id: 'defense', label: 'Defense', group: 'defence' },
    { id: 'defense_rate', label: 'Defense rate', group: 'defence' },
  ],
  fits: (ctx, slot, item) => slot.id === 'shield' ? !wide(ctx) : slot.id === 'weapon' ? !(item.data?.wide && ctx.equipped.shield) : true,
  refusal: () => 'A shield is only combined with a weapon one inventory column wide.',
  limitations: [
    'Numbers are the base values of Season 6 items in the OpenMU server emulator, not of the official game files.',
    'Item levels, excellent, ancient, socket and Harmony options, set bonuses, wings, jewelry and pets are not counted.',
    'Level and attribute requirements are not checked.',
    'Skills, character attributes and damage against targets are not calculated.',
    'A shield is only combined with a weapon one inventory column wide, which also leaves out some pairs the game allows.',
  ],
})
