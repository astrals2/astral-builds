/** Helpers for games whose items describe their power in words. */

const REDUCES = /damage taken|take [\d.]+% (?:less|reduced)|reduced damage|less damage from/i
/** The increase of damage a text promises, in percent. 0 when it promises none that can be read safely. */
export function damageBonus(text: string): number {
  for (const s of text.split(/(?<=[a-z%)])\. /i)) {
    if (REDUCES.test(s) && !/increased damage|more damage/i.test(s)) continue
    const m = /([\d.]+)% (?:increased|more|bonus|additional) damage/i.exec(s) ?? /damage(?! taken| reduction)[^.]{0,90}? (?:is |are )?increased by (?:up to )?(?:an additional )?([\d.]+)%/i.exec(s) ?? /increas(?:e|es|ing)\b[^.]{0,90}?\bdamage\b(?! taken| reduction)[^.]{0,90}? by (?:up to )?(?:an additional )?([\d.]+)%/i.exec(s)
    if (m) return Number(m[1])
  }
  return 0
}
/** Finds which of these names a text uses, singular or plural. A longer name hides a shorter one inside it. */
export function mentions(names: [string, string][]) {
  const byName = new Map(names.map(([id, name]) => [name, id])), esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const all = new RegExp(`(?<![\\w'])(${[...byName.keys()].sort((a, b) => b.length - a.length).map(esc).join('|')})(?:e?s)?(?!\\w)`, 'g')
  return (text: string) => [...new Set([...text.matchAll(all)].map((m) => byName.get(m[1]!)!))]
}
/** What an item says, for the calculator: skills it names (none: it speaks of any skill) and its damage bonus. */
export interface Power { s: string[]; m: number; /** Raises damage by an amount the source does not give. */ b?: 1 }
export function powers(texts: string[], find: (t: string) => string[], skip?: RegExp): Power[] {
  return texts.flatMap((t) => { const s = find(t), m = skip?.test(t) ? 0 : damageBonus(t); return s.length || m ? [{ s, m }] : [] })
}
/** The same for texts whose numbers were replaced by #. */
export function wordPowers(texts: string[], find: (t: string) => string[], skip?: RegExp): Power[] {
  return texts.flatMap((t) => { const s = find(t), b = (s.length > 0 || !skip?.test(t)) && damageBonus(t.replace(/#/g, '1')) > 0; return s.length || b ? [{ s, m: 0, ...(b && { b: 1 as const }) }] : [] })
}
export const protects = (t: string) => /damage reduction|reduced damage|less damage|damage taken|Barrier|Fortif|maximum (?:life|resist)|\bHeal|Armor|Resistance|Unstoppable|Immune/i.test(t)
