import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson, getText } from '../http'
import { commit, raw, round, slugify, today } from '../util'

const REPO = 'dandancow874/epic7-calc-mobile', url = `https://github.com/${REPO}`
const KEY: Record<string, [string, string]> = { atk: ['atk', 'Attack'], hp: ['hp', 'Health'], def: ['def', 'Defense'], atk_rate: ['atk_pct', 'Attack%'], hp_rate: ['hp_pct', 'Health%'], def_rate: ['def_pct', 'Defense%'], chc: ['crit_rate', 'Critical Hit Chance'], chd: ['crit_dmg', 'Critical Hit Damage'], eff: ['effectiveness', 'Effectiveness'], efr: ['effect_res', 'Effect Resistance'], spd: ['spd', 'Speed'] }
const SETS: Record<string, [string, number]> = { set_speed: ['Speed Set', 4], set_att: ['Attack Set', 4], set_cri_dmg: ['Destruction Set', 4], set_cri: ['Critical Set', 2], set_acc: ['Hit Set', 2], set_res: ['Resist Set', 2], set_max_hp: ['Health Set', 2], set_def: ['Defense Set', 2] }
const SET_STAT: Record<string, string> = { spd: 'spd_pct', atk: 'atk_pct', hp: 'hp_pct', def: 'def_pct', chd: 'crit_dmg', chc: 'crit_rate', eff: 'effectiveness', efr: 'effect_res' }
interface Hero { nameEn: string; attribute: string; role: string; rarity: number; publishDate: string | null; baseStats: { atk: number; hp: number; def: number; spd: number; chc: number; chd: number; eff: number; efr: number } }
interface Artifact { nameEn: string; rarity: number; role: string; stats: { atk: number; hp: number; def: number } | null; publishDate: string | null }

export async function epicSeven(): Promise<GameDataset> {
  const at = (p: string) => raw(REPO, 'main', p)
  const [heroes, artifacts, gear, head] = await Promise.all([getJson<Hero[]>(at('public/library/heroes.json')), getJson<Artifact[]>(at('public/library/artifacts.json')), getText(at('src/features/build-presets/buildScore.ts')), commit(REPO, 'main')])
  const out: GameItem[] = [], title = (s: string) => s.split('_').map((w) => w[0]!.toUpperCase() + w.slice(1)).join(' ')
  for (const h of heroes) {
    if (!h.nameEn || !h.baseStats?.atk || (h.publishDate ?? '').slice(0, 10) > head.date) continue
    const b = h.baseStats
    out.push({ id: slugify(h.nameEn), kind: 'hero', name: h.nameEn, type: title(h.role), rarity: String(h.rarity), effects: [], tags: [title(h.attribute)], sourceUrl: url, data: { role: h.role }, stats: { base_atk: b.atk, base_hp: b.hp, base_def: b.def, base_spd: b.spd, crit_rate: round(b.chc * 100, 2), crit_dmg: round(b.chd * 100, 2), effectiveness: round(b.eff * 100, 2), effect_res: round(b.efr * 100, 2) } })
  }
  for (const a of artifacts) if (a.nameEn && a.stats && (a.publishDate ?? '').slice(0, 10) <= head.date) out.push({ id: `artifact-${slugify(a.nameEn)}`, kind: 'artifact', name: a.nameEn, type: title(a.role), rarity: String(a.rarity), effects: [], tags: [], sourceUrl: url, data: { role: a.role }, stats: Object.fromEntries(Object.entries(a.stats).filter(([, v]) => v)) })
  // Main stat and set values are written in the code of the source.
  const values = Object.fromEntries([...gear.slice(gear.indexOf('rightMainStatLabels'), gear.indexOf('rightMainStatOptions')).matchAll(/(\w+): '[^'\d]*(\d+)%?'/g)].map((m) => [m[1]!, Number(m[2])]))
  const options = gear.slice(gear.indexOf('rightMainStatOptions'), gear.indexOf('const weights'))
  for (const [, slot, list] of options.matchAll(/(necklace|ring|boots): \[([^\]]+)\]/g)) for (const k of list!.match(/\w+/g)!) if (k !== 'auto') out.push({ id: `${slot}-${KEY[k]![0].replace(/_/g, '-')}`, kind: slot!, name: KEY[k]![1], effects: [], tags: [], sourceUrl: url, stats: { [KEY[k]![0]]: values[k]! } })
  for (const [, key, stat, n] of gear.matchAll(/set === '(\w+)'\) known\.(\w+) \+= (\d+)/g)) out.push({ id: slugify(SETS[key!]![0]), kind: SETS[key!]![1] === 4 ? 'big-set' : 'small-set', name: SETS[key!]![0], type: `${SETS[key!]![1]} pieces`, effects: [], tags: [], sourceUrl: url, stats: { [SET_STAT[stat!]!]: Number(n) } })
  return { game: 'epic-seven', version: `Data of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: out,
    sources: [{ id: 'epic7-calc', name: 'Epic7 Calc Mobile', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Smilegate', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Heroes at level 60, fully awakened. Skill and artifact texts are only in Chinese, so they are not shown.' }] }
}
