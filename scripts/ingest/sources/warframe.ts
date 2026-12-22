import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, nums, slugify, today } from '../util'

/* eslint-disable @typescript-eslint/no-explicit-any -- upstream payloads are untyped; output is validated by datasetSchema */
type Any = any
const EXTRA = 'https://raw.githubusercontent.com/calamity-inc/warframe-public-export-plus/senpai'
const TYPES = ['impact', 'puncture', 'slash', 'heat', 'cold', 'electricity', 'toxin', 'blast', 'radiation', 'gas', 'magnetic', 'viral', 'corrosive', 'void', 'tau', 'true']

export async function warframe(): Promise<GameDataset> {
  const base = 'https://raw.githubusercontent.com/WFCD/warframe-items/master'
  const [primary, secondary, melee, mods, frames, arcanes] = await Promise.all(
    ['Primary', 'Secondary', 'Melee', 'Mods', 'Warframes', 'Arcanes'].map((f) => getJson<Any[]>(`${base}/data/json/${f}.json`)))
  // warframe-items does not say which stances a melee weapon takes; this export does.
  const [weaponExport, upgradeExport] = await Promise.all(['ExportWeapons', 'ExportUpgrades'].map((f) => getJson<Any>(`${EXTRA}/${f}.json`)))
  const stanceTags = (o: Any) => ((o?.compatibilityTags ?? []) as string[]).filter((t) => /STANCE$|^BAYONET$/.test(t))
  const pkg = await getJson<Any>(`${base}/package.json`).catch(() => ({ version: 'master' }))
  const items: GameItem[] = []
  // Upstream mixes fractions and percentages in `chance`, so rates are not published; locations are.
  const drops = (d: Any[]) => clean([...new Set((d ?? []).map((x) => x.location))].slice(0, 6).join("; "), 900) || undefined
  for (const [kind, list] of [['primary', primary], ['secondary', secondary], ['melee', melee]] as const)
    for (const w of list!) {
      // Void-only guns belong to the Drifter and take no Warframe mods.
      if (!w.damage?.total || !w.fireRate || w.damage.void === w.damage.total) continue
      items.push({
        id: slugify(w.name), kind, name: w.name, type: w.type, rarity: w.isPrime ? 'Prime' : undefined, description: clean(w.description, 400),
        stats: nums({ damage: w.damage.total, crit_chance: w.criticalChance * 100, crit_mult: w.criticalMultiplier, status_chance: w.procChance * 100,
          fire_rate: w.fireRate, magazine: w.magazineSize, reload: w.reloadTime, multishot: w.multishot, mastery: w.masteryReq, disposition: w.disposition }),
        effects: [], tags: [...(w.tags ?? []), w.trigger].filter(Boolean).slice(0, 10), sourceUrl: w.wikiaUrl, acquisition: drops((w.components ?? []).flatMap((c: Any) => c.drops ?? [])),
        data: { damage: nums(Object.fromEntries(TYPES.map((t) => [t, w.damage[t]]))), type: w.type, trigger: w.trigger ?? null, polarities: w.polarities ?? [], ...(kind === 'melee' && { stances: stanceTags(weaponExport[w.uniqueName]), stancePolarity: w.stancePolarity ?? null }) },
      })
    }
  for (const f of frames!) if (f.productCategory === 'Suits' || f.type === 'Warframe') items.push({
    id: slugify(f.name), kind: 'warframe', name: f.name, rarity: f.isPrime ? 'Prime' : undefined, description: clean(f.description, 400),
    stats: nums({ health: f.health, shield: f.shield, armor: f.armor, energy: f.power, sprint: f.sprintSpeed, mastery: f.masteryReq }),
    effects: (f.abilities ?? []).map((a: Any) => clean(`${a.name}: ${a.description}`, 400)), tags: [f.aura && `aura ${f.aura}`].filter(Boolean), sourceUrl: f.wikiaUrl, data: { aura: f.aura ?? null },
  })
  // One name can cover the real mod, a weaker "Beginner" (Flawed) copy and an unreleased "Expert" copy.
  // Prefer the plain entry; fall back to the others only when it is the sole one.
  const tier = (m: Any) => (/Beginner/.test(m.uniqueName) ? 0 : /Expert/.test(m.uniqueName) && !/^Primed /.test(m.name) ? 1 : 2)
  const best = new Map<string, Any>()
  for (const m of mods!) {
    if (!/^(Primary|Secondary|Melee|Shotgun|Rifle|Pistol|Stance|Warframe)? ?Mod$/.test(m.type ?? '') || (!m.levelStats?.length && m.type !== 'Stance Mod') || !m.compatName) continue
    if (/Riven|Conclave/i.test(`${m.type} ${m.name}`) || /PvP/i.test(m.uniqueName) || (m.type === 'Warframe Mod' && /^(Parazon|Melee)$/.test(m.compatName))) continue
    const key = `${m.name}|${m.type}`
    const old = best.get(key)
    if (!old || tier(m) > tier(old) || (tier(m) === tier(old) && m.fusionLimit > old.fusionLimit)) best.set(key, m)
  }
  // "On Kill:" opens a block of conditional lines, so each block starts with its own line.
  const lines = (list: string[]) => list.flatMap((t) => t.split(/\\n|\n/)).map((t) => clean(t, 400)).filter(Boolean)
  for (const m of best.values()) {
    const kind = m.type === 'Stance Mod' ? 'stance' : m.type !== 'Warframe Mod' ? 'mod' : m.compatName === 'AURA' ? 'aura' : 'frame-mod', drain = Math.abs(m.baseDrain) + m.fusionLimit
    items.push({
      id: slugify(m.name), kind, name: m.name, type: m.compatName, rarity: m.rarity, stats: { ...(kind === 'stance' || kind === 'aura' ? { capacity: drain } : { drain }), rank: m.fusionLimit },
      effects: m.levelStats?.length ? lines(m.levelStats.at(-1).stats) : [clean(m.description, 400)].filter(Boolean), tags: [m.type, m.polarity].filter(Boolean), acquisition: drops(m.drops), sourceUrl: m.wikiaUrl,
      data: { compat: m.compatName, modType: m.type, polarity: m.polarity, ...(m.isUtility && { exilus: true }), ...(kind === 'stance' && { stances: stanceTags(upgradeExport[m.uniqueName]) }) },
    })
  }
  const seen = new Set<string>()
  for (const a of arcanes!) {
    const fits = /^(Primary|Secondary|Melee|Bow|Shotgun|Warframe) Arcane$/.exec(a.type ?? '')?.[1]
    if (!fits || !a.levelStats?.length || seen.has(a.name)) continue
    seen.add(a.name)
    // Upstream repeats permanent bonuses: once inside the "On Kill:" block and once alone. Keep them apart, permanent first.
    const parts = (a.levelStats.at(-1).stats as string[]).map((t) => lines([t])), alone = new Set(parts.filter((x) => x.length === 1).map((x) => x[0]!))
    const blocks = parts.filter((x) => x.length > 1).flatMap((x) => x.filter((l) => !alone.has(l)))
    items.push({ id: slugify(a.name), kind: fits === 'Warframe' ? 'frame-arcane' : 'weapon-arcane', name: a.name, type: a.type, rarity: a.rarity, stats: { rank: a.levelStats.length - 1 }, effects: [...alone, ...blocks], tags: [], acquisition: drops(a.drops), sourceUrl: a.wikiaUrl, data: { fits: /^Shotgun /.test(a.name) ? 'Shotgun' : fits } })
  }
  return {
    game: 'warframe', version: `warframe-items ${/^0\.0\.0/.test(pkg.version ?? '0.0.0') ? `of ${today()}` : pkg.version}`, generatedAt: today(), items, aux: {},
    sources: [{ id: 'wfcd', name: 'WFCD warframe-items', url: 'https://github.com/WFCD/warframe-items', type: 'public_dataset', licence: 'MIT', reliability: 'high', verifiedAt: today(), notes: "Built from Digital Extremes' public export plus drop tables." },
      { id: 'export-plus', name: 'warframe-public-export-plus', url: 'https://github.com/calamity-inc/warframe-public-export-plus', type: 'public_dataset', licence: 'MIT', reliability: 'high', verifiedAt: today(), notes: 'Used only for which stances each melee weapon takes.' }],
  }
}
