import type { GameDataset, GameItem } from '../../src/core/types'
import { getText } from './http'
import { isTable, lua, luaEntries, table, type Lua, type LuaTable } from './lua'
import { clean, commit, nums, raw, round, slugify, today, uniqueIds } from './util'

/** Tables of Path of Building, for either game. Only numbers and names are read; no Lua is run. */
export interface Exile { game: string; repo: string; uniques: string[]; bases: string[]; second?: boolean }
/** [name, kind, value, flags that must all hold, keywords of which one must hold] */
export type Mod = [string, string, number, string[]?, string[]?]
const TYPES = ['physical', 'lightning', 'cold', 'fire', 'chaos'], T = 'Physical|Lightning|Cold|Fire|Chaos'
const USED = new RegExp(`^((${T}|Elemental)?Damage|Speed|CritChance|CritMultiplier|(${T})(Min|Max)|(Skill)?(${T}|Elemental|NonChaos)?Damage(ConvertTo|GainAs)(${T}))$`)
const refs = (v: Lua | undefined): string[] => (!v || typeof v !== 'object' ? [] : 'ref' in v ? [v.ref.split('.')[1]!] : 'call' in v ? v.args.flatMap(refs) : v.pos.flatMap(refs))
const n = (v: Lua | undefined) => (typeof v === 'number' ? v : undefined)
/** Skills whose damage does not come from casting or attacking yourself, so this calculator cannot rate them. */
const INDIRECT = ['SummonsTotem', 'Trapped', 'RemoteMined', 'Triggered', 'Minion', 'CreatesMinion', 'Vaal', 'Brand', 'MinionsAreUndamagable', 'Meta', 'InbuiltTrigger', 'SummonsAttackTotem', 'UsedByTotem', 'UsedByProxy', 'Aura', 'Buff', 'Persistent', 'Warcry']

function modsOf(entry: Lua | undefined, value: number, data: (key: string, v: number) => void): Mod[] {
  const e = table(entry), out: Mod[] = [], v = (n(e.key.value) ?? value * (n(e.key.mult) ?? 1) / (n(e.key.div) ?? 1)) + (n(e.key.base) ?? 0)
  for (const m of e.pos) {
    if (!m || typeof m !== 'object' || !('call' in m)) continue
    const [name, kind] = m.args
    if (m.call === 'skill' && typeof name === 'string') data(name, n(m.args[1]) ?? v)
    if (m.call === 'flag' && typeof name === 'string' && /^DealNo/.test(name) && m.args.length < 2) out.push([name, 'FLAG', 1])
    // A modifier with a tag depends on a condition, so it is left out.
    if (m.call !== 'mod' || typeof name !== 'string' || !USED.test(name) || m.args.slice(5).some(isTable) || m.args.slice(3, 5).some(isTable)) continue
    const flags = refs(m.args[3]), words = refs(m.args[4]), amount = n(m.args[2]) ?? v
    if (amount && !flags.includes('Dot') && !flags.includes('Ailment')) out.push(words.length ? [name, String(kind), round(amount, 4), flags, words] : flags.length ? [name, String(kind), round(amount, 4), flags] : [name, String(kind), round(amount, 4)])
  }
  return out
}

