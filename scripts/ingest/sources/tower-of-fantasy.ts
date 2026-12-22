import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson, getText } from '../http'
import { constants, type Literal } from '../js'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'apache1123/tof-tools', url = `https://github.com/${REPO}`, DIR = 'src/definitions'
interface Part { value: number; elementalTypes?: string[]; restrictedTo?: { weapon?: string; attackType?: string } }
interface Source { id: string; displayName: string; description?: string; maxStacks: number; minMatrixPieces?: number; starRequirement?: { minStarRequirement: number; maxStarRequirement: number }; requirements?: { activeWeapon?: { is?: string; isNot?: string }; activeBuff?: string; teamRequirements?: { anyWeapon?: string[]; weaponResonance?: { is?: string; isNot?: string }; elementalWeapons?: { numOfElementalWeapons?: { element: string; numOfWeapons: number }[]; numOfNotElementalWeapons?: { notElement: string; numOfWeapons: number }; numOfDifferentElementalTypes?: number } } }; [kind: string]: unknown }
interface Entry { id: string; displayName?: string; weaponDisplayName?: string; type?: string; resonanceElements?: string[]; damageElement?: string; buffs: Source[] }
const KINDS: Record<string, string> = { baseAttackBuffs: 'flat', attackPercentBuffs: 'attack', elementalDamageBuffs: 'element', finalDamageBuffs: 'final', critRateBuffs: 'rate', critDamageBuffs: 'critical' }
const LABEL: Record<string, string> = { flat: 'attack', attack: 'attack', element: 'elemental damage', final: 'final damage', rate: 'critical rate', critical: 'critical damage' }

const buffs = (e: Entry) => e.buffs.map((b) => {
  const t = b.requirements?.teamRequirements, w = t?.elementalWeapons
  const parts = Object.entries(KINDS).flatMap(([k, kind]) => ((b[k] as Part[] | undefined) ?? []).filter((p) => !p.restrictedTo?.attackType).map((p) => ({ kind, value: p.value * b.maxStacks, ...(p.elementalTypes && p.elementalTypes.length < 5 && { elements: p.elementalTypes }), ...(p.restrictedTo?.weapon && { main: slugify(p.restrictedTo.weapon) }) })))
  return { id: b.id, ...(b.minMatrixPieces && { pieces: b.minMatrixPieces }), stars: b.starRequirement ? [b.starRequirement.minStarRequirement, b.starRequirement.maxStarRequirement] : [0, 6], parts, ...(b.requirements?.activeWeapon?.is && { main: slugify(b.requirements.activeWeapon.is) }), ...(b.requirements?.activeWeapon?.isNot && { notMain: slugify(b.requirements.activeWeapon.isNot) }), ...(t?.anyWeapon && { any: t.anyWeapon.map(slugify) }), ...(t?.weaponResonance?.is && { resonance: t.weaponResonance.is }), ...(t?.weaponResonance?.isNot && { notResonance: t.weaponResonance.isNot }), ...(w?.numOfElementalWeapons && { count: w.numOfElementalWeapons.map((x) => [x.element, x.numOfWeapons]) }), ...(w?.numOfNotElementalWeapons && { others: [w.numOfNotElementalWeapons.notElement, w.numOfNotElementalWeapons.numOfWeapons] }), ...(w?.numOfDifferentElementalTypes && { different: w.numOfDifferentElementalTypes }) }
}).filter((b) => b.parts.length)
export type Buff = ReturnType<typeof buffs>[number]
const effects = (e: Entry) => {
  const list = buffs(e)
  return list.map((b) => {
    const text = clean(e.buffs.find((x) => x.id === b.id)?.description ?? '', 300), number = b.parts.map((p) => `+${p.kind === 'flat' ? p.value : `${Math.round(p.value * 1000) / 10}%`} ${p.elements ? `${p.elements.join(', ').toLowerCase()} ` : ''}${LABEL[p.kind]}`).join(', '), stars = b.stars[0] === 0 && b.stars[1] === 6 ? '' : b.stars[0] === b.stars[1] ? `${b.stars[0]} stars: ` : b.stars[0] === 0 ? `Up to ${b.stars[1]} stars: ` : `From ${b.stars[0]} stars: `
    return `${b.pieces ? `${b.pieces} pieces, ` : ''}${stars}${number}${text ? `. ${text}` : ''}`
  })
}

export async function towerOfFantasy(): Promise<GameDataset> {
  const head = await commit(REPO, 'HEAD'), tree = await getJson<{ tree: { path: string }[] }>(`https://api.github.com/repos/${REPO}/git/trees/${head.sha}?recursive=1`)
  const paths = tree.tree.map((t) => t.path).filter((p) => new RegExp(`^${DIR}/(?:(?:weapons|matrices|simulacra)/definitions/[^/]+|team-buffs)\\.ts$`).test(p) && !p.endsWith('.test.ts')), files = new Map<string, string>()
  for (let i = 0; i < paths.length; i += 4) await Promise.all(paths.slice(i, i + 4).map(async (p) => void files.set(p, await getText(raw(REPO, head.sha, p)))))
  const read = (folder: string) => {
    // A variant spreads the constants of its base weapon, so bases are read first.
    const list = paths.filter((p) => p.startsWith(`${DIR}/${folder}/`)).sort((a, b) => Number(b.includes('-base')) - Number(a.includes('-base'))), known: Record<string, Literal> = {}, out: Entry[] = []
    for (const p of list) { const c = constants(files.get(p)!, known); Object.assign(known, c); out.push(...(Object.values(c) as unknown as Entry[]).filter((x) => x?.id && Array.isArray(x.buffs) && !('triggeredBy' in x))) }
    return out
  }
  const base = { sourceUrl: url, tags: [] as string[], stats: {} }, named = (id: string) => /^(.*?) \((.*-.*|Altered)\)$/.exec(id)
  const items: GameItem[] = [
    ...read('weapons').map((w): GameItem => { const form = named(w.id), weapon = clean(w.weaponDisplayName ?? w.id, 60).replace(/ \(.*\)$/, ''); return { ...base, id: slugify(w.id), kind: 'weapon', name: `${weapon} (${form ? `${form[1]}, ${form[2]}` : w.id})`, type: w.type!, tags: [w.damageElement!, ...(w.resonanceElements ?? []).filter((x) => x !== w.damageElement)], effects: effects(w), data: { element: w.damageElement!, elements: w.resonanceElements ?? [], buffs: buffs(w), unique: slugify(form?.[1] ?? w.id) } } }),
    ...read('matrices').map((m): GameItem => ({ ...base, id: `matrix-${slugify(m.id)}`, kind: 'matrix', name: `${clean(m.displayName ?? m.id, 60)} matrices (2)`, effects: effects(m), data: { buffs: buffs(m) } })),
    ...read('simulacra').map((s): GameItem => ({ ...base, id: `trait-${slugify(s.id)}`, kind: 'trait', name: `${clean(s.displayName ?? s.id, 60)} trait`, effects: effects(s), data: { buffs: buffs(s) } })),
  ]
  const team = constants(files.get(`${DIR}/team-buffs.ts`)!).teamBuffs as unknown as Source[]
  return { game: 'tower-of-fantasy', version: `Tool data of ${head.date}`, generatedAt: new Date().toISOString(), aux: { team: buffs({ id: 'team', buffs: team }) }, items: uniqueIds(items),
    sources: [{ id: 'tof-tools', name: 'Tower of Fantasy damage tools by apache1123', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Hotta Studio', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Damage buffs typed in by the author of the tool. Some entries carry no buff because the author has not modelled it yet.' }] }
}
