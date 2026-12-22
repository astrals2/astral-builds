import type { CalcContext } from '@/core/types'
import { statGame, type Totals } from './shared/stat-game'

const URL = 'https://github.com/gorewood/arcane-optimizer', PIECES: [string, string, string, number][] = [['chestplate', 'Chestplate', 'chestplate', 4], ['leggings', 'Leggings', 'leggings', 4], ...[1, 2, 3].map((n): [string, string, string, number] => [`accessory-${n}`, `Accessory ${n}`, 'accessory', 6])]
/** What an Atlantean piece gives, in the order the game looks for a free one. */
const ATLANTEAN: [string, number][] = [['power', 13], ['defense', 116], ['size', 38], ['dexterity', 38], ['range', 38], ['haste', 38]]
const pieceOf = (slot: string) => PIECES.find(([id]) => slot === id || slot.startsWith(`${id}-`))?.[0]
const sockets = (ctx: CalcContext, piece: string) => Number(ctx.equipped[piece]?.data?.sockets ?? 0) + (ctx.equipped[piece] && ctx.equipped[`${piece}-modifier`]?.data?.socket ? 1 : 0)

export const arcaneOdyssey = statGame({
  slug: 'arcane-odyssey', adapterVersion: '1.0.0', sourceUrl: URL, classSlot: 'magic',
  slots: [{ id: 'magic', label: 'Magic', kinds: ['magic'], group: 'Character' }, ...PIECES.flatMap(([id, label, kind, gems]) => [{ id, label, kinds: [kind], group: label }, { id: `${id}-enchantment`, label: `${label}: enchantment`, kinds: ['enchantment'], group: label }, { id: `${id}-modifier`, label: `${label}: modifier`, kinds: ['modifier'], group: label }, ...Array.from({ length: gems }, (_, i) => ({ id: `${id}-gem-${i + 1}`, label: `${label}: gem ${i + 1}`, kinds: ['gem'], group: label }))])],
  kinds: { magic: 'Magics', chestplate: 'Chestplates', leggings: 'Leggings', accessory: 'Accessories', enchantment: 'Enchantments', modifier: 'Modifiers', gem: 'Gems' },
  categories: [{ id: 'offence', label: 'Damage' }, { id: 'balanced', label: 'Balanced' }, { id: 'tank', label: 'Defence' }, { id: 'utility', label: 'Utility' }],
  limitations: ['The totals are the numbers on the equipment. How the game turns power, size or haste into damage is not in the source.', 'Stat points, weapons, spells, fighting styles and food are not included.', 'The source covers equipment at level 170 and was written by hand, so new or changed items may be missing.', 'More than 1 insanity after warding, or more than 2 drawback, is shown as a warning.'],
  stats: [...([['power', 'Power', 'offence'], ['defense', 'Defence', 'defence'], ['size', 'Size', 'offence'], ['dexterity', 'Dexterity', 'offence'], ['range', 'Range', 'utility'], ['haste', 'Haste', 'utility'], ['regeneration', 'Regeneration', 'defence'], ['resistance', 'Resistance', 'defence'], ['pierce', 'Pierce', 'offence']] as const).map(([id, label, group]) => ({ id, label, group, digits: 0 })), { id: 'insanity', label: 'Insanity after warding', group: 'utility', lowerIsBetter: true, digits: 0, objective: false }, { id: 'drawback', label: 'Drawback', group: 'utility', lowerIsBetter: true, digits: 0, objective: false }],
  read(item, ctx, slot): Totals {
    if (!item.data?.atlantean || item.kind !== 'modifier') return item.stats
    const piece = pieceOf(slot)!
    if (!ctx.equipped[piece]) return {}
    const has = (stat: string) => Object.entries(ctx.equipped).some(([id, i]) => (id === piece || id.startsWith(`${piece}-`)) && id !== slot && !!i.stats[stat]), bonus = ATLANTEAN.find(([stat]) => !has(stat))
    return { ...item.stats, ...(bonus && { [bonus[0]]: bonus[1] }) }
  },
  derive: (t) => ({ insanity: Math.max(0, (t.insanity ?? 0) - (t.warding ?? 0)) }),
  fits(ctx, slot, item) {
    const piece = pieceOf(slot.id)
    if (!piece || piece === slot.id) return true
    const on = ctx.equipped[piece]
    if (!on) return false
    if (item.kind === 'gem') return Number(slot.id.split('-').at(-1)) <= sockets(ctx, piece)
    if (item.kind !== 'modifier') return true
    if (item.data?.atlantean) return !ctx.equipped[`${piece}-enchantment`]?.data?.clash
    return !on.data?.atlantean
  },
  refusal(ctx, slot, item) {
    const on = ctx.equipped[pieceOf(slot.id)!]
    return !on ? 'Choose the piece first.' : item.kind === 'gem' ? `${on.name} has no socket for this gem.` : item.data?.atlantean ? 'The enchantment of this piece removes the Atlantean modifier.' : `${on.name} is only found as Atlantean.`
  },
  rules: (_c, t) => [...(Math.max(0, (t.insanity ?? 0) - (t.warding ?? 0)) > 1 ? [{ level: 'warning' as const, message: 'More than 1 insanity after warding causes hallucinations.' }] : []), ...((t.drawback ?? 0) > 2 ? [{ level: 'warning' as const, message: 'With more than 2 drawback your attacks hurt you.' }] : [])],
})
