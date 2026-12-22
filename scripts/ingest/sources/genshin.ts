import { readFileSync } from 'node:fs'
// @ts-expect-error -- the package ships a type file that is not a module
import genshin from 'genshin-db'
import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, nums, round, slugify, today } from '../util'

/* eslint-disable @typescript-eslint/no-explicit-any -- upstream payloads are untyped; output is validated by datasetSchema */
type Any = any
const g = genshin as Any
const SUBSTATS: Record<string, string> = {
  'CRIT Rate': 'crit_rate', 'CRIT DMG': 'crit_dmg', 'ATK': 'atk_pct', 'HP': 'hp_pct', 'DEF': 'def_pct', 'Elemental Mastery': 'em', 'Energy Recharge': 'er',
  'Physical DMG Bonus': 'dmg_physical', 'Healing Bonus': 'healing', ...Object.fromEntries(['Pyro', 'Hydro', 'Electro', 'Cryo', 'Anemo', 'Geo', 'Dendro'].map((e) => [`${e} DMG Bonus`, `dmg_${e.toLowerCase()}`])),
}
const sub = (text: string | undefined, v: number | undefined) => {
  const id = text && SUBSTATS[text]
  return id && v ? { [id]: id === 'em' ? round(v, 2) : round(v * 100, 2) } : {}
}

/** "Skill DMG|{param1:F1P} Max HP" -> the parts that are a single percentage of one stat. */
function hits(talent: Any, group: string) {
  const out: Any[] = []
  for (const label of (talent?.attributes?.labels ?? []) as string[]) {
    const [name, spec = ''] = label.split('|')
    if (!name || !(/DMG/i.test(name) || /^(Charged Attack|Aimed Shot|Fully-Charged Aimed Shot)( Charge Level \d)?$/.test(name)) || /Bonus|Absorption/i.test(name)) continue
    const params = [...spec.matchAll(/\{(param\d+):[^}]*P\}/g)].map((m) => m[1]!)
    if (params.length !== 1) continue // multi-part hits are left out rather than guessed at
    const values = talent.attributes.parameters[params[0]!] as number[] | undefined
    if (!values) continue
    const stat = /Max HP/i.test(spec) ? 'hp' : /DEF/.test(spec) ? 'def' : /Elemental Mastery/i.test(spec) ? 'em' : 'atk'
    const times = Number(/[×*]\s*(\d+)/.exec(spec)?.[1] ?? 1)
    out.push({ id: slugify(`${group} ${name}`), label: `${group}: ${clean(name, 80)}`, group, stat, times, values: values.map((v) => round(v, 5)) })
  }
  return out
}

const ARTIFACTS = 'https://raw.githubusercontent.com/frzyc/genshin-optimizer/master/libs/gi/stats/Data/Artifacts'
/** genshin-optimizer key, our stat id, label. The last three only exist as main stats. */
const ROLLS = [['atk_', 'atk_pct', 'ATK%'], ['hp_', 'hp_pct', 'HP%'], ['def_', 'def_pct', 'DEF%'], ['eleMas', 'em', 'Elemental Mastery'], ['enerRech_', 'er', 'Energy Recharge'], ['critRate_', 'crit_rate', 'CRIT Rate'], ['critDMG_', 'crit_dmg', 'CRIT DMG'], ['heal_', 'healing', 'Healing Bonus'],
  ...['physical', 'pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro'].map((e) => [`${e}_dmg_`, `dmg_${e}`, `${e[0]!.toUpperCase()}${e.slice(1)} DMG`])] as [string, string, string][]
const PIECES: Record<string, RegExp> = { sands: /^(atk_|hp_|def_|eleMas|enerRech_)$/, goblet: /^(atk_|hp_|def_|eleMas|.*_dmg_)$/, circlet: /^(atk_|hp_|def_|eleMas|critRate_|critDMG_|heal_)$/ }
const percent = (key: string, v: number) => round(key.endsWith('_') ? v * 100 : v, 4)

