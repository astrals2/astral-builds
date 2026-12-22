import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson, getText } from '../http'
import { commit, nums, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'ServUO/ServUO', BRANCH = 'pub57', ROOT = 'Scripts/Items/Equipment'
const SKILLS = [['swordsmanship', 'Swordsmanship', 'Swords'], ['fencing', 'Fencing', 'Fencing'], ['mace-fighting', 'Mace Fighting', 'Macing'], ['archery', 'Archery', 'Archery'], ['throwing', 'Throwing', 'Throwing']] as const
/** The skill each weapon base class gives. A weapon may override it. Wands are left out. */
const BASES: Record<string, string> = { BaseSword: 'Swords', BaseKnife: 'Swords', BaseAxe: 'Swords', BasePoleArm: 'Swords', BaseBashing: 'Macing', BaseStaff: 'Macing', BaseSpear: 'Fencing', BaseRanged: 'Archery', BaseThrown: 'Throwing' }
/** The code takes the body part from the client files, which are not here, so it is read from the class name. */
const PARTS: [string, RegExp][] = [
  ['head', /(Helm|Helmet|Coif|Cap|Kabuto|Jingasa|Hatsuburi|Hood|Circlet|Bascinet)$/], ['neck', /(Gorget|Mempo|Collar)$/],
  ['chest', /(Chest|Do|Bustier|NinjaJacket)$/], ['arms', /(Arms|HiroSode|Pauldrons)$/], ['gloves', /(Gloves|Mitts)$/], ['legs', /(Legs|Pants|Haidate|Skirt|Kilt|Shorts|Tonlet)$/],
]
const RESISTANCES = ['Physical', 'Fire', 'Cold', 'Poison', 'Energy']

export function uoItems(files: { name: string; code: string }[], sourceUrl: string): GameItem[] {
  const items: GameItem[] = []
  for (const { name: cls, code } of files) {
    const parent = new RegExp(`class\\s+${cls}\\s*:\\s*(\\w+)`).exec(code)?.[1]
    if (!parent || !/\[Constructable/.test(code) || /RequiredRace\b[^;]*?Race\.Elf|AllowMaleWearer\b[^;]*?return\s+false/.test(code)) continue
    const value = (prop: string) => { const m = new RegExp(`override\\s+\\w+\\s+${prop}\\b[\\s\\S]*?return\\s+(-?[\\d.]+)f?\\s*;`).exec(code); return m ? Number(m[1]) : 0 }
    const gargoyle = /RequiredRace\b[^;]*?Race\.Gargoyle/.test(code) || cls.startsWith('Gargish')
    const name = cls.replace(/([a-z])([A-Z])/g, '$1 $2')
    let kind: string, classes: string[], stats: Record<string, number>
    if (parent === 'BaseArmor') {
      const part = PARTS.find(([, match]) => match.test(cls))
      if (!part) continue
      kind = part[0]
      classes = SKILLS.map(([id]) => id).filter((id) => (id === 'throwing') === gargoyle)
      stats = Object.fromEntries(RESISTANCES.map((r) => [r.toLowerCase(), value(`Base${r}Resistance`)]))
    } else if (Object.hasOwn(BASES, parent)) {
      const skill = /DefSkill\b[\s\S]*?SkillName\.(\w+)/.exec(code)?.[1] ?? BASES[parent]
      // Gargoyle versions of human weapons repeat their numbers. Throwing has only gargoyle weapons.
      classes = SKILLS.filter(([, , key]) => key === skill && (key === 'Throwing' || !gargoyle)).map(([id]) => id)
      kind = 'weapon'
      stats = { damage_min: value('AosMinDamage'), damage_max: value('AosMaxDamage'), swing_seconds: value('MlSpeed') }
      if (!stats.damage_max || !stats.swing_seconds) continue
    } else continue
    const kept = nums(stats)
    if (classes.length && Object.keys(kept).length) items.push({ id: slugify(name), kind, name, stats: kept, effects: [], tags: [], sourceUrl, data: { classes } })
  }
  return [...SKILLS.map(([id, label]): GameItem => ({ id, kind: 'skill', name: label, stats: {}, effects: [], tags: [], sourceUrl })), ...uniqueIds(items)]
}

export async function ultimaOnline(): Promise<GameDataset> {
  const { sha, date, label } = await commit(REPO, BRANCH)
  const { tree, truncated } = await getJson<{ tree: { path: string }[]; truncated: boolean }>(`https://api.github.com/repos/${REPO}/git/trees/${sha}?recursive=1`)
  if (truncated) throw new Error('The file list of ServUO is incomplete')
  const wanted = new RegExp(`^${ROOT}/(Weapons|Armor)/(\\w+)\\.cs$`)
  const files: { name: string; code: string }[] = []
  for (const { path } of tree) {
    const name = wanted.exec(path)?.[2]
    if (name && !name.startsWith('Base')) files.push({ name, code: await getText(raw(REPO, sha, path)) })
  }
  const url = `https://github.com/${REPO}/tree/${sha}/${ROOT}`
  return { game: 'ultima-online', version: `${label} (${date}, branch ${BRANCH})`, generatedAt: new Date().toISOString(), aux: {}, items: uoItems(files, url),
    sources: [{ id: 'servuo', name: 'ServUO', url, type: 'public_dataset', licence: 'GPL-2.0 (repository). Ultima Online © Electronic Arts', reliability: 'medium', verifiedAt: today(), notes: `Item classes of an open-source server emulator at commit ${sha.slice(0, 10)}. They are not official game files.` }] }
}
