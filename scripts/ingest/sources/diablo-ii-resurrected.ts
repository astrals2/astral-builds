import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, nums, raw, round, slugify, today, uniqueIds } from '../util'

const REPO = 'blizzhackers/d2data', url = `https://github.com/${REPO}`
type Row = Record<string, string | number | undefined>
type Table = Record<string, Row>
const CLASSES = ['ama', 'sor', 'nec', 'pal', 'bar', 'dru', 'ass', 'war']
/** Property codes of the game -> our stats. Every code that is not here is shown as text and never counted. */
const PROP: Record<string, string> = {
  allskills: 'all_skills', str: 'str', dex: 'dex', vit: 'vit', enr: 'energy', hp: 'life', 'hp%': 'life_pct', mana: 'mana', 'mana%': 'mana_pct', ac: 'defence', 'ac-hth': 'defence_melee', 'ac-miss': 'defence_missile', 'red-dmg': 'dr_flat', 'red-dmg%': 'dr_pct', 'red-mag': 'mdr_flat',
  'res-fire': 'res_fire', 'res-cold': 'res_cold', 'res-ltng': 'res_light', 'res-pois': 'res_poison', 'res-fire-max': 'max_fire', 'res-cold-max': 'max_cold', 'res-ltng-max': 'max_light', 'res-pois-max': 'max_poison',
  'mag%': 'mf', 'gold%': 'gold', lifesteal: 'life_leech', manasteal: 'mana_leech', crush: 'crushing', deadly: 'deadly', openwounds: 'open_wounds', att: 'attack_rating', 'dmg-min': 'dmg_min', 'dmg-max': 'dmg_max', regen: 'replenish', 'regen-mana': 'mana_regen', addxp: 'experience', ease: 'ease',
  'extra-fire': 'extra_fire', 'extra-cold': 'extra_cold', 'extra-ltng': 'extra_light', 'extra-pois': 'extra_poison', 'extra-mag': 'extra_magic', 'pierce-fire': 'pierce_fire', 'pierce-cold': 'pierce_cold', 'pierce-ltng': 'pierce_light', 'pierce-pois': 'pierce_poison', 'pierce-mag': 'pierce_magic',
}
for (const [code, id] of [['swing', 'ias'], ['cast', 'fcr'], ['balance', 'fhr'], ['move', 'frw'], ['block', 'block']] as const) for (const n of [1, 2, 3]) PROP[`${code}${n}`] = id
const KIND: Record<string, string> = { helm: 'helm', tors: 'armor', shld: 'shield', glov: 'gloves', boot: 'boots', belt: 'belt', ring: 'ring', amul: 'amulet', weap: 'weapon', char: 'charm' }
interface Prop { code: string; par: string | number | undefined; min: number; max: number }

