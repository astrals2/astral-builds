import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, commit, nums, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'MUnique/OpenMU', ROOT = 'src/Persistence/Initialization'
/** The last class of each line: it uses everything its earlier classes use. */
const MASTERS = [['GrandMaster', 'Grand Master'], ['BladeMaster', 'Blade Master'], ['HighElf', 'High Elf'], ['DuelMaster', 'Duel Master'], ['LordEmperor', 'Lord Emperor'], ['DimensionMaster', 'Dimension Master'], ['FistMaster', 'Fist Master']] as const
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

/** The C# flags enum, in the order it is written: each name may use the ones before it. */
function masks(code: string): Map<string, number> {
  const out = new Map<string, number>()
  for (const [, name, expr] of code.replace(/\/\/.*$/gm, '').matchAll(/(\w+)\s*=\s*([\w |]+?)\s*(?=[,}])/g))
    out.set(name!, expr!.split('|').map((t) => t.trim()).reduce((mask, t) => (mask | (/^\d/.test(t) ? Number(t.replace(/_/g, '')) : out.get(t) ?? 0)) >>> 0, 0))
  return out
}

export function muItems(files: string[], classCode: string, resx: string, sourceUrl: string): GameItem[] {
  const flags = masks(classCode)
  const flag = (n: string) => { const m = flags.get(n); if (m === undefined) throw new Error(`Unknown character class ${n}`); return m }
  const names = new Map([...resx.matchAll(/<data name="(\w+)"[^>]*>\s*<value>([^<]*)<\/value>/g)].map((m) => [m[1]!, clean(m[2], 80).replace(/&(\w+);/g, (all, e: string) => ENTITIES[e] ?? all)]))
  const items: GameItem[] = []
  for (const [, call, list] of files.join('\n').matchAll(/^\s*this\.Create(Weapon|Shield|Armor|Gloves|Boots)\((.*)\);/gm)) {
    const args = list!.split(',').map((a) => a.trim())
    const at = args.findIndex((a) => a.includes('ItemNames.'))
    if (at < 0) continue
    const name = names.get(/ItemNames\.(\w+)/.exec(args[at]!)![1]!)
    if (!name) continue
    let mask = args.at(-1)!.split('|').reduce((m, t) => (m | flag(t.trim().replace('CharacterClasses.', ''))) >>> 0, 0)
    const n = (i: number) => Number(args[i])
    let kind: string, stats: Record<string, number>, wide = false
    if (call === 'Weapon') {
      // Arrows and bolts are one row high.
      // Summoner books (group 5, off hand) go beside a stick, not in place of one.
      if (n(5) === 1 || (n(0) === 5 && n(2) === 1)) continue
      kind = 'weapon'; wide = n(4) > 1
      stats = { damage_min: n(at + 2), damage_max: n(at + 3), attack_speed: n(at + 4), magic_power: n(at + 6) }
    } else if (call === 'Shield') { kind = 'shield'; stats = { defense: n(at + 2), defense_rate: n(at + 3) } }
    else if (call === 'Armor') {
      const slot = n(1)
      kind = ({ 2: 'helm', 3: 'armor', 4: 'pants', 5: 'gloves', 6: 'boots' } as Record<number, string>)[slot]!
      stats = { defense: n(at + 2) }
      // The short form also lets magic gladiators wear what knights and wizards wear, except helms.
      if (args.length === 11 && slot !== 2 && mask & (flag('DarkKnight') | flag('DarkWizard'))) mask = (mask | flag('AllMGs')) >>> 0
    } else { kind = call!.toLowerCase(); stats = { defense: n(at + 2), ...(call === 'Gloves' && { attack_speed: n(at + 3) }) } }
    const classes = MASTERS.filter(([key]) => mask & (flags.get(key) ?? 0)).map(([, label]) => slugify(label))
    if (!kind || !classes.length) continue
    items.push({ id: slugify(name), kind, name, stats: nums(stats), effects: [], tags: [], sourceUrl, data: { classes, ...(wide && { wide }) } })
  }
  return [...MASTERS.map(([, label]): GameItem => ({ id: slugify(label), kind: 'class', name: label, stats: {}, effects: [], tags: [], sourceUrl })), ...uniqueIds(items)]
}

export async function muOnline(): Promise<GameDataset> {
  const { sha, date, label } = await commit(REPO, 'master')
  const file = (path: string) => getText(raw(REPO, sha, `${ROOT}/${path}`))
  const [weapons, armors, classes, names] = await Promise.all(['VersionSeasonSix/Items/Weapons.cs', 'VersionSeasonSix/Items/Armors.cs', 'CharacterClasses/CharacterClasses.cs', 'Properties/ItemNames.resx'].map(file))
  const url = `https://github.com/${REPO}/tree/${sha}/${ROOT}/VersionSeasonSix/Items`
  return { game: 'mu-online', version: `Season 6 Episode 3, ${label} (${date})`, generatedAt: new Date().toISOString(), aux: {}, items: muItems([weapons!, armors!], classes!, names!, url),
    sources: [{ id: 'openmu', name: 'OpenMU', url, type: 'public_dataset', licence: 'MIT, Copyright 2017 MUnique. MU Online © Webzen', reliability: 'medium', verifiedAt: today(), notes: 'Item definitions of an open-source server emulator for Season 6, rebuilt by the community. They are not official game files.' }] }
}
