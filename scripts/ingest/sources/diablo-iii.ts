import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { literals, type Literal } from '../js'
import { mentions, powers, type Power } from '../theme'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'd07RiV/d3planner', url = `https://github.com/${REPO}`
type Obj = Record<string, Literal>
const obj = (v: Literal | undefined): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), arr = (v: Literal | undefined): Literal[] => (Array.isArray(v) ? v : [])
const CLASSES = ['barbarian', 'crusader', 'demonhunter', 'monk', 'necromancer', 'witchdoctor', 'wizard'], ITEMS = ['cache', 'classes', 'feet', 'finger', 'hands', 'head', 'legs', 'neck', 'offhand', 'onehand', 'ranged', 'shoulders', 'torso', 'twohand', 'waist', 'wrists']
const SLOT: Record<string, string> = { head: 'head', shoulders: 'shoulders', torso: 'torso', hands: 'hands', wrists: 'wrists', waist: 'waist', legs: 'legs', feet: 'feet', neck: 'amulet', finger: 'ring', offhand: 'offhand', onehand: 'weapon', twohand: 'weapon' }
/** Later versions of an item carry the patch in their id, such as P68_ for 2.6.8. */
const patch = (id: string) => { const m = /^P(\d)(\d*)_|_p(\d)(\d*)$/i.exec(id)?.filter((x) => x !== undefined); return m ? Number(`${m[1]}.${m[2] || 0}`) : 0 }
const GROUP = /primary skills?|Spirit Generators?/i
/** Fills the numbers of a text with the middle of their range. */
export function fill(format: Literal | undefined, values: (number | null)[]) {
  let i = 0
  return clean(String(format ?? '').replace(/<[^>]+>/g, '').replace(/%%|%\+?(?:\.(\d))?[dfs]/g, (m, d) => { if (m === '%%') return '%'; const v = values[i++]; return v == null ? '#' : String(Number(v.toFixed(d ? Number(d) : 1))) }), 600)
}

