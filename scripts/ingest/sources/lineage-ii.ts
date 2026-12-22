import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, nums, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'pmbstyle/L2Solo', url = `https://github.com/${REPO}`
export const GRADES = ['none', 'd', 'c', 'b', 'a', 's']
const SLOT: Record<number, string> = { 1: 'earring', 3: 'necklace', 4: 'ring', 6: 'head', 7: 'weapon', 8: 'shield', 9: 'gloves', 10: 'chest', 11: 'legs', 12: 'feet', 14: 'weapon', 15: 'chest' }
interface Row { id: number; name: string; grade: string; kind: string; template?: { etc?: { slot?: number }; stats?: Record<string, number> } }

export async function lineage2(): Promise<GameDataset> {
  const [data, head] = await Promise.all([getJson<Record<string, Row>>(raw(REPO, 'HEAD', 'data/KnowledgeBase/items.json')), commit(REPO, 'HEAD')])
  const items: GameItem[] = [], seen = new Set<string>()
  for (const r of Object.values(data)) {
    const slot = r.template?.etc?.slot ?? -1, kind = SLOT[slot], s = r.template?.stats
    // Variants with a special ability carry " - " in the name and have the same numbers as the plain item.
    const name = clean(r.name, 90).replace(/ - .*$/, '')
    if (!kind || !s || !name || r.kind.endsWith('.Pet') || (s.pAtk ?? 0) > 1000 || seen.has(`${kind}/${name}`) || !GRADES.includes(r.grade)) continue
    const stats = nums({ p_atk: s.pAtk, m_atk: s.mAtk, atk_speed: s.atkSpd, crit: s.crit, p_def: s.pDef, m_def: s.mDef, max_mp: s.maxMp, evasion: s.evasion, accuracy: s.accur })
    // Armour rows repeat weapon fields at zero; a weapon keeps its attack speed and critical, nothing else does.
    if (kind !== 'weapon') { delete stats.atk_speed; delete stats.crit; delete stats.p_atk; delete stats.m_atk }
    if (!Object.keys(stats).length) continue
    seen.add(`${kind}/${name}`)
    items.push({ id: `${slugify(name)}-${r.id}`, kind, name, type: r.kind.split('.')[1], tags: [r.grade === 'none' ? 'No grade' : `${r.grade.toUpperCase()} grade`], stats, effects: [], sourceUrl: url, data: { grade: GRADES.indexOf(r.grade), ...(slot === 14 && { twoHanded: true }), ...(slot === 15 && { fullBody: true }) } })
  }
  return { game: 'lineage-ii', version: `L2Solo knowledge base of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'l2solo', name: 'L2Solo knowledge base', url, type: 'community_reference', licence: 'Apache-2.0 (repository, a fork of NodeL2). Lineage II © NCSOFT', reliability: 'low', publishedAt: head.date, verifiedAt: today(), notes: 'A community server emulator with classic-era items, not the official game.' }] }
}