export async function diablo2Resurrected(): Promise<GameDataset> {
  const at = (f: string) => getJson<Table>(raw(REPO, 'master', `json/${f}.json`))
  const [weapons, armor, misc, uniques, setItems, sets, stats, gems, runewords, properties, types, skills, difficulty, strings, head] = await Promise.all([...['weapons', 'armor', 'misc', 'uniqueitems', 'setitems', 'sets', 'charstats', 'gems', 'runes', 'properties', 'itemtypes', 'skills', 'difficultylevels'].map(at), getJson<Record<string, string>>(raw(REPO, 'master', 'json/allstrings-eng.json')), commit(REPO, 'HEAD')] as const) as [Table, Table, Table, Table, Table, Table, Table, Table, Table, Table, Table, Table, Table, Record<string, string>, Awaited<ReturnType<typeof commit>>]
  const bases = new Map([weapons, armor, misc].flatMap((t) => Object.values(t)).map((b) => [String(b.code), b])), type = new Map(Object.values(types).map((t) => [String(t.Code), t])), prop = new Map(Object.values(properties).map((p) => [String(p.code), p])), gem = new Map(Object.values(gems).map((g) => [String(g.code), g]))
  const n = (v: unknown) => (typeof v === 'number' ? v : 0), title = (s: string) => clean(strings[s] ?? s, 80)
  const skill = new Map(Object.values(skills).map((x) => [Number(x['*Id']), String(x.skill)])), named = (p: Prop) => (typeof p.par === 'string' && Number.isNaN(Number(p.par)) ? p.par : (skill.get(Number(p.par)) ?? 'a skill'))
  /** A type and every type it belongs to. */
  const family = (code: string): string[] => { const t = type.get(code); return t ? [code, ...[t.Equiv1, t.Equiv2].filter(Boolean).flatMap((c) => family(String(c)))] : [] }
  const kindOf = (code: string) => family(code).map((c) => KIND[c]).find(Boolean), classOf = (code: string) => family(code).map((c) => type.get(c)?.Class).find(Boolean) as string | undefined
  const list = (r: Row, name: string, par: string, min: string, max: string, count: number): Prop[] => Array.from({ length: count }, (_, i) => i + 1).flatMap((i) => { const code = r[name.replace('#', String(i))]; return code && !String(code).startsWith('*') ? [{ code: String(code), par: r[par.replace('#', String(i))], min: n(r[min.replace('#', String(i))]), max: n(r[max.replace('#', String(i))]) }] : [] })
  function read(props: Prop[]) {
    const s: Record<string, number> = {}, text: string[] = [], add = (k: string, v: number) => { s[k] = round((s[k] ?? 0) + v, 3) }
    for (const p of props) {
      const v = (p.min + p.max) / 2, lvl = p.code.endsWith('/lvl') ? PROP[p.code.slice(0, -4)] : undefined
      if (p.code === 'res-all') for (const r of ['fire', 'cold', 'light', 'poison']) add(`res_${r}`, v)
      else if (p.code === 'res-all-max') for (const r of ['fire', 'cold', 'light', 'poison']) add(`max_${r}`, v)
      else if (p.code === 'all-stats') for (const a of ['str', 'dex', 'vit', 'energy']) add(a, v)
      else if (CLASSES.includes(p.code)) add(`skills_${p.code}`, v)
      // The class is random. We count it as the class that wears it, and say so.
      else if (p.code === 'randclassskill') { add('skills_own', n(prop.get(p.code)?.val1)); text.push(`+${n(prop.get(p.code)?.val1)} to skills of one random class`) }
      else if (p.code === 'skilltab') add(`tab_${p.par}`, v)
      else if (p.code === 'dmg%' || p.code === 'ac%') add(p.code === 'dmg%' ? 'enhanced_damage' : 'enhanced_defence', v)
      else if (p.code === 'dmg%/lvl') add('enhanced_damage_level', n(p.par) / 8)
      else if (p.code === 'dmg-norm' || p.code === 'dmg') { add('dmg_min', p.min); add('dmg_max', p.max) }
      // Values that grow with level are stored in eighths.
      else if (lvl) add(`${lvl}_level`, n(p.par) / 8)
      else if (PROP[p.code]) add(PROP[p.code]!, v)
      else { const tip = prop.get(p.code)?.['*Tooltip']; if (tip) text.push(clean(String(tip).replace(/\[Skill\]/g, named(p)).replace(/^\+?#-#/, `${p.min}-${p.max}`).replace(/\+?-?#/, p.min === p.max ? String(p.min) : `${p.min}-${p.max}`), 120)) }
    }
    return { stats: nums(s), text: [...new Set(text)] }
  }
  function onBase(code: string, stats: Record<string, number>, extra = 0): { stats: Record<string, number>; data: Record<string, unknown> } {
    const b = bases.get(code)!, one = [n(b.mindam), n(b.maxdam)], two = [n(b['2handmindam']), n(b['2handmaxdam'])], hands = n(b['2handed']) ? two : one, out = { ...stats }, weapon = kindOf(String(b.type)) === 'weapon'
    if (n(b.maxac)) { const ed = stats.enhanced_defence ?? 0, ac = ed ? n(b.maxac) + 1 : (n(b.minac) + n(b.maxac)) / 2; out.defence = Math.floor(ac * (1 + ed / 100)) + (stats.defence ?? 0) }
    const ease = 1 + (stats.ease ?? 0) / 100
    delete out.enhanced_defence; delete out.ease
    if (n(b.block)) out.block = (out.block ?? 0) + n(b.block)
    const missile = n(b.minmisdam) && !hands[1] ? [n(b.minmisdam), n(b.maxmisdam)] : hands
    // Enhanced damage and added damage on a weapon only change that weapon. Elsewhere they count for any weapon.
    const own = weapon ? { base: missile, ...(n(b['1or2handed']) && { one }), hands: family(String(b.type)).includes('miss') ? 'ranged' : n(b['2handed']) ? 'two-handed' : 'one-handed', ed: stats.enhanced_damage ?? 0, ed_level: stats.enhanced_damage_level ?? 0, add: [stats.dmg_min ?? 0, stats.dmg_max ?? 0], str: n(b.StrBonus), dex: n(b.DexBonus) } : undefined
    if (weapon) for (const k of ['enhanced_damage', 'enhanced_damage_level', 'dmg_min', 'dmg_max']) delete out[k]
    return { stats: nums({ ...out, need_str: Math.floor(n(b.reqstr) * ease), need_dex: Math.floor(n(b.reqdex) * ease) }), data: { ...(own && { weapon: own }), ...(weapon && n(b['2handed']) && { two: n(b['1or2handed']) ? 'bar' : true }), sockets: extra || undefined } }
  }
  const items: GameItem[] = [], base = { sourceUrl: url, tags: [] as string[] }
  CLASSES.forEach((code, k) => {
    const c = Object.values(stats).find((x) => String(x.class).toLowerCase().startsWith(code))!
    items.push({ ...base, id: `class-${slugify(String(c.class))}`, kind: 'class', name: String(c.class), effects: [], stats: {}, data: { code, trees: [1, 2, 3].map((i) => ({ id: String(k * 3 + i - 1), name: clean(title(String(c[`StrSkillTab${i}`])).replace(/^\+?%\+?d to |^\+%d to /, ''), 40) })),
      base: { str: n(c.str), dex: n(c.dex), vit: n(c.vit), energy: n(c.int) }, life: n(c.hpadd) + n(c.vit), perLevel: n(c.LifePerLevel) / 4, perVit: n(c.LifePerVitality) / 4 } })
  })
  const classId = (code?: string) => { const c = code && items.find((i) => i.kind === 'class' && i.data!.code === code); return c ? [c.id] : undefined }
  const push = (id: string, name: string, kind: string, itemType: string, sub: string, level: number, r: ReturnType<typeof read>, on: ReturnType<typeof onBase>, data: Record<string, unknown>) => {
    const classes = classId(classOf(itemType))
    items.push({ ...base, id: slugify(id), kind, name, type: sub, effects: r.text.slice(0, 20), stats: on.stats, data: { ...on.data, level, ...(classes && { classes }), ...data } })
  }
  // Items that no longer drop have no "spawnable" mark. Sunder charms are an exception: they come from Terror Zones.
  for (const u of Object.values(uniques)) {
    const b = bases.get(String(u.code)), kind = b && kindOf(String(b.type)), sunder = u.prop1 && String(u.prop1).startsWith('pierce-immunity')
    if (!b || !kind || !(u.spawnable || (sunder && !String(u.index).startsWith('Crafted')))) continue
    const r = read(list(u, 'prop#', 'par#', 'min#', 'max#', 12)), name = title(String(u.index)), on = onBase(String(u.code), r.stats)
    push(name, name, kind, String(b.type), `Unique ${title(String(b.namestr ?? b.code))}`, n(u['lvl req']), r, on, { ...(kind === 'charm' && { unique: sunder ? 'a sunder charm' : name }) })
  }
  for (const s of Object.values(setItems)) {
    const b = bases.get(String(s.item)), kind = b && kindOf(String(b.type))
    if (!b || !kind || !s.spawnable) continue
    const r = read(list(s, 'prop#', 'par#', 'min#', 'max#', 9)), name = title(String(s.index)), steps: Record<string, Record<string, number>> = {}
    // Bonuses printed on the item itself that wake up with each further piece.
    if (n(s['add func']) === 2) for (let i = 1; i <= 5; i++) { const x = read(['a', 'b'].flatMap((l) => (s[`aprop${i}${l}`] ? [{ code: String(s[`aprop${i}${l}`]), par: s[`apar${i}${l}`], min: n(s[`amin${i}${l}`]), max: n(s[`amax${i}${l}`]) }] : []))).stats; if (Object.keys(x).length) steps[i + 1] = x }
    push(name, name, kind, String(b.type), `Set ${title(String(b.namestr ?? b.code))}`, n(s['lvl req']), r, onBase(String(s.item), r.stats), { set: slugify(String(s.set)), ...(Object.keys(steps).length && { steps }) })
  }
  const elite = [...bases.values()].filter((b) => b.code === b.ultracode && b.spawnable)
  for (const w of Object.values(runewords)) {
    if (!w.complete) continue
    const runes = [1, 2, 3, 4, 5, 6].flatMap((i) => (w[`Rune${i}`] ? [String(w[`Rune${i}`])] : [])), wanted = [1, 2, 3, 4, 5, 6].flatMap((i) => (w[`itype${i}`] ? [String(w[`itype${i}`])] : [])), not = [1, 2, 3].flatMap((i) => (w[`etype${i}`] ? [String(w[`etype${i}`])] : []))
    const fit = elite.filter((b) => { const f = family(String(b.type)); return n(b.gemsockets) >= runes.length && wanted.some((t) => f.includes(t)) && !not.some((t) => f.includes(t)) })
    const name = title(String(w['*Rune Name'])), own = list(w, 'T1Code#', 'T1Param#', 'T1Min#', 'T1Max#', 7), damage = (b: Row) => (n(b['2handed']) ? n(b['2handmindam']) + n(b['2handmaxdam']) : n(b.mindam) + n(b.maxdam) + n(b.minmisdam) + n(b.maxmisdam))
    const groups = new Map<string, Row>()
    for (const b of fit) {
      // One base for each use: the hardest-hitting weapon for each class and number of hands, the lightest armour.
      const kind = kindOf(String(b.type))!, miss = family(String(b.type)).includes('miss'), key = `${kind}|${classOf(String(b.type)) ?? ''}|${kind === 'weapon' ? `${miss ? 'ranged' : n(b['2handed']) ? 'two-handed' : 'one-handed'}` : ''}`, old = groups.get(key)
      if (!old || (kind === 'weapon' ? damage(b) > damage(old) : n(b.reqstr) < n(old.reqstr))) groups.set(key, b)
    }
    for (const [key, b] of groups) {
      const [kind] = key.split('|') as [string], mod = kind === 'weapon' ? 'weaponMod' : kind === 'shield' ? 'shieldMod' : 'helmMod'
      const r = read([...own, ...runes.flatMap((c) => list(gem.get(c) ?? {}, `${mod}#Code`, `${mod}#Param`, `${mod}#Min`, `${mod}#Max`, 3))]), only = groups.size === 1, level = Math.max(...runes.map((c) => n(bases.get(c)?.levelreq)), n(b.levelreq))
      push(only ? name : `${name} ${title(String(b.namestr ?? b.code))}`, only ? name : `${name} (${title(String(b.namestr ?? b.code))})`, kind, String(b.type), `Runeword in ${title(String(b.namestr ?? b.code))}`, level, r, onBase(String(b.code), r.stats, runes.length), { runes: runes.map((c) => clean(String(gem.get(c)?.name ?? c).replace(' Rune', ''), 12)).join(' ') })
      items.at(-1)!.effects!.unshift(`Runes: ${runes.map((c) => String(gem.get(c)?.name ?? c).replace(' Rune', '')).join(', ')}`)
    }
  }
  const aux = { penalty: Object.fromEntries(Object.values(difficulty).map((x) => [String(x.Name).toLowerCase(), n(x.ResistPenalty)])), sets: Object.fromEntries(Object.values(sets).map((s) => {
    const bonuses: Record<string, Record<string, number>> = {}, size = Object.values(setItems).filter((i) => i.set === s.index).length
    for (let i = 2; i <= 5; i++) { const x = read(['a', 'b'].flatMap((l) => (s[`PCode${i}${l}`] ? [{ code: String(s[`PCode${i}${l}`]), par: s[`PParam${i}${l}`], min: n(s[`PMin${i}${l}`]), max: n(s[`PMax${i}${l}`]) }] : []))).stats; if (Object.keys(x).length) bonuses[i] = x }
    const full = read(list(s, 'FCode#', 'FParam#', 'FMin#', 'FMax#', 8)).stats
    if (size) { bonuses[size] = { ...bonuses[size] }; for (const [k, v] of Object.entries(full)) bonuses[size]![k] = (bonuses[size]![k] ?? 0) + v }
    return [slugify(String(s.index)), { name: title(String(s.name)), bonuses }]
  })) }
  return { game: 'diablo-ii-resurrected', version: `Game files of ${head.date}`, generatedAt: new Date().toISOString(), aux, items: uniqueIds(items),
    sources: [{ id: 'd2data', name: 'd2data', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Blizzard Entertainment', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'Tables of the game itself. Properties that roll are stored at their middle. Each runeword is shown in one good base for each use.' }] }
}
