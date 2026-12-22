import type { GameItem } from '@/core/types'
import { statGame, type StatDef } from './shared/stat-game'

const URL = 'https://demonssouls.wikidot.com/weapons'
const NEEDS: [string, string][] = [['str', 'Strength'], ['dex', 'Dexterity'], ['magic', 'Magic'], ['faith', 'Faith']]
const stat = (id: string, label: string, group: StatDef['group']): StatDef => ({ id, label, group })
const short = (who: GameItem | undefined, item: GameItem) => {
  const need = item.data?.required as Record<string, number> | undefined
  return who && need ? NEEDS.find(([k]) => (who.stats[k] ?? 0) < (need[k] ?? 0)) : undefined
}

export const demonsSouls = statGame({
  slug: 'demons-souls', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [
    { id: 'class', label: 'Class', kinds: ['class'], group: 'Class' },
    { id: 'weapon', label: 'Weapon', kinds: ['weapon'], group: 'Weapons' },
    { id: 'shield', label: 'Shield', kinds: ['shield'], group: 'Weapons' },
    ...[['head', 'Head'], ['chest', 'Chest'], ['arms', 'Arms'], ['legs', 'Legs']].map(([id, label]) => ({ id: id!, label: label!, kinds: [id!], group: 'Armour' })),
  ],
  kinds: { class: 'Classes', weapon: 'Weapons', shield: 'Shields', head: 'Head', chest: 'Chest', arms: 'Arms', legs: 'Legs' },
  categories: [{ id: 'weapon', label: 'Weapons' }, { id: 'class', label: 'Starting classes' }, { id: 'armour', label: 'Armour' }],
  limitations: [
    'Damage is the printed base value before upgrades. Bonuses from your attributes, critical hits, bleed, poison and upgrade paths are not calculated.',
    'With a class chosen, requirements are checked against its starting attributes, one-handed. Holding a weapon in both hands lowers the Strength needed.',
    'Catalysts, talismans, rings, spells, miracles, ammunition and equip burden are not included.',
    'Defence from your level is not included.',
    'Some armour is for male or female characters only.',
    'Figures are for the 2009 PlayStation 3 game, not the 2020 remake.',
  ],
  stats: [
    stat('physical_attack', 'Physical damage', 'offence'), stat('magic_attack', 'Magic damage', 'offence'), stat('fire_attack', 'Fire damage', 'offence'),
    stat('guard_physical', 'Shield physical block %', 'defence'), stat('guard_magic', 'Shield magic block %', 'defence'), stat('guard_fire', 'Shield fire block %', 'defence'), stat('guard_break', 'Guard break reduction', 'defence'),
    stat('physical_defence', 'Physical defence', 'defence'), stat('magic_defence', 'Magic defence', 'defence'), stat('fire_defence', 'Fire defence', 'defence'),
    stat('bleed', 'Bleed resistance', 'defence'), stat('poison', 'Poison resistance', 'defence'), stat('plague', 'Plague resistance', 'defence'),
    { id: 'weight', label: 'Weight', group: 'utility', lowerIsBetter: true, objective: false },
  ],
  // The class gives the attributes that requirements are checked against; it adds nothing to the totals.
  read: (item) => (item.kind === 'class' ? {} : item.stats),
  fits: (ctx, slot, item) => {
    if (short(ctx.equipped.class, item)) return false
    if (slot.id === 'shield' && ctx.equipped.weapon?.data?.twoHanded) return false
    if (slot.id === 'weapon' && item.data?.twoHanded && ctx.equipped.shield) return false
    const only = item.data?.only
    return !only || Object.entries(ctx.equipped).every(([id, other]) => id === slot.id || !other?.data?.only || other.data.only === only)
  },
  refusal: (ctx, slot, item) => {
    const need = short(ctx.equipped.class, item)
    if (need) return `${item.name} needs ${(item.data!.required as Record<string, number>)[need[0]]} ${need[1]}, more than the ${ctx.equipped.class!.name} starts with.`
    if (item.data?.only) return `${item.name} cannot be worn with armour for the other body type.`
    return `${slot.id === 'shield' ? ctx.equipped.weapon?.name : item.name} takes both hands.`
  },
})
