import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'Wembie/dofus-forge', url = `https://github.com/${REPO}`
interface Effect { stat: string; min: number; max: number; effect_id?: number }
interface Item { ankama_id: number; name: string; level: number; type: string; slot: string; effects: Effect[]; set_id: number | null; conditions?: { stat: string; operator: string; value: number }[]; ability?: unknown }
interface SetRow { ankama_id: number; name: string; bonuses: Record<string, Effect[]> }
interface Line { element: string; min: number; max: number; kind: string; delayed?: number; turns?: number }
interface Spell { name: string; is_variant: boolean; levels: { ap: number; maxPerTurn: number; critChance: number; effects: Line[]; critEffects?: Line[] }[] }
export const CLASSES = ['bellaphone', 'cra', 'ecaflip', 'eliotrope', 'eniripsa', 'enutrof', 'feca', 'foggernaut', 'forgelance', 'huppermage', 'iop', 'masqueraider', 'osamodas', 'ouginak', 'pandawa', 'rogue', 'sacrier', 'sadida', 'sram', 'xelor']
const STATS: Record<string, string> = {
  AP: 'ap', MP: 'mp', Range: 'range', Vitality: 'vitality', Wisdom: 'wisdom', Strength: 'strength', Intelligence: 'intelligence', Chance: 'chance', Agility: 'agility', Power: 'power', Damage: 'damage', 'Earth Damage': 'dmg_earth', 'Fire Damage': 'dmg_fire', 'Water Damage': 'dmg_water', 'Air Damage': 'dmg_air', 'Neutral Damage': 'dmg_neutral',
  '% Critical': 'crit', 'Critical Damage': 'crit_damage', '% Spell Damage': 'spell_pct', Heal: 'heals', Initiative: 'initiative', Lock: 'lock', Dodge: 'dodge', Summons: 'summons', Prospecting: 'prospecting',
  '% Earth Resistance': 'res_earth', '% Fire Resistance': 'res_fire', '% Water Resistance': 'res_water', '% Air Resistance': 'res_air', '% Neutral Resistance': 'res_neutral',
}
const KEY = Object.fromEntries(Object.entries(STATS).flatMap(([k, v]) => [[k, v], [k.replace(' Damage', ' damage'), v]]))
/** Lines that describe a weapon's own attack, not the character. The numbers are the game's effect ids. */
const ATTACK = new Set([189, 193, 194, 195, 198, 203, 214, 221, 223, 224, 225, 238, 248, 257, 261, 278, 233, 179])
const KIND: Record<string, string> = { weapon: 'weapon', amulet: 'amulet', ring: 'ring', boots: 'boots', belt: 'belt', hat: 'hat', cape: 'cape', dofus: 'dofus', pet: 'pet', shield: 'shield' }, MOUNTS = ['Dragoturkey', 'Seemyool', 'Rhineetle']
/** Middle of the range an item can roll. */
const middle = (e: Effect) => (e.max !== 0 && e.max > e.min ? Math.round((e.min + e.max) / 2) : e.min)
const total = (list: Effect[]) => { const o: Record<string, number> = {}; for (const e of list) { const k = KEY[e.stat]; if (k && middle(e)) o[k] = (o[k] ?? 0) + middle(e) } return o }

export async function dofus(): Promise<GameDataset> {
  const at = (p: string) => raw(REPO, 'main', `public/data/${p}`)
  const [items, sets, names, spells, head] = await Promise.all([getJson<Item[]>(at('en/equipment.json')), getJson<SetRow[]>(at('en/sets.json')), getJson<Record<string, { en: string }>>(at('class-names.json')), Promise.all(CLASSES.map((c) => getJson<{ spells: Spell[] }>(at(`en/spells/${c}.json`)))), commit(REPO, 'HEAD')])
  const out: GameItem[] = [], base = { sourceUrl: url, tags: [] as string[] }
  CLASSES.forEach((c, n) => {
    const pairs: Record<string, unknown[][]> = {}, all = spells[n]!.spells
    // A spell and its variant follow each other. Only one of the two can be used.
    for (let i = 0; i < all.length; i++) {
      const group = all[i + 1]?.is_variant ? [all[i]!, all[++i]!] : [all[i]!], seen: Record<string, unknown[]> = {}
      for (const s of group) {
        const l = s.levels.at(-1)!, hit = (list?: Line[]) => list?.find((e) => e.kind === 'damage' && !e.delayed && !e.turns), h = hit(l.effects), crit = hit(l.critEffects)
        if (!h || !l.ap || !h.max) continue
        ;(seen[h.element] ??= []).push([clean(s.name, 60), l.ap, l.maxPerTurn || 1, (h.min + h.max) / 2, l.critChance, crit ? (crit.min + (crit.max || crit.min)) / 2 : (h.min + h.max) / 2])
      }
      for (const [element, list] of Object.entries(seen)) (pairs[element] ??= []).push(list)
    }
    out.push({ ...base, id: `class-${c}`, kind: 'class', name: names[c]?.en ?? c, effects: [], stats: {}, data: { spells: pairs } })
  })
  for (const i of items) {
    const kind = KIND[i.slot] ?? (MOUNTS.includes(i.type) ? 'mount' : null)
    // Items for game masters cannot be owned by players.
    if (!kind || !i.name || /\(GMs?( only)?\)/i.test(i.name)) continue
    const own = i.effects.filter((e) => kind !== 'weapon' || !ATTACK.has(e.effect_id ?? -1)), known = (i.conditions ?? []).filter((c) => KEY[c.stat] || c.stat === 'Set bonus')
    const other = (i.conditions ?? []).filter((c) => !known.includes(c) && c.stat !== 'Be subscribed').map((c) => clean(`Condition: ${c.stat.replace('{0}', String(c.value))} ${c.operator} ${c.value}`, 120))
    out.push({ ...base, id: slugify(i.name), kind, name: i.name, type: i.type, effects: [...(i.ability || i.effects.some((e) => e.effect_id === 163) ? ['Has a special effect that is not in the numbers.'] : []), ...other], stats: total(own),
      data: { level: i.level, ...(i.set_id != null && { set: String(i.set_id) }), unique: i.type === 'Prysmaradite' ? [String(i.ankama_id), 'Prysmaradite'] : String(i.ankama_id), ...(known.length && { conditions: known.map((c) => [KEY[c.stat] ?? 'set_bonus', c.operator, c.value]) }) } })
  }
  const used = new Set(out.map((i) => i.data?.set))
  return { game: 'dofus', version: `Data of ${head.date}`, generatedAt: new Date().toISOString(), items: uniqueIds(out),
    aux: { sets: Object.fromEntries(sets.filter((s) => used.has(String(s.ankama_id))).map((s) => [s.ankama_id, { name: s.name, bonuses: Object.fromEntries(Object.entries(s.bonuses).map(([n, e]) => [n, total(e)])) }])) },
    sources: [{ id: 'dofus-forge', name: 'Dofus Forge', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Ankama', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'The catalogue is built from DofusDude, which reads the game’s own files. Items that roll a range are stored at its middle.' }] }
}
