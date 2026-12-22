import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, nums, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'palsphere/palsphere-data', url = 'https://palsphere.app'
export const WORK: Record<string, string> = { Handiwork: 'handiwork', Gathering: 'gathering', Logging: 'logging', Transport: 'transport', Planting: 'planting', Medicine: 'medicine', Mining: 'mining', Watering: 'watering', Kindling: 'kindling', Farming: 'farming', Cooling: 'cooling', Generating: 'generating' }
interface Species { displayName: string; isPlayable: boolean; isInPaldeck: boolean; elements: string[]; rarity: number; stats: Record<string, number>; workSuitability: { label: string; level: number }[]; partnerSkill?: { title?: string; description?: string }; hasSaddle?: boolean; travelType?: string }

export async function palworld(): Promise<GameDataset> {
  const [data, head] = await Promise.all([getJson<{ gameVersion: string; species: Species[] }>(raw(REPO, 'HEAD', 'data/species.json')), commit(REPO, 'HEAD')])
  const items: GameItem[] = data.species.filter((s) => s.isPlayable && s.isInPaldeck).map((s) => ({
    id: slugify(s.displayName), kind: 'pal', name: clean(s.displayName, 60), type: s.elements[0], sourceUrl: url,
    tags: [...s.elements, ...(s.hasSaddle ? ['Saddle'] : [])],
    stats: nums({ hp: s.stats.hp, attack: s.stats.shotAttack, melee: s.stats.meleeAttack, defense: s.stats.defense, run_speed: s.stats.runSpeed, ride_speed: s.hasSaddle ? s.stats.rideSprintSpeed : 0, ...Object.fromEntries(s.workSuitability.map((w) => [WORK[w.label] ?? w.label, w.level])) }),
    effects: s.partnerSkill?.description ? [clean(`${s.partnerSkill.title}: ${s.partnerSkill.description}`, 500)] : [],
    data: { elements: s.elements, unique: slugify(s.displayName), ...(s.hasSaddle && { travel: s.travelType }) },
  }))
  return { game: 'palworld', version: data.gameVersion, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'palsphere', name: 'PalSphere data', url, type: 'public_dataset', licence: 'PalSphere Data License: non-commercial use with credit and a link to palsphere.app. Palworld © Pocketpair', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Species statistics, work suitability and partner skills, extracted from the game by PalSphere.' }] }
}