export async function diablo3(): Promise<GameDataset> {
  const at = async (f: string) => literals(await getText(raw(REPO, 'master', `scripts/data/${f}.js`)))
  const [head, slots, setsFile, gemsFile, classFile, itemFiles, skillFiles] = await Promise.all([commit(REPO, 'HEAD'), at('slots'), at('itemsets'), at('gems'), at('classes'), Promise.all(ITEMS.map((f) => at(`item_${f}`))), Promise.all(CLASSES.map((c) => at(`skill_${c}`)))])
  const get = (file: [string, Literal][], name: string) => obj(file.find(([k]) => k === `DiabloCalc.${name}`)?.[1])
  const types = get(slots, 'itemTypes'), owners = obj(itemFiles.flat().find(([k]) => k === 'DiabloCalc.itemPowerClasses')?.[1]), primary: string[] = [], sets = get(setsFile, 'itemSets'), names: [string, string][] = [], items: GameItem[] = [], base = { sourceUrl: url, tags: [] as string[] }
  CLASSES.forEach((c, i) => {
    const label = String(obj(get(classFile, 'classes')[c]).name)
    items.push({ ...base, id: `class-${c}`, kind: 'class', name: label, effects: [], stats: {} })
    for (const s of Object.values(get(skillFiles[i]!, `skills.${c}`)).map(obj)) if (typeof s.name === 'string') {
      const id = slugify(`${c} ${s.name}`), runes = Object.values(obj(s.runes)).filter((r): r is string => typeof r === 'string')
      if (s.category === 'primary') primary.push(id)
      names.push([id, s.name]); items.push({ ...base, id, kind: 'skill', name: s.name, type: label, tags: [String(s.category ?? 'skill')], effects: runes.length ? [`Runes: ${runes.join(', ')}`] : [], stats: {}, data: { classes: [`class-${c}`] } })
    }
  })
  // Two classes may use one name. Texts then count for both; the class of the item decides who can wear it.
  const twins = new Map<string, string[]>(); for (const [id, name] of names) twins.set(name, [...(twins.get(name) ?? []), id])
  const one = mentions([...twins].map(([name]) => [name, name])), find = (t: string) => one(t).flatMap((name) => twins.get(name)!)
  /** The only class whose skills these texts name, if there is just one that leads. */
  const classIn = (texts: string[]) => { const n = CLASSES.map((c) => [c, texts.flatMap(find).filter((id) => id.startsWith(`${c}-`)).length] as const).sort((a, b) => b[1] - a[1]); return n[0]![1] > n[1]![1] ? n[0]![0] : undefined }
  const setTexts = (s: Literal | undefined) => Object.values(obj(obj(s).bonuses)).flatMap((list) => arr(list).map((b) => fill(obj(b).format, [])))
  // "Fire skills" and similar need an element we do not know.
  const read = (texts: string[]): Power[] => powers(texts, (t) => { const s = find(t); return s.length || !GROUP.test(t) || /^When/.test(t) ? s : primary.filter((id) => !/Spirit Generator/.test(t) || id.startsWith('monk')) }, /-spending abilities|\b(Arcane|Cold|Fire|Holy|Lightning|Physical|Poison) (skills|damage)|pets?\b|minions?\b|\bFollower|Thorns damage/i)
  const seen = new Map<string, { patch: number; item: GameItem }>()
  for (const entry of itemFiles.flat().filter(([k]) => k === 'DiabloCalc.addItems').flatMap(([, v]) => arr(v)).map(obj)) {
    const t = obj(types[String(entry.type)]), slot = SLOT[String(t.slot)], custom = obj(obj(entry.required).custom), name = clean(String(entry.name), 80)
    // Old versions that players may still own have a suffix such as "Legacy".
    if ('suffix' in entry || !slot || !['legendary', 'set'].includes(String(entry.quality))) continue
    const middle = [custom.min, custom.max].every((x) => typeof x === 'number') ? (Number(custom.min) + Number(custom.max)) / 2 : null, text = custom.format ? fill(custom.format, [middle, middle]) : '', set = typeof entry.set === 'string' ? entry.set : undefined, cls = [t.class, obj(sets[set ?? '']).tclass, entry.class, owners[String(custom.id)], classIn(set ? setTexts(sets[set]) : [text])].find((x) => typeof x === 'string' && CLASSES.includes(x))
    const p = read([text]), fewer = custom.id === 'leg_ringofroyalgrandeur', at2 = patch(String(entry.id)), old = seen.get(name)
    if (old && old.patch >= at2) continue
    seen.set(name, { patch: at2, item: { ...base, id: slugify(name), kind: slot, name, type: String(t.name), rarity: set ? 'Set' : 'Legendary', effects: text ? [text] : [], stats: {}, data: { ...(cls && { classes: [`class-${cls}`] }), ...(set && { set }), ...(p.length && { powers: p }), ...(custom.id && { power: true, unique: String(custom.id).replace(/_p\d+$/, '') }), ...(fewer && { fewer: true }), ...(t.slot === 'twohand' && !/bow/i.test(String(t.name)) && { two: true }), ...(['bow', 'crossbow', 'handcrossbow'].includes(String(entry.type)) && { ranged: true }) } } })
  }
  items.push(...[...seen.values()].map((x) => x.item))
  for (const g of Object.values(get(gemsFile, 'legendaryGems')).map(obj)) {
    const texts = arr(g.effects).map(obj).map((e) => fill(e.format, arr(e.value).map((v) => (typeof v === 'number' ? v : null)))), p = read(texts)
    items.push({ ...base, id: slugify(`gem-${g.name}`), kind: 'gem', name: clean(String(g.name), 80), type: 'Legendary gem', effects: texts, stats: {}, data: { unique: slugify(String(g.name)), ...(p.length && { powers: p }) } })
  }
  const used = new Set(items.map((i) => i.data?.set)), aux = { sets: Object.fromEntries(Object.entries(sets).filter(([id]) => used.has(id)).map(([id, s]) => [id, { name: clean(String(obj(s).name), 80), powers: Object.fromEntries(Object.entries(obj(obj(s).bonuses)).map(([n, list]) => [n, read(arr(list).map((b) => fill(obj(b).format, [])).filter(Boolean))])), texts: Object.fromEntries(Object.entries(obj(obj(s).bonuses)).map(([n, list]) => [n, arr(list).map((b) => fill(obj(b).format, [])).filter(Boolean)])) }])) }
  for (const i of items) { const s = typeof i.data?.set === 'string' ? aux.sets[i.data.set] : undefined; if (s) i.effects!.push(...Object.entries(s.texts).flatMap(([n, t]) => t.map((x) => `${s.name} (${n}): ${x}`))) }
  return { game: 'diablo-iii', version: `d3planner data of ${head.date}`, generatedAt: new Date().toISOString(), aux: { sets: Object.fromEntries(Object.entries(aux.sets).map(([id, s]) => [id, { name: s.name, powers: s.powers }])) }, items: uniqueIds(items),
    sources: [{ id: 'd3planner', name: 'd3planner', url, type: 'public_dataset', licence: 'Apache-2.0 (code and files); game data © Blizzard Entertainment', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'The newest version of each legendary item. The planner stopped being updated, so items changed after it are old here.' }] }
}
