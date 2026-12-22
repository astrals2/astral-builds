import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'heroespatchnotes/heroes-talents', url = `https://github.com/${REPO}`
const LEVELS = [1, 4, 7, 10, 13, 16, 20]
/** Item kinds allow only letters: one for each talent level, in order. */
export const TIERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
export interface Hero {
  name: string; role?: string
  abilities: Record<string, { name: string; description: string; hotkey?: string; abilityId: string }[]>
  talents: Record<string, { name: string; description: string; abilityLinks?: string[]; isQuest?: boolean }[]>
}

/** One hero: the basic abilities a talent build can follow, and every talent with the abilities the data links it to. */
export function heroItems(h: Hero, sourceUrl: string): GameItem[] {
  const hero = slugify(h.name), item = (i: Pick<GameItem, 'id' | 'kind' | 'name'> & Partial<GameItem>): GameItem => ({ stats: {}, effects: [], tags: [], sourceUrl, ...i })
  const abilities = Object.values(h.abilities).flat().filter((a) => ['Q', 'W', 'E'].includes(a.hotkey ?? ''))
  const skillId = new Map(abilities.map((a) => [a.abilityId, `${hero}-${slugify(a.name)}`]))
  const talents = Object.entries(h.talents).flatMap(([level, list]) => {
    const tier = LEVELS.indexOf(Number(level)) + 1
    return tier ? list.map((t) => item({ id: `${hero}-${level}-${slugify(t.name)}`, kind: `talent-${TIERS[tier - 1]}`, name: clean(t.name, 80), effects: [clean(t.description)], data: { classes: [hero], links: [...new Set((t.abilityLinks ?? []).flatMap((l) => skillId.get(l) ?? []))], quest: t.isQuest === true } })) : []
  })
  return [
    item({ id: hero, kind: 'hero', name: clean(h.name, 60), type: clean(h.role, 30) }),
    ...abilities.map((a) => item({ id: skillId.get(a.abilityId)!, kind: 'ability', name: clean(a.name, 80), type: a.hotkey, effects: [clean(a.description)], data: { classes: [hero] } })),
    ...talents,
  ]
}

export async function heroesOfTheStorm(): Promise<GameDataset> {
  const head = await commit(REPO, 'HEAD')
  const tree = await getJson<{ tree: { path: string }[] }>(`https://api.github.com/repos/${REPO}/git/trees/${head.sha}?recursive=1`)
  const out: GameItem[] = []
  for (const path of tree.tree.map((t) => t.path).filter((p) => /^hero\/[^/]+\.json$/.test(p))) out.push(...heroItems(await getJson<Hero>(raw(REPO, head.sha, path)), `${url}/blob/${head.sha}/${path}`))
  return { game: 'heroes-of-the-storm', version: `heroes-talents of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(out),
    sources: [{ id: 'heroes-talents', name: 'heroes-talents by Heroes Patch Notes', url, type: 'public_dataset', licence: 'MIT (repository). Heroes of the Storm © Blizzard Entertainment', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Heroes, abilities and talents. Newer balance patches may not be included.' }] }
}
