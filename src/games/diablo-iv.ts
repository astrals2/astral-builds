import { numbered } from './shared/stat-game'
import { themeGame } from './shared/theme'

const URL = 'https://github.com/josdemmers/Diablo4Companion', WORN: [string, string][] = [['helm', 'Helm'], ['chest', 'Chest'], ['gloves', 'Gloves'], ['pants', 'Pants'], ['boots', 'Boots'], ['amulet', 'Amulet']]
/** How many weapons a class carries. The others carry one, or one with an off-hand item. */
const WEAPONS: Record<string, number> = { 'class-barbarian': 4, 'class-rogue': 3 }
const place = (slot: string) => slot.replace(/-\d$/, '')

export const diablo4 = themeGame({
  slug: 'diablo-iv', adapterVersion: '1.0.0', sourceUrl: URL, numbers: false,
  slots: [...WORN.map(([id, label]) => ({ id, label, kinds: [id, 'aspect'], group: 'Equipment' })), ...numbered('ring', 'Ring', 2, ['ring', 'aspect'], 'Equipment'), ...numbered('weapon', 'Weapon', 4, ['weapon', 'aspect'], 'Weapons'), { id: 'offhand', label: 'Off hand', kinds: ['offhand', 'aspect'], group: 'Weapons' }],
  kinds: { ...Object.fromEntries(WORN), ring: 'Rings', weapon: 'Weapons', offhand: 'Off-hand items', aspect: 'Aspects' },
  categories: [{ id: 'skill', label: 'Main skill' }],
  limitations: ['The source leaves out the numbers of each power, so there is no damage here: only how many powers name the skill or raise damage.', 'Two powers count the same even when one is much stronger.', 'Affixes, tempering, gems, runes, paragon boards, glyphs and skill points are not included.', 'Which weapon types a class can hold is only checked for items the game reserves for a class.'],
  fits(ctx, slot, item) {
    const cls = ctx.equipped.class?.id ?? '', where = place(slot.id), many = WEAPONS[cls]
    if (item.kind === 'aspect' && !(item.data!.slots as string[]).includes(where)) return false
    if (where === 'weapon' && Number(slot.id.at(-1)) > (many ?? 1)) return false
    return slot.id !== 'offhand' || (!many && !ctx.equipped['weapon-1']?.data?.two)
  },
  refusal: (ctx, slot, item) => (item.kind === 'aspect' && !(item.data!.slots as string[]).includes(place(slot.id)) ? `${item.name} does not go on this item.` : `${ctx.equipped.class?.name ?? 'This class'} has no room for ${item.name} here.`),
})