/** Reads the lines of a unique item or of a base. Lines that say more than a plain bonus stay as text. */
export function readLines(lines: string[], weapon: boolean) {
  const stats: Record<string, number> = {}, mods: Mod[] = [], local = { inc: 0, add: {} as Record<string, number[]>, speed: 0, crit: 0, critBase: 0 }, add = (k: string, v: number) => { stats[k] = round((stats[k] ?? 0) + v, 3) }
  for (const line of lines) {
    const s = line.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (_, a, b) => String((Number(a) + Number(b)) / 2)).trim()
    let m: RegExpExecArray | null
    const sign = (word: string, v: string) => (/reduced|less/.test(word) ? -1 : 1) * Number(v)
    if ((m = /^\+?(-?[\d.]+)(%?) to (?:maximum |all )?(Life|Mana|Energy Shield|Attributes|Strength|Dexterity|Intelligence|Accuracy Rating)(?: and (Strength|Dexterity|Intelligence))?$/i.exec(s)) && !m[2]) for (const k of [m[3], m[4]]) { if (!k) continue; if (/attributes/i.test(k)) for (const a of ['strength', 'dexterity', 'intelligence']) add(a, Number(m[1])); else add({ 'energy shield': 'energy_shield', 'accuracy rating': 'accuracy' }[k.toLowerCase()] ?? k.toLowerCase(), Number(m[1])) }
    else if ((m = /^\+?(-?[\d.]+)% to (all Elemental|Fire|Cold|Lightning|Chaos)(?: and (Fire|Cold|Lightning|Chaos))? Resistances?$/.exec(s))) for (const k of m[2] === 'all Elemental' ? ['Fire', 'Cold', 'Lightning'] : [m[2]!, m[3]]) { if (k) add(`res_${k.toLowerCase()}`, Number(m[1])) }
    else if ((m = /^([\d.]+)% (increased|reduced) maximum (Life|Energy Shield|Mana)$/.exec(s))) add(`${m[3]!.toLowerCase().replace(' ', '_')}_inc`, sign(m[2]!, m[1]!))
    else if ((m = /^([\d.]+)% (increased|reduced) Movement Speed$/.exec(s))) add('movement', sign(m[2]!, m[1]!))
    else if (weapon && (m = /^([\d.]+)% (increased|reduced) Physical Damage$/.exec(s))) local.inc += sign(m[2]!, m[1]!)
    else if (weapon && (m = /^([\d.]+)% (increased|reduced) Attack Speed$/.exec(s))) local.speed += sign(m[2]!, m[1]!)
    else if (weapon && (m = /^([\d.]+)% (increased|reduced) Critical (?:Strike|Hit) Chance$/.exec(s))) local.crit += sign(m[2]!, m[1]!)
    else if (weapon && (m = /^\+([\d.]+)% to Critical (?:Strike|Hit) Chance$/.exec(s))) local.critBase += Number(m[1])
    else if ((m = new RegExp(`^Adds ([\\d.]+) to ([\\d.]+) (${T}) Damage( to Attacks| to Spells| to Spells and Attacks| to Attacks and Spells)?$`, 'i').exec(s)) && (weapon || m[4])) {
      const type = m[3]![0]!.toUpperCase() + m[3]!.slice(1).toLowerCase(), key = type.toLowerCase()
      if (!m[4]) { const old = local.add[key] ?? [0, 0]; local.add[key] = [old[0]! + Number(m[1]), old[1]! + Number(m[2])] }
      else for (const to of [...(/Attacks/i.test(m[4]) ? ['Attack'] : []), ...(/Spells/i.test(m[4]) ? ['Spell'] : [])]) mods.push([`${type}Min`, 'BASE', Number(m[1]), [to]], [`${type}Max`, 'BASE', Number(m[2]), [to]])
    }
    else if ((m = new RegExp(`^([\\d.]+)% (increased|reduced|more|less) (Global |Melee |Projectile |Area |Spell |Attack )?(${T}|Elemental)? ?(?:Spell )?Damage(?: with (Attack Skills|Attacks|Spells))?$`).exec(s))) {
      const flag = m[3] && m[3] !== 'Global ' ? [m[3].trim()] : /Attack/.test(m[5] ?? '') ? ['Attack'] : m[5] || /Spell Damage/.test(s) ? ['Spell'] : undefined
      mods.push([`${m[4] ?? ''}Damage`, /more|less/.test(m[2]!) ? 'MORE' : 'INC', sign(m[2]!, m[1]!), ...(flag ? [flag] : [])] as Mod)
    }
    else if ((m = /^([\d.]+)% (increased|reduced|more|less) (Attack and Cast|Attack|Cast) Speed$/.exec(s))) mods.push(['Speed', /more|less/.test(m[2]!) ? 'MORE' : 'INC', sign(m[2]!, m[1]!), ...(m[3] === 'Attack and Cast' ? [] : [[m[3] === 'Attack' ? 'Attack' : 'Spell']])] as Mod)
    else if ((m = /^([\d.]+)% (increased|reduced) (Global |Spell |Melee )?Critical (?:Strike|Hit) Chance(?: for (Spells|Attacks))?$/.exec(s))) { const f = m[4] ? m[4].slice(0, -1) : m[3]?.trim(); mods.push(['CritChance', 'INC', sign(m[2]!, m[1]!), ...(f && f !== 'Global' ? [[f]] : [])] as Mod) }
    else if ((m = /^\+([\d.]+)% to (Global |Melee |Spell )?Critical Strike Multiplier$/.exec(s))) mods.push(['CritMultiplier', 'BASE', Number(m[1]), ...(m[2] && m[2] !== 'Global ' ? [[m[2].trim()]] : [])] as Mod)
    else if ((m = /^([\d.]+)% (increased|reduced) Critical Damage Bonus$/.exec(s))) mods.push(['CritMultiplier', 'INC', sign(m[2]!, m[1]!)])
    else if ((m = new RegExp(`^Gain ([\\d.]+)% of (${T}|Elemental|Non-Chaos)? ?Damage as Extra (${T}) Damage$`).exec(s))) mods.push([`${(m[2] ?? '').replace('Non-Chaos', 'NonChaos')}DamageGainAs${m[3]}`, 'BASE', Number(m[1])])
    else if ((m = new RegExp(`^Deal no (${T}|Elemental) Damage$`).exec(s))) mods.push([`DealNo${m[1]}`, 'FLAG', 1])
    else if ((m = new RegExp(`^([\\d.]+)% of (${T}) Damage Converted to (${T}) Damage$`).exec(s))) mods.push([`${m[2]}DamageConvertTo${m[3]}`, 'BASE', Number(m[1])])
  }
  return { stats, mods, local }
}
/** Unique items list every old version of themselves. The last one is the current one. */
export function currentLines(text: string) {
  const all = text.split('\n').map((l) => l.trim()).filter(Boolean), [name, base, ...rest] = all, count = (w: string) => rest.filter((l) => l.startsWith(`${w}: `)).length, now = { variant: count('Variant'), version: count('Version') }
  const kept = rest.filter((l) => !/^(Variant|Version|League|Source|Upgrade|Implicits|LevelReq|Requires|Has Alt|Selected|Sockets|Limited|Radius|Item Level|Crafted|Quality|Corrupted|Shaper|Elder|Unreleased|Talisman|Catalyst|Rune|{variant:[^}]*}[A-Z][a-z]+ [A-Z][a-z]+$)/.test(l) || /^Corrupted (Blood|Soul)/.test(l))
    .filter((l) => (['variant', 'version'] as const).every((w) => { const m = new RegExp(`\\{${w}:([\\d,]+)\\}`).exec(l); return !m || m[1]!.split(',').map(Number).includes(now[w]) })).map((l) => l.replace(/\{[^}]*\}/g, ''))
  return { name: name!, base: base!, lines: kept, old: rest.some((l) => /^(Unreleased|League: Race)/.test(l)) }
}