export async function genshinImpact(): Promise<GameDataset> {
  const version = JSON.parse(readFileSync('node_modules/genshin-db/package.json', 'utf8')).version as string
  const items: GameItem[] = []
  const all = (f: string) => (g[f]('names', { matchCategories: true }) as string[]).map((n) => [n, g[f](n)] as const).filter(([, v]) => v)
  for (const [name, c] of all('characters')) {
    const s = c.stats(90), t = g.talents(name)
    if (!s || !t) continue
    const element = String(c.elementText ?? '')
    items.push({
      id: slugify(name), kind: 'character', name, type: element === 'None' ? 'Adaptive' : element, rarity: String(c.rarity), description: clean(c.description, 300),
      stats: nums({ hp: round(s.hp, 1), atk: round(s.attack, 2), def: round(s.defense, 2), ...sub(c.substatText, c.substatText === 'CRIT Rate' ? s.specialized - 0.05 : c.substatText === 'CRIT DMG' ? s.specialized - 0.5 : s.specialized) }),
      effects: [t.passive1, t.passive2].filter(Boolean).map((p: Any) => clean(`${p.name}: ${p.description}`, 700)), tags: [c.weaponText, c.region].filter(Boolean),
      data: { element: element.toLowerCase(), weapon: c.weaponText, hits: [...hits(t.combat1, 'Normal'), ...hits(t.combat2, 'Skill'), ...hits(t.combat3, 'Burst')] },
      sourceUrl: 'https://github.com/theBowja/genshin-db',
    })
  }
  for (const [name, w] of all('weapons')) {
    const s = w.stats(w.rarity > 2 ? 90 : 70)
    if (!s) continue
    items.push({
      id: slugify(name), kind: 'weapon', name, type: w.weaponText, rarity: String(w.rarity), description: clean(w.description, 300),
      stats: nums({ base_atk: round(s.attack, 2), ...sub(w.mainStatText ?? w.substatText, s.specialized) }),
      effects: w.r1 ? [clean(`${w.effectName}: ${w.r1.description}`, 900)] : [], tags: [], data: { weapon: w.weaponText }, sourceUrl: 'https://github.com/theBowja/genshin-db',
    })
  }
  for (const [name, a] of all('artifacts')) items.push({
    id: slugify(name), kind: 'artifact-set', name, rarity: String(Math.max(...(a.rarityList ?? [0]))), stats: {},
    effects: [a.effect1Pc && `1-piece: ${clean(a.effect1Pc)}`, a.effect2Pc && `2-piece: ${clean(a.effect2Pc)}`, a.effect4Pc && `4-piece: ${clean(a.effect4Pc, 900)}`].filter(Boolean), tags: [],
    data: { two: clean(a.effect2Pc ?? '') }, sourceUrl: 'https://github.com/theBowja/genshin-db',
  })
  const [main, sub5] = await Promise.all(['artifact_main', 'artifact_sub'].map((f) => getJson<Any>(`${ARTIFACTS}/${f}.json`)))
  for (const [piece, allowed] of Object.entries(PIECES)) for (const [key, id, label] of ROLLS) if (allowed.test(key)) items.push({
    id: slugify(`${piece} ${label.replace('%', ' pct')}`), kind: piece, name: `${label} ${piece[0]!.toUpperCase()}${piece.slice(1)}`, type: 'Level 20', rarity: '5', stats: { [id]: percent(key, main['5'][key].at(-1)) },
    effects: [], tags: [], sourceUrl: 'https://github.com/frzyc/genshin-optimizer',
  })
  const average = (key: string) => percent(key, sub5['5'][key].reduce((n: number, v: number) => n + v, 0) / sub5['5'][key].length)
  return {
    game: 'genshin-impact', version: `genshin-db ${version}`, generatedAt: today(), items,
    // Mean of the four equally likely values a 5-star substat can roll.
    aux: { rolls: { ...Object.fromEntries(ROLLS.filter(([k]) => sub5['5'][k]).map(([k, id]) => [id, average(k)])), flat_atk: average('atk'), flat_hp: average('hp'), flat_def: average('def') } },
    sources: [{ id: 'genshin-db', name: 'genshin-db', url: 'https://github.com/theBowja/genshin-db', type: 'public_dataset', licence: 'MIT (code); game text © HoYoverse', reliability: 'high', verifiedAt: today(), notes: 'Datamined values. Characters and weapons are at level 90, refinement 1.' },
      { id: 'genshin-optimizer', name: 'Genshin Optimizer', url: 'https://github.com/frzyc/genshin-optimizer', type: 'public_dataset', licence: 'MIT (code); game data © HoYoverse', reliability: 'high', verifiedAt: today(), notes: 'Used for artifact main-stat and substat values only.' }],
  }
}
