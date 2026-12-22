import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'faildruid/division-2-db', url = `https://github.com/${REPO}`
interface Row { model: string; pk: number; fields: Record<string, string | number | boolean | number[]> }
const STAT: [RegExp, string][] = [[/^Weapon Damage/, 'weapon_damage'], [/^Armor$/, 'armor'], [/^Skill Tier/, 'skill_tier'], [/^Critical Hit Chance/, 'crit_chance'], [/^Critical Hit Damage/, 'crit_damage'], [/^Headshot Damage/, 'headshot_damage'], [/^Weapon Handling/, 'handling'], [/^Armor Regeneration/, 'armor_regen'], [/^Explosive Resistance/, 'explosive_resistance'], [/^Hazard Protection/, 'hazard_protection'], [/^Health/, 'health'], [/^Skill Damage/, 'skill_damage'], [/^Skill Haste/, 'skill_haste'], [/^Skill Repair/, 'skill_repair'], [/^Status Effects/, 'status_effects'], [/^Armor on Kill/, 'armor_on_kill'], [/^Protection from Elites/, 'elite_protection'], [/^Skill Duration/, 'skill_duration'], [/^Incoming repairs/i, 'incoming_repairs']]
/** Mods for skills name what they raise in many ways. */
const MOD: [RegExp, string][] = [[/Haste/, 'skill_haste'], [/Damage(?! Reduction)/, 'mod_damage'], [/Healing|Armor Repair|Stim Efficiency|Revived Armor/, 'mod_repair'], [/Duration/i, 'skill_duration']]
/** What a talent adds, with its condition met and one stack. Read from phrases such as "25% weapon damage" and "weapon damage by 25%". */
export function talentStats(text: string): Record<string, number> {
  const out: Record<string, number> = {}, put = (k: string, n: number) => { out[k] = Math.max(out[k] ?? 0, n) }
  const t = text.replace(/All damage you take[^.]*\./i, '').replace(/total weapon and skill damage/g, 'weapon damage and skill damage')
  const all = /all damage you deal[^.]*? (?:is amplified )?by ([\d.]+)%/i.exec(t)
  if (all) { put('talent_weapon', Number(all[1])); put('talent_skill', Number(all[1])) }
  for (const [name, key] of [['weapon damage', 'talent_weapon'], ['skill damage', 'talent_skill'], ['critical hit chance', 'crit_chance'], ['critical hit damage', 'crit_damage'], ['headshot damage', 'headshot_damage'], ['weapon handling', 'handling'], ['skill repair', 'talent_repair'], ['damage and repair', 'talent_repair'], ['status effect damage', 'status_effects']] as const)
    for (const m of t.matchAll(new RegExp(`(-?)([\\d.]+)% (?:bonus |total )?${name}|${name}(?: and [a-z ]+?)? (?:is increased )?by ([\\d.]+)%`, 'gi'))) if (m[1] !== '-') put(key, Number(m[2] ?? m[3]))
  return out
}

export async function division2(): Promise<GameDataset> {
  // The file also holds a table of accounts of the site. Only the tables of the game are read.
  const [rows, head] = await Promise.all([getText(raw(REPO, 'HEAD', 'seed/seed.json')).then((t) => JSON.parse(t) as Row[]), commit(REPO, 'HEAD')])
  const table = (name: string) => [...new Map(rows.filter((r) => r.model === `division_core.${name}`).map((r) => [r.pk, { pk: r.pk, ...r.fields } as Record<string, string | number | number[]>])).values()]
  const items: GameItem[] = [], base = { sourceUrl: url, tags: [] as string[] }, plain = (s: unknown) => clean(String(s).replace(/<br>/g, ' ').replace(/<[^>]+>/g, ''), 900), label = (s: unknown) => clean(String(s).replace(/^% /, ''), 80)
  const amount = (r: Record<string, unknown>, key: string | undefined, name: string): { effects: string[]; stats: Record<string, number> } => { const pct = r.percent_value === true, v = Number(r.max_value) / (pct ? 100 : 1); return { effects: [`${name}: +${v}${pct ? '%' : ''}`], stats: key ? { [key]: v } : {} } }
  const statOf = (name: string) => STAT.find(([m]) => m.test(name))?.[1], group = ['', 'Core', 'Offensive', 'Defensive', 'Utility'], modGroup = ['', 'Offensive', 'Defensive', 'Utility']
  for (const r of table('gearattribute')) { const name = label(r.gear_attribute_name), core = r.gear_attribute_type === 1; items.push({ ...base, id: slugify(`${core ? 'core' : 'attribute'} ${name}`), kind: core ? 'core' : 'attribute', name, type: group[Number(r.gear_attribute_type)], ...amount(r, statOf(name), name) }) }
  for (const r of table('gearmodification')) { const name = label(r.gear_modification_name); items.push({ ...base, id: slugify(`mod ${name}`), kind: 'mod', name, type: modGroup[Number(r.gear_modification_type)], ...amount(r, statOf(name), name) }) }
  const KIND: Record<number, string> = { 1: 'backpack-talent', 2: 'chest-talent', 3: 'weapon-talent' }
  for (const r of table('geartalent')) {
    const kind = KIND[Number(r.talent_type)], name = label(r.talent_name), text = plain(r.talent_description)
    // Chest and backpack talents without "Perfect" in the name belong to a gear set and do nothing without it.
    if (!kind || (kind !== 'weapon-talent' && !/^Perfect/.test(name)) || /^Talent /.test(name)) continue
    items.push({ ...base, id: slugify(`${kind} ${name}`), kind, name, effects: [text], stats: talentStats(text) })
  }
  const skills = new Map(table('skill').map((s) => [Number(s.pk), s])), places = new Map(table('slot').map((s) => [Number(s.pk), String(s.slot_name).replace(/ slot$/i, '')])), kinds = new Map(table('slotmodificationtype').map((s) => [Number(s.pk), s]))
  for (const v of table('skillvariant')) { const s = skills.get(Number(v.skill))!, own = label(v.skill_variant_name), name = label(s.skill_name); items.push({ ...base, id: slugify(own === name ? name : `${name} ${own}`), kind: 'skill', name: own.includes(name.split(' ').at(-1)!) ? own : `${own} ${name}`, type: name, effects: [plain(own === name ? s.skill_description : v.skill_variant_description)], stats: {}, data: { unique: slugify(name), skill: slugify(name) } }) }
  for (const m of table('slotmodification')) {
    const s = skills.get(Number(m.skill))!, k = kinds.get(Number(m.slot_modification_type))!, place = places.get(Number(m.slot))!, name = label(k.slot_modification_type_name).replace(/ \([^)]*\)$/, ''), skill = String(s.skill_name)
    items.push({ ...base, id: slugify(`${skill} ${place} ${name}`), kind: 'skill-mod', name: `${place}: ${name}`, type: skill, ...amount(k, MOD.find(([re]) => re.test(name))?.[1], name), data: { skill: slugify(skill), place: (s.slot as number[]).indexOf(Number(m.slot)) + 1 } })
  }
  return { game: 'tom-clancys-the-division-2', version: `division-2-db data of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'division-2-db', name: 'The Division 2 - Item database', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Ubisoft', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Written from a spreadsheet kept by players. It has attributes, mods, talents and skills, but no brand sets, gear sets, exotic armour or weapons.' }] }
}
