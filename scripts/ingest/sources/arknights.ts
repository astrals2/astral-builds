import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, nums, slugify, today, uniqueIds } from '../util'

const WIKI = 'https://prts.wiki', API = `${WIKI}/api.php?action=query&format=json&formatversion=2`
const DELAY = 3000
const CLASSES: Record<string, string> = { 先锋: 'Vanguard', 近卫: 'Guard', 重装: 'Defender', 狙击: 'Sniper', 术师: 'Caster', 医疗: 'Medic', 辅助: 'Supporter', 特种: 'Specialist' }
const STATS = [['生命上限', 'hp'], ['攻击', 'atk'], ['防御', 'def'], ['法术抗性', 'res']] as const
const MODULE: Record<string, string> = { max_hp: 'hp', atk: 'atk', def: 'def', magic_resistance: 'res', attack_speed: 'attack_speed', cost: 'cost', block_cnt: 'block' }

const fields = (block: string) => new Map([...block.matchAll(/^\|\s*([^=\n|]+?)\s*=(.*)$/gm)].map((m) => [m[1]!, m[2]!.trim()]))
const templates = (content: string, name: string) => [...content.matchAll(new RegExp(`\\{\\{(?:${name})\\s*\\n[\\s\\S]*?\\n\\}\\}`, 'g'))].map((m) => fields(m[0]))
/** `18→20` is the value before and after promotion: the last one applies. */
const num = (v: string | undefined) => { const n = Number((v ?? '').split('→').at(-1)!.replace(/s$/, '')); return v && Number.isFinite(n) ? n : undefined }

export function arknightsItems(pages: string[]): GameItem[] {
  const operators: { item: GameItem; extra: GameItem[] }[] = []
  for (const content of pages) {
    const [info] = templates(content, 'CharinfoV2'), [stats] = templates(content, '属性')
    const name = clean(info?.get('干员外文名'), 60), role = CLASSES[info?.get('职业') ?? '']
    if (!info || !stats || !name || !role) continue
    const elite = [2, 1, 0].find((e) => num(stats.get(`精英${e}_满级_攻击`)) !== undefined)
    if (elite === undefined) continue
    const own: Record<string, number | undefined> = Object.fromEntries(STATS.map(([from, to]) => { const v = num(stats.get(`精英${elite}_满级_${from}`)); return [to, v === undefined ? undefined : v + (num(stats.get(`信赖加成_${from}`)) ?? 0)] }))
    const rarity = num(info.get('稀有度'))
    Object.assign(own, { cost: num(stats.get('部署费用')), block: num(stats.get('阻挡数')), interval: num(stats.get('攻击速度')), rarity: rarity === undefined ? undefined : rarity + 1 })
    const sourceUrl = `${WIKI}/w/${encodeURIComponent(info.get('干员名') ?? name)}`
    const item: GameItem = { id: '', kind: 'operator', name, type: role, stats: nums(own), effects: [], tags: [role], sourceUrl, data: { elite } }
    const extra: GameItem[] = []
    for (const s of templates(content, '技能2?')) {
      const skill = clean(s.get('技能名en'), 80)
      if (!skill) continue
      // Mastery 3 where the skill has it, otherwise level 7, the highest a low-rarity skill reaches.
      const at = (what: string) => num(s.get(`技能专精3${what}`)) ?? num(s.get(`技能7${what}`))
      extra.push({ id: '', kind: 'skill', name: skill, stats: nums({ sp_initial: at('初始'), sp_cost: at('消耗'), duration: at('持续') }), effects: [], tags: [], sourceUrl })
    }
    // The badge every operator has carries no type; the data lines follow the order of the real modules.
    templates(content, '模组').filter((m) => m.get('类型')).forEach((m, n) => {
      const bonus = (stats.get(`模组${n + 1}数据`) ?? '').split(';').flatMap((p) => { const [k = '', v] = p.split(':'); return MODULE[k] && num(v) !== undefined ? [[MODULE[k]!, num(v)!] as const] : [] })
      if (bonus.length) extra.push({ id: '', kind: 'module', name: `${name} module ${clean(m.get('类型'), 20)}`, stats: nums(Object.fromEntries(bonus)), effects: [], tags: [], sourceUrl })
    })
    operators.push({ item, extra })
  }
  // Operators that share a name are told apart by class.
  const names = operators.map((o) => o.item.name)
  operators.forEach((o) => { if (names.indexOf(o.item.name) !== names.lastIndexOf(o.item.name)) o.item.name = `${o.item.name} (${o.item.type})` })
  operators.sort((a, b) => a.item.name.localeCompare(b.item.name))
  const heads = uniqueIds(operators.map((o) => ({ ...o.item, id: slugify(o.item.name) })))
  return uniqueIds(operators.flatMap((o, n) => [heads[n]!, ...o.extra.map((x) => ({ ...x, id: `${heads[n]!.id}-${slugify(x.name)}`, data: { classes: [heads[n]!.id] } }))]))
}

interface Members { query: { categorymembers: { title: string }[] }; continue?: unknown }
interface Pages { query: { pages: { revisions?: { slots: { main: { content: string } } }[] }[] }; continue?: unknown }

export async function arknights(): Promise<GameDataset> {
  const wait = () => new Promise((r) => setTimeout(r, DELAY))
  const found = await getJson<Members>(`${API}&list=categorymembers&cmtitle=Category:${encodeURIComponent('干员')}&cmlimit=500`)
  if (found.continue) throw new Error('The operator list no longer fits in one response')
  const titles = found.query.categorymembers.map((m) => m.title), contents: string[] = []
  for (let i = 0; i < titles.length; i += 20) {
    await wait()
    const batch = await getJson<Pages>(`${API}&prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(titles.slice(i, i + 20).join('|'))}`)
    // A response that stops early would drop operators without a sign of it.
    if (batch.continue) throw new Error('The wiki cut a batch of pages short: ask for fewer at a time')
    contents.push(...batch.query.pages.flatMap((p) => p.revisions?.map((r) => r.slots.main.content) ?? []))
  }
  return { game: 'arknights', version: `PRTS wiki of ${today()}`, generatedAt: new Date().toISOString(), aux: {}, items: arknightsItems(contents),
    sources: [{ id: 'prts', name: 'PRTS wiki', url: WIKI, type: 'community_reference', licence: 'CC BY-NC-SA 4.0 (https://creativecommons.org/licenses/by-nc-sa/4.0/). Arknights © Hypergryph', reliability: 'medium', verifiedAt: today(), notes: 'Chinese server values: highest elite stage at maximum level with full trust. Potential and skill descriptions are not included.' }] }
}
