import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, raw, slugify, today } from '../util'

const REPO = 'p3hndrx/MLBB-API', url = `https://github.com/${REPO}`
interface Passive { unique_passive_name?: string; passive_name?: string; active_name?: string; description: string }
interface Item { item_name: string; item_tier: string; item_category: string; data: { cost: string; modifiers: Record<string, string>[]; active: Passive[]; passive: Passive[]; unique_passive: Passive[] }[] }
interface Hero { hero_name: string; class: string; laning: string[]; skills: { skill_name: string; description: string }[]; attributes: Record<string, number> }

export async function mobileLegends(): Promise<GameDataset> {
  const [items, heroes, head] = await Promise.all([getJson<{ patch: string; revdate: string; data: Item[] }>(raw(REPO, 'main', 'v1/item-meta-final.json')), getJson<{ data: Hero[] }>(raw(REPO, 'main', 'v1/hero-meta-final.json')), commit(REPO, 'main')])
  const out: GameItem[] = []
  for (const h of heroes.data) {
    if (!h.hero_name || /^(null|none)$/i.test(h.hero_name)) continue
    const text = h.skills.map((s) => s.description).join(' '), count = (r: RegExp) => (text.match(r) ?? []).length
    out.push({ id: slugify(h.hero_name), kind: 'hero', name: h.hero_name, type: clean(h.class), effects: h.skills.filter((s) => s.description && s.description !== 'null').map((s) => clean(`${s.skill_name}: ${s.description}`)), tags: [], stats: {}, sourceUrl: url,
      // Which attack stat the hero's own skills name more often.
      data: { leaning: count(/Magic Power/g) > count(/Physical Attack/g) ? 'magic' : 'physical' } })
  }
  for (const i of items.data) {
    const d = i.data[0]!, boots = i.item_category === 'Movement', stats: Record<string, number> = { gold: Number(d.cost) || 0 }
    if (i.item_tier !== '3' || (stats.gold! < 1500 && !boots)) continue
    for (const m of d.modifiers) for (const [k, v] of Object.entries(m)) { const n = Number.parseFloat(v); if (Number.isFinite(n) && n) stats[k === 'movement_speed' && v.includes('%') ? 'movement_speed_pct' : k === 'penetration' ? 'magic_pen' : k] = n }
    const lines = [...d.unique_passive, ...d.passive, ...d.active].map((p) => [p.unique_passive_name ?? p.passive_name ?? p.active_name, p.description]).filter(([n, t]) => t && t !== 'null' && n !== undefined)
    for (const [, t] of lines) {
      const more = /^(?:Increase )?(?:\+\d+% )?(Physical|Magic) Penetration by (\d+)%/i.exec(t!), plain = /\+(\d+)(%?) (Physical|Magic) Penetration/.exec(t!)
      if (more) stats[`${more[1]!.toLowerCase()}_pen_pct`] = Number(more[2])
      if (plain) stats[`${plain[3]!.toLowerCase()}_pen${plain[2] ? '_pct' : ''}`] = Number(plain[1])
    }
    out.push({ id: slugify(i.item_name), kind: boots ? 'boots' : 'item', name: clean(i.item_name), type: i.item_category, effects: lines.map(([n, t]) => clean(`${n}: ${t}`)), tags: [], stats, sourceUrl: url, data: { unique: slugify(i.item_name) } })
  }
  return { game: 'mobile-legends-bang-bang', version: `${clean(items.patch)} (${head.label})`, generatedAt: new Date().toISOString(), aux: {}, items: out,
    sources: [{ id: 'mlbb-api', name: 'MLBB-API', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Moonton', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Kept by hand by the community. Hero base stats and critical chance are not in it.' }] }
}
