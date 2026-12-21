import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, nums, slugify, today } from '../util'

/* eslint-disable @typescript-eslint/no-explicit-any -- upstream payloads are untyped; output is validated by datasetSchema */
type Any = any
const materials = (c: Any) =>
  clean([...(c?.craftingMaterials ?? c?.materials ?? []), ...(c?.upgradeMaterials ?? [])].map((m: Any) => `${m.quantity}x ${m.item.name}`).join(', '), 1000) || undefined
const title = (s: string) => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export async function world(): Promise<GameDataset> {
  const base = 'https://mhw-db.com'
  const [weapons, armor, skills, decos, charms, sets] = await Promise.all(
    ['weapons', 'armor', 'skills', 'decorations', 'charms', 'armor/sets'].map((p) => getJson<Any[]>(`${base}/${p}`)))
  const items: GameItem[] = []
  const skillList = (list: Any[]) => list.map((s) => ({ name: s.skillName as string, level: s.level as number }))
  for (const w of weapons!) {
    // mhw-db lists sharpness for each Handicraft level: first entry = +0, last = +5.
    items.push({
      id: slugify(w.name), kind: 'weapon', name: w.name, type: title(w.type), rarity: String(w.rarity),
      stats: nums({ raw: w.attack.raw, display: w.attack.display, affinity: w.attributes?.affinity, defense: w.attributes?.defense,
        ...Object.fromEntries((w.elements ?? []).map((e: Any) => [`element_${e.type}${e.hidden ? '_hidden' : ''}`, e.damage / 10])) }),
      effects: [], tags: [w.damageType, w.elderseal && `elderseal ${w.elderseal}`].filter(Boolean),
      acquisition: materials(w.crafting), sourceUrl: `${base}/weapons/${w.id}`,
      data: { type: w.type, slots: (w.slots ?? []).map((s: Any) => s.rank), sharpness: w.durability ?? null, element: w.elements?.[0] ?? null },
    })
  }
  const setBonus = new Map((sets as Any[]).filter((s) => s.bonus).map((s) => [s.id, s.bonus]))
  for (const a of armor!) items.push({
    id: slugify(a.name), kind: a.type, name: a.name, type: `${title(a.rank)} rank`, rarity: String(a.rarity),
    stats: nums({ defense: a.defense.max, defense_base: a.defense.base, ...Object.fromEntries(Object.entries(a.resistances).map(([k, v]) => [`res_${k}`, v])) }),
    effects: a.skills.map((s: Any) => `${s.skillName} +${s.level}`), tags: [a.armorSet?.name].filter(Boolean),
    acquisition: materials(a.crafting), sourceUrl: `${base}/armor/${a.id}`,
    data: { rank: a.rank, slots: a.slots.map((s: Any) => s.rank), skills: skillList(a.skills), set: setBonus.has(a.armorSet?.id) ? setBonus.get(a.armorSet.id).name : null },
  })
  for (const c of charms!) for (const r of c.ranks) items.push({
    id: slugify(r.name), kind: 'charm', name: r.name, rarity: String(r.rarity), stats: {}, effects: r.skills.map((s: Any) => `${s.skillName} +${s.level}`),
    tags: [], acquisition: materials(r.crafting), sourceUrl: `${base}/charms/${c.id}`, data: { skills: skillList(r.skills) },
  })
  for (const d of decos!) items.push({
    id: slugify(d.name), kind: 'decoration', name: d.name, rarity: String(d.rarity), stats: { slot: d.slot }, effects: d.skills.map((s: Any) => `${s.skillName} +${s.level}`),
    tags: [], sourceUrl: `${base}/decorations/${d.id}`, data: { slot: d.slot, skills: skillList(d.skills) },
  })
  return {
    game: 'monster-hunter-world', version: 'Iceborne', generatedAt: today(), items,
    sources: [{ id: 'mhw-db', name: 'Monster Hunter: World API', url: 'https://docs.mhw-db.com/', type: 'public_dataset', licence: 'API code AGPL-3.0; no licence declared for the data', reliability: 'high', verifiedAt: today(), notes: 'Community-run API. Factual values only; images are not copied.' }],
    aux: {
      skills: Object.fromEntries(skills!.map((s) => [s.name, { description: clean(s.description, 300), ranks: s.ranks.map((r: Any) => ({ level: r.level, text: clean(r.description, 300), mods: Array.isArray(r.modifiers) ? {} : r.modifiers })) }])),
      sets: Object.fromEntries([...setBonus.values()].map((b) => [b.name, b.ranks.map((r: Any) => ({ pieces: r.pieces, skill: r.skill?.skillName ?? null, level: r.skill?.level ?? 0, text: clean(r.description, 300) }))])),
    },
  }
}

