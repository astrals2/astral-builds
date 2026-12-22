import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { mentions, protects, wordPowers } from '../theme'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'josdemmers/Diablo4Companion', url = `https://github.com/${REPO}`
/** The order of `AllowedForPlayerClass`, as the application reads it. */
const CLASSES = ['Sorcerer', 'Druid', 'Barbarian', 'Rogue', 'Necromancer', 'Spiritborn', 'Paladin', 'Warlock']
/** Item labels of aspects. Read from which categories share them: for example movement aspects go only on boots and amulets. */
const LABEL: Record<number, string> = { 0: 'weapon', 15: 'offhand', 16: 'helm', 17: 'chest', 19: 'ring', 26: 'amulet', 28: 'gloves', 29: 'boots', 30: 'pants' }
interface Row { IdSno: string; Name: string; Description: string; Category?: string; MagicType: number; AllowedForPlayerClass: number[]; AllowedItemLabels: number[]; IdNameItem?: string; Localisation?: string }

export async function diablo4(): Promise<GameDataset> {
  const at = async (f: string) => JSON.parse((await getText(raw(REPO, 'master', `D4Companion/Data/${f}.enUS.json`))).replace(/^\uFEFF/, '')) as Row[]
  const [affixes, aspects, uniques, head] = await Promise.all([at('Affixes'), at('Aspects'), at('Uniques'), commit(REPO, 'HEAD')])
  const items: GameItem[] = [], base = { sourceUrl: url, tags: [] as string[] }, skills = new Map<string, { id: string; name: string; cls: string }>(), plain = (s: string) => clean(s.replace(/\r?\n+/g, ' ').replace(/\{[^}]*\}/g, ''), 900)
  CLASSES.forEach((c) => items.push({ ...base, id: `class-${slugify(c)}`, kind: 'class', name: c, effects: [], stats: {} }))
  // Skills are the names in affixes such as "+# to Hydra". Groups such as "Bone Skills" work the same way.
  for (const a of affixes) {
    const name = /^\+# (?:to|Ranks? (?:to|of)) (.+)$/.exec(a.Description)?.[1]
    if (!name || name === 'All Skills' || /[,]| and /.test(name)) continue
    a.AllowedForPlayerClass.forEach((on, i) => { const id = slugify(`${CLASSES[i]} ${name}`); if (on) skills.set(id, { id, name, cls: CLASSES[i]! }) })
  }
  for (const s of skills.values()) items.push({ ...base, id: s.id, kind: 'skill', name: s.name, type: s.cls, effects: [], stats: {}, data: { classes: [`class-${slugify(s.cls)}`] } })
  const twins = new Map<string, string[]>(); for (const s of skills.values()) twins.set(s.name, [...(twins.get(s.name) ?? []), s.id])
  const one = mentions([...twins.keys()].map((n) => [n, n])), find = (t: string) => one(t).flatMap((n) => twins.get(n)!), group = /\b[A-Z]\w+ (?:Magic )?(?:Skills?|Damage)\b|\bMinions?\b|\bGolem\b|Thorns/
  const common = (x: Row) => { const text = plain(x.Description), p = wordPowers([text], find, group), on = CLASSES.filter((_, i) => x.AllowedForPlayerClass[i]); return { text, data: { ...(on.length < CLASSES.length && { classes: on.map((c) => `class-${slugify(c)}`) }), ...(p.length && { powers: p }), ...(protects(text) && { guard: true }) } } }
  for (const x of uniques) {
    const word = /Boots|Ring|Chest|Helm|Pants|Gloves|Amulet|[12]H[A-Z][a-z]+|Glaive|Quarterstaff|Totem/.exec(x.IdNameItem ?? '')?.[0]
    if (!word || /Unique|\bTest\b|PH\b/.test(x.Name) || !x.AllowedForPlayerClass.some(Boolean)) continue
    const c = common(x), off = /Shield|Focus|Totem/.test(word), kind = off ? 'offhand' : /[12]H|Glaive|Quarterstaff/.test(word) ? 'weapon' : word.toLowerCase()
    items.push({ ...base, id: slugify(x.Name), kind, name: clean(x.Name, 80), type: word.replace(/^1H/, 'One-hand ').replace(/^2H/, 'Two-hand '), rarity: /IsMythic\}\{c_mythic/.test(x.Localisation ?? '') && x.MagicType === 4 ? 'Mythic' : 'Unique', effects: [c.text], stats: {}, data: { ...c.data, ...(/2H|Glaive|Quarterstaff/.test(word) && { two: true }), unique: slugify(x.Name) } })
  }
  for (const x of aspects) {
    if (!x.AllowedItemLabels.length || !x.AllowedForPlayerClass.some(Boolean)) continue
    const c = common(x), name = clean(/^of /i.test(x.Name) ? `Aspect ${x.Name}` : `${x.Name} Aspect`, 80)
    items.push({ ...base, id: slugify(`${name} ${x.IdSno}`), kind: 'aspect', name, type: (x.Category ?? '').replace('FILTER_Legendary_', '') || undefined, effects: [c.text], stats: {}, data: { ...c.data, slots: x.AllowedItemLabels.map((l) => LABEL[l]!).filter(Boolean), unique: slugify(name) } })
  }
  return { game: 'diablo-iv', version: `Diablo4Companion data of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'diablo4companion', name: 'Diablo4Companion', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Blizzard Entertainment', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'Names, texts and allowed classes of unique items and aspects. The file replaces the numbers in texts with #.' }] }
}
