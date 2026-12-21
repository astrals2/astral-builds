import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, nums, slugify, today } from '../util'

/* eslint-disable @typescript-eslint/no-explicit-any -- upstream payloads are untyped; output is validated by datasetSchema */
type Any = any
const TYPES = ['impact', 'puncture', 'slash', 'heat', 'cold', 'electricity', 'toxin', 'blast', 'radiation', 'gas', 'magnetic', 'viral', 'corrosive', 'void', 'tau', 'true']

export async function warframe(): Promise<GameDataset> {
  const base = 'https://raw.githubusercontent.com/WFCD/warframe-items/master'
  const [primary, secondary, melee, mods, frames] = await Promise.all(
    ['Primary', 'Secondary', 'Melee', 'Mods', 'Warframes'].map((f) => getJson<Any[]>(`${base}/data/json/${f}.json`)))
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
        data: { damage: nums(Object.fromEntries(TYPES.map((t) => [t, w.damage[t]]))), type: w.type, trigger: w.trigger ?? null, polarities: w.polarities ?? [] },
      })
    }
  for (const f of frames!) if (f.productCategory === 'Suits' || f.type === 'Warframe') items.push({
    id: slugify(f.name), kind: 'warframe', name: f.name, rarity: f.isPrime ? 'Prime' : undefined, description: clean(f.description, 400),
    stats: nums({ health: f.health, shield: f.shield, armor: f.armor, energy: f.power, sprint: f.sprintSpeed, mastery: f.masteryReq }),
    effects: (f.abilities ?? []).map((a: Any) => clean(`${a.name}: ${a.description}`, 400)), tags: [f.aura && `aura ${f.aura}`].filter(Boolean), sourceUrl: f.wikiaUrl,
  })
  // One name can cover the real mod, a weaker "Beginner" (Flawed) copy and an unreleased "Expert" copy.
  // Prefer the plain entry; fall back to the others only when it is the sole one.
  const tier = (m: Any) => (/Beginner/.test(m.uniqueName) ? 0 : /Expert/.test(m.uniqueName) && !/^Primed /.test(m.name) ? 1 : 2)
  const best = new Map<string, Any>()
  for (const m of mods!) {
    if (!/^(Primary|Secondary|Melee|Shotgun|Rifle|Pistol|Stance)? ?Mod$/.test(m.type ?? '') || !m.levelStats?.length || !m.compatName) continue
    if (/Stance|Riven|Conclave/i.test(`${m.type} ${m.name}`) || /PvP/i.test(m.uniqueName)) continue
    const key = `${m.name}|${m.type}`
    const old = best.get(key)
    if (!old || tier(m) > tier(old) || (tier(m) === tier(old) && m.fusionLimit > old.fusionLimit)) best.set(key, m)
  }
  for (const m of best.values()) {
    const top = (m.levelStats.at(-1).stats as string[]).flatMap((s) => s.split(/\\n|\n/)).map((s) => clean(s, 400)).filter(Boolean)
    items.push({
      id: slugify(m.name), kind: 'mod', name: m.name, type: m.compatName, rarity: m.rarity, stats: { drain: Math.abs(m.baseDrain) + m.fusionLimit, rank: m.fusionLimit },
      effects: top, tags: [m.type, m.polarity].filter(Boolean), acquisition: drops(m.drops), sourceUrl: m.wikiaUrl,
      data: { compat: m.compatName, modType: m.type, polarity: m.polarity },
    })
  }
  return {
    game: 'warframe', version: `warframe-items ${/^0\.0\.0/.test(pkg.version ?? '0.0.0') ? `of ${today()}` : pkg.version}`, generatedAt: today(), items, aux: {},
    sources: [{ id: 'wfcd', name: 'WFCD warframe-items', url: 'https://github.com/WFCD/warframe-items', type: 'public_dataset', licence: 'MIT', reliability: 'high', verifiedAt: today(), notes: "Built from Digital Extremes' public export plus drop tables." }],
  }
}
