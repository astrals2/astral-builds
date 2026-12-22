import { key, type Source } from '../lib'

/** Rune sets: swarfarm's picture of each set's name, one file per set. */
const SETS = new Set(['energy', 'guard', 'swift', 'blade', 'rage', 'focus', 'endure', 'fatal', 'despair', 'violent', 'nemesis', 'will', 'shield', 'revenge', 'destroy', 'fight', 'determination', 'enhance', 'accuracy', 'tolerance', 'intangible'])
const runes = 'https://swarfarm.com/static/herders/images/runes'
/** A rune of a given slot shows that slot's rune shape. */
const SLOTS: Record<string, string> = { 'rune-two': '2', 'rune-four': '4', 'rune-six': '6' }

export default (async () => (item) => {
  if (SLOTS[item.kind]) return `${runes}/rune${SLOTS[item.kind]}.png`
  const name = key(item.name)
  return (item.kind === 'big-set' || item.kind === 'small-set') && SETS.has(name) ? `${runes}/${name}.png` : undefined
}) satisfies Source