export async function exile(o: Exile): Promise<GameDataset> {
  const url = `https://github.com/${o.repo}`, at = (p: string) => getText(raw(o.repo, 'dev', `src/Data/${p}.lua`)), whole = (s: string) => lua(s, /return \{/.exec(s)!.index + 7)
  const [gemsText, mapText, head, actives, supports, bases, uniques] = await Promise.all([at('Gems'), at('SkillStatMap'), commit(o.repo, 'HEAD'), Promise.all(['act_str', 'act_dex', 'act_int'].map((f) => at(`Skills/${f}`))), Promise.all(['sup_str', 'sup_dex', 'sup_int'].map((f) => at(`Skills/${f}`))), Promise.all(o.bases.map((f) => at(`Bases/${f}`))), Promise.all(o.uniques.map((f) => at(`Uniques/${f}`)))])
  const map = whole(mapText).key, skills = new Map([...actives, ...supports].flatMap((s) => [...luaEntries(s, 'skills')])), items: GameItem[] = [], base = { sourceUrl: url, tags: [] as string[] }, dropped: string[] = []
  const types = (v: Lua | undefined) => (isTable(v) ? [...Object.entries(v.key).filter(([, x]) => x === true).map(([k]) => k.split('.')[1]!), ...v.pos.flatMap(refs)] : [])
  for (const g of Object.values(whole(gemsText).key)) {
    const gem = table(g).key, s = skills.get(String(gem.grantedEffectId))?.key
    if (!s || s.hidden === true || s.fromItem === true) continue
    const rows = table(s.levels), row = (t: LuaTable, l: number) => table(t.key[String(l)] ?? t.pos[l - 1]), level = Math.min(n(gem.naturalMaxLevel) ?? 20, 20), top = [level, ...Array.from({ length: 20 }, (_, i) => 20 - i)].find((l) => isTable(rows.key[String(l)]) || isTable(rows.pos[l - 1])) ?? 1
    const lv = row(rows, top), name = clean(String(s.name ?? gem.name), 80), skillTypes = types(s.skillTypes), isSupport = s.support === true, sets = o.second ? table(s.statSets) : undefined
    // A skill of the second game may have several parts. The first part with damage is taken.
    const parts: LuaTable[] = sets ? Array.from({ length: 12 }, (_, i) => sets.key[String(i + 1)] ?? sets.pos[i]).filter(isTable) : [{ pos: [], key: s }]
    let read: { mods: Mod[]; data: Record<string, number>; flags: string[]; label?: string; row: LuaTable } | undefined
    for (const p of parts) {
      const list = table(p.key.levels), r = row(list, top).pos.length || isTable(list.key[String(top)]) ? row(list, top) : row(list, 1), kinds = table(r.key.statInterpolation).pos, own = { ...map, ...table(s.statMap).key, ...table(p.key.statMap).key }, data: Record<string, number> = {}, mods: Mod[] = []
      const lvl = n(o.second ? r.key.actorLevel : lv.key.levelRequirement) ?? 1, eff = n(p.key.baseEffectiveness) ?? 1, grow = n(p.key.incrementalEffectiveness) ?? 0
      const power = o.second ? 3.885209 * eff * (1 + grow * (lvl - 1)) * (1 + (n(p.key.damageIncrementalEffectiveness) ?? 0)) ** (lvl - 1) : (3.885209 + 0.360246 * (lvl - 1)) * eff * (1 + grow) ** (lvl - 1)
      const each = (stat: string, v: number) => mods.push(...modsOf(own[stat], v, (k, x) => { data[k] = (data[k] ?? 0) + x }))
      table(p.key.stats).pos.forEach((stat, i) => { const v = n(r.pos[i]) ?? 1; each(String(stat), kinds[i] === 3 ? Math.round(power * v) : v) })
      for (const c of table(p.key.constantStats).pos) { const [stat, v] = table(c).pos; each(String(stat), n(v) ?? 0) }
      const flags = Object.entries(table(p.key.baseFlags).key).filter(([, v]) => v === true).map(([k]) => k[0]!.toUpperCase() + k.slice(1)), damage = TYPES.some((t) => data[`${t[0]!.toUpperCase()}${t.slice(1)}Max`])
      const next = { mods, data, flags, label: parts.length > 1 ? String(p.key.label ?? '') : undefined, row: r }
      read ??= next
      if (isSupport || damage || flags.includes('Attack')) { read = next; break }
    }
    if (!read) continue
    const tags = Object.keys(table(gem.tags).key).filter((t) => !t.startsWith('grants_') && t.length < 30).slice(0, 12).map((t) => t.replace(/_/g, ' '))
    if (isSupport) {
      const adds = types(s.addSkillTypes)
      if (s.isTrigger === true || adds.some((t) => INDIRECT.includes(t))) { dropped.push(name); continue }
      const family = table(s.gemFamily).pos.map(String)
      items.push({ ...base, id: slugify(`support-${name}`), kind: 'support', name, tags, effects: [clean(String(s.description ?? ''), 400)].filter(Boolean), stats: nums({ cost: n(lv.key.manaMultiplier) }), data: { level: top, require: refs(s.requireSkillTypes), exclude: refs(s.excludeSkillTypes), add: adds, mods: read.mods, unique: family.length ? family : [String(s.plusVersionOf ?? gem.grantedEffectId)] } })
      continue
    }
    const spell = skillTypes.includes('Spell') && !skillTypes.includes('Attack'), attack = skillTypes.includes('Attack'), dmg = Object.fromEntries(TYPES.flatMap((t) => { const N = t[0]!.toUpperCase() + t.slice(1); return read.data[`${N}Max`] ? [[t, [read.data[`${N}Min`] ?? 0, read.data[`${N}Max`]!]]] : [] }))
    if (skillTypes.some((t) => INDIRECT.includes(t)) || !(attack || spell) || (spell && !Object.keys(dmg).length)) { dropped.push(name); continue }
    const pick = (k: string) => n(read.row.key[k]) ?? n(lv.key[k]), weapons = Object.keys(table(s.weaponTypes).key).filter((w) => w !== 'None')
    items.push({ ...base, id: slugify(name), kind: 'skill', name, type: attack ? 'Attack' : 'Spell', tags, effects: [clean(String(s.description ?? ''), 600), ...(read.label ? [`Damage is for this part: ${clean(read.label, 60)}`] : [])].filter(Boolean), stats: nums({ mana: n(table(lv.key.cost).key.Mana) }),
      data: { level: top, attack, types: skillTypes, flags: read.flags.filter((f) => ['Melee', 'Projectile', 'Area'].includes(f)), ...(weapons.length && { weapons }), base: dmg, mult: pick('baseMultiplier') ?? 1, eff: pick('damageEffectiveness') ?? pick('baseMultiplier') ?? 1, crit: pick('critChance') ?? null, time: n(s.castTime) ?? 1, speed: pick('attackSpeedMultiplier') ?? 0, extra: pick('additionalAttackTime') ?? 0, cooldown: (pick('storedUses') ?? 1) > 1 ? null : (pick('cooldown') ?? null), attackTime: pick('attackTime') ?? null, mods: read.mods } })
  }
  const baseOf = new Map(bases.flatMap((s) => [...luaEntries(s, 'itemBases')].map(([id, b]) => [typeof b.key.name === 'string' ? b.key.name : id, b] as const)))
  const KIND: Record<string, string> = { Helmet: 'helmet', 'Body Armour': 'body', Gloves: 'gloves', Boots: 'boots', Belt: 'belt', Amulet: 'amulet', Ring: 'ring', Shield: 'offhand', Quiver: 'offhand', Focus: 'offhand' }
  for (const text of uniques) for (const entry of whole(text).pos) {
    if (typeof entry !== 'string') continue
    const u = currentLines(entry), b = baseOf.get(u.base)?.key
    if (!b || u.old) continue
    const w = isTable(b.weapon) ? b.weapon.key : undefined, armour = table(b.armour).key, type = String(b.type), kind = w ? 'weapon' : KIND[type]
    if (!kind) continue
    const implicit = typeof b.implicit === 'string' ? b.implicit.split('\n') : [], r = readLines([...implicit, ...u.lines], !!w), inc = 1 + r.local.inc / 100, dmg: Record<string, number[]> = {}
    if (w) for (const t of TYPES) { const N = t[0]!.toUpperCase() + t.slice(1), lo = (n(w[`${N}Min`]) ?? 0) + (r.local.add[t]?.[0] ?? 0), hi = (n(w[`${N}Max`]) ?? 0) + (r.local.add[t]?.[1] ?? 0), k = t === 'physical' ? inc : 1; if (hi) dmg[t] = [round(lo * k, 2), round(hi * k, 2)] }
    const speed = w ? round((n(w.AttackRateBase) ?? 1) * (1 + r.local.speed / 100), 3) : 0, req = table(b.req).key
    items.push({ ...base, id: slugify(u.name), kind, name: clean(u.name, 80), type, tags: [], rarity: 'Unique', effects: [clean(u.base, 60), ...[...implicit, ...u.lines].map((l) => clean(l, 300))].filter(Boolean).slice(0, 24),
      stats: nums({ ...r.stats, armour: n(armour.ArmourBaseMax) ?? n(armour.Armour), evasion: n(armour.EvasionBaseMax) ?? n(armour.Evasion), ...(w && { weapon_dps: round(Object.values(dmg).reduce((s, d) => s + (d[0]! + d[1]!) / 2, 0) * speed, 1) }) }),
      data: { ...(w && { weapon: { dmg, speed, crit: round(((n(w.CritChanceBase) ?? 0) + r.local.critBase) * (1 + r.local.crit / 100), 3) }, two: /Two|Bow|Staff|Crossbow|Warstaff|Talisman|Fishing/.test(type) }), ...(r.mods.length && { mods: r.mods }), level: n(req.level) ?? 1 } })
  }
  return { game: o.game, version: `Path of Building data of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'path-of-building', name: 'Path of Building Community', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Grinding Gear Games', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: `Skill gems at level 20, support gems at their highest normal level, and unique items at the middle of their ranges. ${dropped.length} gems without direct hits are not listed.` }] }
}
