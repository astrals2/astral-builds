import { numbered } from './shared/stat-game'
import { themeGame } from './shared/theme'

const URL = 'https://github.com/d07RiV/d3planner', WORN: [string, string][] = [['head', 'Head'], ['shoulders', 'Shoulders'], ['torso', 'Torso'], ['hands', 'Hands'], ['wrists', 'Wrists'], ['waist', 'Waist'], ['legs', 'Legs'], ['feet', 'Feet'], ['amulet', 'Amulet']]
const CUBE: Record<string, [string, string[]]> = { 'cube-weapon': ["Kanai's Cube: weapon", ['weapon', 'offhand']], 'cube-armor': ["Kanai's Cube: armour", ['head', 'shoulders', 'torso', 'hands', 'wrists', 'waist', 'legs', 'feet']], 'cube-jewelry': ["Kanai's Cube: jewellery", ['amulet', 'ring']] }

export const diablo3 = themeGame({
  slug: 'diablo-iii', adapterVersion: '1.0.0', sourceUrl: URL, numbers: true, powerOnly: Object.keys(CUBE),
  slots: [...WORN.map(([id, label]) => ({ id, label, kinds: [id], group: 'Equipment' })), ...numbered('ring', 'Ring', 2, ['ring'], 'Equipment'), { id: 'main-hand', label: 'Main hand', kinds: ['weapon'], group: 'Equipment' }, { id: 'off-hand', label: 'Off hand', kinds: ['offhand', 'weapon'], group: 'Equipment' }, ...Object.entries(CUBE).map(([id, [label, kinds]]) => ({ id, label, kinds, group: "Kanai's Cube" })), ...numbered('gem', 'Legendary gem', 3, ['gem'], 'Gems')],
  kinds: { ...Object.fromEntries(WORN), ring: 'Rings', weapon: 'Weapons', offhand: 'Off-hand items', gem: 'Legendary gems' },
  categories: [{ id: 'skill', label: 'Main skill' }],
  limitations: ['Only damage bonuses written in the powers of items, sets and legendary gems are counted. Attributes, critical hits, attack speed, passives and paragon points are not.', 'A bonus that depends on a condition or on stacks counts as met, with one stack. Bonuses for one element, for pets and for Thorns are left out.', 'The data stops at an older patch, so newer sets and changed items may differ in the game.'],
  fits(ctx, slot, item) {
    const cls = ctx.equipped.class?.id
    if (slot.id.startsWith('cube-')) return !!item.data?.power && !item.data?.set
    if (slot.id !== 'off-hand') return true
    if (item.kind === 'weapon') return ['class-barbarian', 'class-monk', 'class-demonhunter'].includes(cls ?? '') && !item.data?.two && !ctx.equipped['main-hand']?.data?.two && (cls === 'class-demonhunter') === (item.type === 'Hand Crossbow')
    return !ctx.equipped['main-hand']?.data?.two
  },
  refusal: (ctx, slot, item) => (slot.id.startsWith('cube-') ? `${item.name} has no power for the cube.` : `${item.name} cannot be held with ${ctx.equipped['main-hand']?.name ?? 'this class'}.`),
})