export async function wilds(): Promise<GameDataset> {
  const base = 'https://wilds.mhdb.io/en'
  const [weapons, armor, skills, decos, charms] = await Promise.all(
    ['weapons', 'armor', 'skills', 'decorations', 'charms'].map((p) => getJson<Any[]>(`${base}/${p}`)))
  const items: GameItem[] = []
  const skillList = (list: Any[]) => (list ?? []).map((s) => ({ name: s.skill.name as string, level: s.level as number }))
  const effects = (list: Any[]) => (list ?? []).map((s) => clean(`${s.skill.name} +${s.level}: ${s.description ?? ''}`, 400))
  for (const w of weapons!) {
    const special = (w.specials ?? []).find((s: Any) => !s.hidden)
    items.push({
      id: slugify(w.name), kind: 'weapon', name: w.name, type: title(w.kind), rarity: String(w.rarity), description: clean(w.description, 300),
      stats: nums({ raw: w.damage.raw, display: w.damage.display, affinity: w.affinity, defense: w.defenseBonus,
        ...Object.fromEntries((w.specials ?? []).map((s: Any) => [`${s.kind === 'element' ? 'element' : 'status'}_${s.element ?? s.status}${s.hidden ? '_hidden' : ''}`, s.damage.raw])) }),
      effects: effects(w.skills), tags: [w.series?.name].filter(Boolean), acquisition: materials(w.crafting), sourceUrl: `${base}/weapons/${w.id}`,
      data: { type: w.kind, slots: w.slots ?? [], sharpness: w.sharpness ? [w.sharpness] : null, skills: skillList(w.skills),
        element: special ? { type: special.element ?? special.status, kind: special.kind, damage: special.damage.raw * 10 } : null },
    })
  }
  for (const a of armor!) {
    const own = a.skills.filter((s: Any) => s.skill.kind === 'armor' || !s.setPiecesRequired)
    items.push({
      id: slugify(a.name), kind: a.kind === 'arms' ? 'gloves' : a.kind, name: a.name, type: `${title(a.rank)} rank`, rarity: String(a.rarity), description: clean(a.description, 300),
      stats: nums({ defense: a.defense.max, defense_base: a.defense.base, ...Object.fromEntries(Object.entries(a.resistances).map(([k, v]) => [`res_${k}`, v])) }),
      effects: effects(own), tags: [a.armorSet?.name].filter(Boolean), acquisition: materials(a.crafting), sourceUrl: `${base}/armor/${a.id}`,
      data: { rank: a.rank, slots: a.slots, skills: skillList(own), sets: [...new Set(a.skills.filter((s: Any) => s.skill.kind === 'set' || s.skill.kind === 'group').map((s: Any) => s.skill.name))] },
    })
  }
  for (const c of charms!) for (const r of c.ranks) items.push({
    id: slugify(r.name), kind: 'charm', name: r.name, rarity: String(r.rarity), stats: {}, effects: effects(r.skills), tags: [],
    acquisition: materials(r.crafting), sourceUrl: `${base}/charms/${c.id}`, data: { skills: skillList(r.skills) },
  })
  for (const d of decos!) items.push({
    id: slugify(d.name), kind: d.kind === 'weapon' ? 'weapon-decoration' : 'armor-decoration', name: d.name, rarity: String(d.rarity), stats: { slot: d.slot },
    effects: effects(d.skills), tags: [], sourceUrl: `${base}/decorations/${d.id}`, data: { slot: d.slot, skills: skillList(d.skills) },
  })
  const sets: Record<string, Any[]> = {}
  for (const s of skills!) if (s.kind === 'set' || s.kind === 'group')
    sets[s.name] = s.ranks.map((r: Any) => ({ pieces: r.setPiecesRequired, skill: r.name, level: r.level, text: clean(r.description, 300) }))
  return {
    game: 'monster-hunter-wilds', version: `API snapshot ${today()}`, generatedAt: today(), items,
    sources: [{ id: 'mhdb-wilds', name: 'Monster Hunter Wilds API (mhdb.io)', url: 'https://docs.wilds.mhdb.io/', type: 'public_dataset', licence: 'GPL-3.0 (mhdb-wilds-data repository)', reliability: 'high', verifiedAt: today(), notes: 'Community-run API. It does not report the game patch, so the snapshot date is used as the version.' }],
    aux: { sets, skills: Object.fromEntries(skills!.map((s) => [s.name, { description: clean(s.description, 300), kind: s.kind, ranks: s.ranks.map((r: Any) => ({ level: r.level, text: clean(r.description, 300) })) }])) },
  }
}
