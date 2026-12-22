import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, commit, parseCsv, raw, slugify, today, uniqueIds } from '../util'

const base = { tags: [] as string[] }
export async function darkSouls(): Promise<GameDataset> {
  const repo = 'nacitar/dark-souls-armor-optimizer', url = `https://github.com/${repo}`
  const [data, head] = await Promise.all([getText(raw(repo, 'HEAD', 'darksouls-equipment-stats-10.json')).then((t) => JSON.parse(t) as Record<string, { entries: Record<string, Record<string, number | string>> }>), commit(repo, 'HEAD')])
  const items: GameItem[] = Object.entries({ Head: 'head', Torso: 'chest', Arms: 'arms', Legs: 'legs' }).flatMap(([part, kind]) => Object.entries(data[part]!.entries).filter(([name]) => !name.startsWith('Naked')).map(([full, s]) => {
    const [, name, level] = /^(.*?)(?:\+(\d+))?$/.exec(full)!, n = (k: string) => Number(s[k] ?? 0), change = (k: string, label: string) => (s[k] != null && s[k] !== 1 ? [`${label} ×${s[k]}`] : [])
    return { ...base, id: slugify(`${kind} ${name}`), kind, name: clean(name!, 80), type: clean(String(s.set || ''), 80) || undefined, sourceUrl: url, effects: [...(level ? [`Upgrade +${level}`] : ['Cannot be upgraded']), ...change('weight_modifier', 'Maximum equip load'), ...change('health_modifier', 'Health'), ...change('stamina_modifier', 'Stamina'), ...(n('stamina_regeneration') ? [`Stamina recovery ${n('stamina_regeneration')}`] : [])], stats: Object.fromEntries(['physical', 'magic', 'fire', 'lightning', 'poise', 'bleed', 'poison', 'curse', 'weight'].map((k) => [k, n(k)])) }
  }))
  return { game: 'dark-souls', version: `Armour data of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'dark-souls-armor-optimizer', name: 'dark-souls-armor-optimizer', url, type: 'public_dataset', licence: 'Unlicense (code and files); game data © FromSoftware / Bandai Namco', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Armour at its highest upgrade. No weapons, rings or spells.' }] }
}
export async function darkSouls2(): Promise<GameDataset> {
  const repo = 'wuerges/ds2-armor-optimizer', url = `https://github.com/${repo}`, PARTS = { Head: 'head', Chest: 'chest', Arms: 'arms', Legs: 'legs' }
  const [head, ...files] = await Promise.all([commit(repo, 'HEAD'), ...Object.keys(PARTS).map((p) => getText(raw(repo, 'HEAD', `Dark Souls 2 Armor - ${p}.csv`)))])
  const best = new Map<string, { level: number; item: GameItem }>(), COLUMN = { physical: 'Phys', strike: 'Str', slash: 'Sls', thrust: 'Thr', magic: 'Mag', fire: 'Fire', lightning: 'Light', dark: 'Dark', poise: 'Poise', poison: 'Poison', bleed: 'Bleed', petrify: 'Petrify', curse: 'Curse', weight: 'Weight' }
  Object.values(PARTS).forEach((kind, i) => {
    for (const r of parseCsv(files[i]!)) {
      const [, plain, up, note = ''] = /^(.*?)\s*(?:\+(\d+))?(\s*\([^)]*\))?$/.exec((r.Name ?? '').trim())!, name = `${plain}${note}`, level = Number(up ?? 0), key = `${kind} ${name}`
      if (!name || !r.Weight || (best.get(key)?.level ?? -1) >= level) continue
      const effect = clean(r.Effect ?? '', 300), need = clean(r.Prerequisite ?? '', 60)
      best.set(key, { level, item: { ...base, id: slugify(key), kind, name: clean(name, 80), sourceUrl: url, effects: [level ? `Upgrade +${level}` : 'No upgrade in the source', ...(need ? [`Needs ${need}`] : []), ...(effect ? [effect] : [])], stats: Object.fromEntries(Object.entries(COLUMN).map(([k, c]) => [k, Number(r[c]) || 0])) } })
    }
  })
  return { game: 'dark-souls-ii', version: `Armour data of ${head!.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds([...best.values()].map((x) => x.item)),
    sources: [{ id: 'ds2-armor-optimizer', name: 'ds2-armor-optimizer', url, type: 'public_dataset', licence: 'BSD-2-Clause (code and files); game data © FromSoftware / Bandai Namco', reliability: 'medium', publishedAt: head!.date, verifiedAt: today(), notes: 'Armour at its highest upgrade, copied from a spreadsheet kept by players. Written for the first release, so the downloadable content may be missing. No weapons, rings or spells.' }] }
}
