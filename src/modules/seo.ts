import type { GameAdapter, GameItem } from '@/core/types'
import { archetypeOf } from '@/games/presentation'
import type { Key, T } from '@/lib/i18n'

/** Titles and descriptions of every page come from here and from the data, so a new game or build needs no text of its own. */

const NOUN = { arsenal: 'Builds & Mods', champion: 'Builds & Items', paperdoll: 'Builds & Gear', party: 'Builds & Gear', loadout: 'Builds & Loadouts', deck: 'Decks & Builds', generic: 'Builds' } as const satisfies Record<string, Key>
/** What players of this kind of game call a setup. A game with one or two slots has no gear worth naming. */
export const buildNoun = (a: GameAdapter): Key => ('move' in a.kinds ? 'Builds & Movesets' : a.slots.length <= 2 ? 'Builds' : NOUN[archetypeOf(a.slug)])

export const joinNames = (t: T, names: string[]) => {
  if (names.length < 2) return names[0] ?? ''
  return t('{list} and {last}', { list: names.slice(0, -1).join(', '), last: names.at(-1)! })
}
/** Cuts between words. A search result shows about 160 characters. */
export function clip(text: string, max = 160): string {
  const s = text.replace(/\s+/g, ' ').trim()
  if (s.length <= max) return s
  const whole = s[max] === ' ' ? s.slice(0, max) : s.slice(0, s.lastIndexOf(' ', max)), cut = whole.replace(/[\s,;:·–—-]+$/, '')
  return /[.!?]$/.test(cut) ? cut : `${cut}…`
}

export const homeTitle = (t: T) => `Astral Builds — ${t('Game Builds, Loadouts & Guides')}`
export const gameTitle = (t: T, game: string, noun: Key) => t('{name} {noun}', { name: game, noun: t(noun) })
/** `noun` is null when no build is about the item: then the title offers only what the page has. */
export function itemTitle(t: T, item: Pick<GameItem, 'name' | 'stats' | 'effects'>, game: string, noun: Key | null): string {
  const { name } = item, stats = Object.keys(item.stats).length > 0, effects = item.effects.length > 0
  return `${noun ? t('{name} {noun}', { name, noun: t(noun) }) : stats && effects ? t('{name} Stats & Effects', { name }) : stats ? t('{name} Stats', { name }) : effects ? t('{name} Effects', { name }) : name} — ${game}`
}

export const gameDescription = (t: T, game: string, builds: number, names: string[]) => clip(builds
  ? `${names.length ? t('{n} {game} builds: {names}.', { n: t.num(builds), game, names: joinNames(t, names) }) : t('{n} {game} builds.', { n: t.num(builds), game })} ${t('See every item, the maths behind the numbers and where the data came from.')}`
  : t('{game} builds, simulator, optimizer and item data, with sources.', { game }), 200)
export const hubDescription = (t: T, label: string, game: string, builds: number, titles: string[]) => clip(
  `${t('{n} {label} builds for {game}: {names}.', { n: t.num(builds), label, game, names: titles.join('; ') })}`, 200)
export const subjectDescription = (t: T, name: string, game: string, builds: number, uses: string[]) => clip(
  `${builds === 1 ? t('1 {name} build for {game}.', { name, game }) : t('{n} {name} builds for {game}.', { n: t.num(builds), name, game })} ${uses.length ? `${t('Uses {names}.', { names: joinNames(t, uses) })} ` : ''}${t('See every item, the maths behind the numbers and where the data came from.')}`, 200)
export function itemDescription(t: T, item: GameItem, game: string, a: GameAdapter | null | undefined): string {
  const stats = Object.entries(item.stats).slice(0, 5).map(([k, v]) => `${t.any(a?.statLabels[k] ?? k)} ${t.num(v, 2)}`)
  return clip([`${item.name} (${[game, item.type].filter(Boolean).join(', ')}).`, item.description, item.effects.join('. '), stats.length && `${stats.join(', ')}.`].filter(Boolean).join(' '), 200)
}
/** The items make each description different even when two builds share a summary. */
export const buildDescription = (t: T, b: { summary: string; title: string }, game: string, uses: string[]) => clip(
  [b.summary || `${b.title}, ${game}.`, uses.length && t('Uses {names}.', { names: joinNames(t, uses) })].filter(Boolean).join(' '), 200)

