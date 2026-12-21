import type { CalcContext, CalcStep, GameAdapter, GameItem, Issue } from '@/core/types'

const PHYSICAL = ['impact', 'puncture', 'slash'] as const
const BASIC = ['heat', 'cold', 'electricity', 'toxin'] as const
const COMBINE: Record<string, string> = { 'cold+heat': 'blast', 'electricity+heat': 'radiation', 'heat+toxin': 'gas', 'cold+electricity': 'magnetic', 'cold+toxin': 'viral', 'electricity+toxin': 'corrosive' }
const FACTIONS = ['Grineer', 'Corpus', 'Infested', 'Orokin', 'Murmur']
/** These need a semi-automatic trigger and fix the fire rate. The dataset omits both rules. */
const semiOnly = (mod: GameItem) => /^Semi-/.test(mod.name)
const MODS = Array.from({ length: 8 }, (_, i) => `mod-${i + 1}`)
/** Versions that replace a mod under a different name. */
const FAMILY: Record<string, string> = {
  'galvanized chamber': 'split chamber', 'galvanized diffusion': 'barrel diffusion', 'galvanized hell': "hell's chamber", 'galvanized aptitude': 'rifle aptitude',
  'galvanized savvy': 'shotgun savvy', 'galvanized shot': 'sure shot', 'galvanized steel': 'true steel', 'sacrificial steel': 'true steel', 'sacrificial pressure': 'pressure point',
  'amalgam ripkas true steel': 'true steel', 'amalgam furax body count': 'body count', 'amalgam javlok magazine warp': 'magazine warp', 'amalgam argonak metal auger': 'metal auger', 'amalgam daikyu target acquired': 'target acquired',
}
const family = (name: string) => { const n = name.toLowerCase(); return FAMILY[n] ?? n.replace(/^(primed|umbral|sacrificial|amalgam|archon|spectral|flawed) /, '') }

const KEYS: [RegExp, string][] = [
  [/^(melee )?damage$/i, 'damage'], [/^multishot$/i, 'multishot'], [/^critical chance$/i, 'crit_chance'], [/^critical damage$/i, 'crit_damage'], [/^status chance$/i, 'status'],
  [/^(fire rate|attack speed)$/i, 'fire_rate'], [/^magazine capacity$/i, 'magazine'], [/^reload speed$/i, 'reload'], [/^(heat|cold|electricity|toxin|impact|puncture|slash)$/i, 'type'], [/^damage to (\w+)$/i, 'faction'],
]
interface Bonus { key: string; type?: string; value: number; conditional: boolean; bowDouble: boolean }
const parsed = new WeakMap<GameItem, { bonuses: Bonus[]; ignored: string[] }>()

/** Turn "+165% Damage" lines into numbers. Lines it cannot read are reported, not guessed. */
export function parseMod(mod: GameItem) {
  const hit = parsed.get(mod)
  if (hit) return hit
  const bonuses: Bonus[] = [], ignored: string[] = []
  let header = false
  for (const line of mod.effects) {
    if (/^on .+:$/i.test(line)) { header = true; continue }
    const f = /^x(\d+(?:\.\d+)?) Damage to (\w+)$/i.exec(line)
    if (f) { bonuses.push({ key: 'faction', type: f[2], value: Number(f[1]) - 1, conditional: header, bowDouble: false }); continue }
    const m = /^([+-]?\d+(?:\.\d+)?)% (.+)$/.exec(line)
    if (!m) { ignored.push(line); continue }
    const stacks = Number(/stacks up to (\d+)x/i.exec(line)?.[1] ?? 1)
    const bowDouble = /x2 for bows/i.test(m[2]!)
    const rest = m[2]!.replace(/\(x2 for (bows|heavy attacks)\)/i, '').replace(/ for [\d.]+s\.?.*$/i, '').replace(/ when aiming.*$/i, '').trim()
    const key = KEYS.find(([re]) => re.test(rest))
    const conditional = header || / for [\d.]+s|when aiming/i.test(m[2]!)
    if (!key) { ignored.push(line); continue }
    bonuses.push({ key: key[1], type: key[1] === 'type' ? rest.toLowerCase() : key[1] === 'faction' ? key[0].exec(rest)![1] : undefined, value: (Number(m[1]) / 100) * stacks, conditional, bowDouble })
  }
  const out = { bonuses, ignored }
  parsed.set(mod, out)
  return out
}

function fits(weapon: GameItem, mod: GameItem): boolean {
  const c = String(mod.data?.compat ?? '').toLowerCase(), t = String(weapon.type ?? '').toLowerCase(), name = weapon.name.toLowerCase()
  if (semiOnly(mod) && weapon.data?.trigger !== 'Semi') return false
  if (c === name || name.replace(/ (prime|wraith|vandal)$/, '') === c || name.replace(/^(prisma|kuva|tenet|mk1-|rakta|sancti|secura|synoid|telos|vaykor|coda) ?/, '') === c) return true
  if (weapon.kind === 'melee') return c === 'melee'
  if (weapon.kind === 'secondary') return c.startsWith('pistol')
  if (c === 'primary') return true
  if (t === 'shotgun') return c === 'shotgun'
  if (c.startsWith('rifle')) return true
  return (t === 'sniper' && c === 'sniper') || (t === 'bow' && c === 'bow')
}

/** Weapon damage by type after damage mods, elemental mods and combinations. */
function damageTypes(weapon: GameItem, mods: GameItem[], damageBonus: number, keep: (b: Bonus) => boolean) {
  const innate = (weapon.data?.damage ?? {}) as Record<string, number>
  const total = Object.values(innate).reduce((n, v) => n + v, 0), out: Record<string, number> = {}
  const queue: { type: string; value: number }[] = [], physical: Record<string, number> = {}
  const add = (type: string, value: number) => { const e = queue.find((q) => q.type === type); if (e) e.value += value; else queue.push({ type, value }) }
  for (const m of mods) for (const b of parseMod(m).bonuses) if (b.key === 'type' && keep(b)) {
    if ((BASIC as readonly string[]).includes(b.type!)) add(b.type!, total * b.value)
    else physical[b.type!] = (physical[b.type!] ?? 0) + b.value
  }
  for (const [type, value] of Object.entries(innate)) {
    if ((BASIC as readonly string[]).includes(type)) add(type, value) // innate elements combine last
    else out[type] = value * (1 + ((PHYSICAL as readonly string[]).includes(type) ? (physical[type] ?? 0) : 0))
  }
  while (queue.length) {
    const a = queue.shift()!, b = queue.shift()
    if (!b) { out[a.type] = (out[a.type] ?? 0) + a.value; break }
    const type = COMBINE[[a.type, b.type].sort().join('+')]!
    out[type] = (out[type] ?? 0) + a.value + b.value
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v * (1 + damageBonus)]))
}

const equippedMods = (ctx: CalcContext) => MODS.map((id) => ctx.equipped[id]).filter((m): m is GameItem => !!m)

export const warframe: GameAdapter = {
  slug: 'warframe', adapterVersion: '1.0.0',
  slots: [
    { id: 'weapon', label: 'Weapon', kinds: ['primary', 'secondary', 'melee'], group: 'Weapon', required: true },
    ...MODS.map((id, i) => ({ id, label: `Mod ${i + 1}`, kinds: ['mod'], group: 'Mods' })),
    { id: 'warframe', label: 'Warframe', kinds: ['warframe'], group: 'Warframe' },
  ],
  inputs: [
    { id: 'conditional', label: 'Conditional bonuses at full stacks', group: 'conditions', type: 'boolean', default: false, help: 'Counts on-kill and on-headshot bonuses at their maximum.' },
    { id: 'target_faction', label: 'Target faction', group: 'target', type: 'select', default: 'none', options: [{ value: 'none', label: 'No faction bonus' }, ...FACTIONS.map((f) => ({ value: f, label: f }))] },
    { id: 'duration', label: 'Fight length', group: 'target', type: 'number', default: 30, min: 1, max: 300, unit: 's' },
  ],
  metrics: [
    { id: 'burst_dps', label: 'Burst DPS', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0, formula: 'burst' },
    { id: 'sustained_dps', label: 'Sustained DPS', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0, formula: 'sustained' },
    { id: 'hit_damage', label: 'Damage per projectile', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true, formula: 'hit' },
    { id: 'multishot', label: 'Multishot', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', digits: 2 },
    { id: 'crit_chance', label: 'Critical chance', format: 'percent', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true, formula: 'crit' },
    { id: 'crit_mult', label: 'Critical multiplier', format: 'multiplier', group: 'offence', higherIsBetter: true, provenance: 'calculated', formula: 'crit' },
    { id: 'status_chance', label: 'Status chance', format: 'percent', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true },
    { id: 'procs', label: 'Status effects per second', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 2 },
    { id: 'fire_rate', label: 'Attacks per second', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', digits: 2 },
    { id: 'reload', label: 'Reload time', format: 'seconds', group: 'utility', higherIsBetter: false, provenance: 'calculated' },
    { id: 'ehp', label: 'Effective health (base)', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0, formula: 'ehp' },
    { id: 'drain', label: 'Mod drain, no polarities', format: 'number', group: 'cost', higherIsBetter: false, provenance: 'calculated', digits: 0 },
    { id: 'drain_polarised', label: 'Mod drain, all slots polarised', format: 'number', group: 'cost', higherIsBetter: false, provenance: 'calculated', digits: 0 },
  ],
  formulas: [
    { id: 'hit', name: 'Damage per projectile', expression: 'Hit = Σ types [ Base × (1 + Damage%) × (1 + Physical%) ] + Base total × (1 + Damage%) × Element%', provenance: 'community', sourceUrl: 'https://wiki.warframe.com/w/Critical_Hit', variables: [{ symbol: 'Damage%', meaning: 'Sum of all damage mods' }, { symbol: 'Element%', meaning: 'Sum of elemental mods. Two basic elements merge, in mod order' }] },
    { id: 'crit', name: 'Average critical multiplier', expression: 'Crit = 1 + CritChance × (CritMultiplier − 1)', provenance: 'community', sourceUrl: 'https://wiki.warframe.com/w/Critical_Hit', variables: [{ symbol: 'CritChance', meaning: 'Can exceed 100%, which reaches higher crit tiers' }] },
    { id: 'burst', name: 'Burst DPS', expression: 'Burst = Hit × Multishot × Crit × AttacksPerSecond × (1 + Faction%)', provenance: 'calculated', sourceUrl: 'https://wiki.warframe.com/w/Critical_Hit', variables: [{ symbol: 'Faction%', meaning: 'Applies only if you pick a target faction' }] },
    { id: 'sustained', name: 'Sustained DPS', expression: 'Sustained = Damage per magazine ÷ (Magazine ÷ AttacksPerSecond + Reload)', provenance: 'calculated', sourceUrl: 'https://wiki.warframe.com/w/Critical_Hit', variables: [{ symbol: 'Reload', meaning: 'Base reload ÷ (1 + ReloadSpeed%)' }] },
    { id: 'ehp', name: 'Effective health', expression: 'EHP = Health × (1 + Armor ÷ 300) + Shields', provenance: 'community', sourceUrl: 'https://wiki.warframe.com/w/Damage_2.0', variables: [{ symbol: 'Armor', meaning: 'Reduces health damage by Armor ÷ (Armor + 300)' }] },
  ],
  categories: [{ id: 'primary', label: 'Primary' }, { id: 'secondary', label: 'Secondary' }, { id: 'melee', label: 'Melee' }, { id: 'critical', label: 'Critical' }, { id: 'status', label: 'Status' }, { id: 'survivability', label: 'Survivability' }],
  kinds: { primary: 'Primary weapons', secondary: 'Secondary weapons', melee: 'Melee weapons', warframe: 'Warframes', mod: 'Weapon mods' },
  statLabels: { damage: 'Total damage', crit_chance: 'Critical chance (%)', crit_mult: 'Critical multiplier', status_chance: 'Status chance (%)', fire_rate: 'Attacks per second', magazine: 'Magazine', reload: 'Reload (s)', multishot: 'Multishot', mastery: 'Mastery rank', disposition: 'Riven disposition', health: 'Health', shield: 'Shield', armor: 'Armour', energy: 'Energy', sprint: 'Sprint speed', drain: 'Max-rank drain', rank: 'Max rank' },
  limitations: [
    'Charge time is not counted, so bows and other charged weapons score higher than they play.',
    'Enemy armour, resistances, status damage over time, headshots and damage quantisation are not modelled.',
    'Warframe mods, arcanes, Rivens, stances and Incarnon forms are not in the dataset yet.',
    'The first listed attack is used. Charge time and explosion damage are not added.',
  ],
  accepts(ctx, slot, item) {
    if (!slot.id.startsWith('mod-')) return true
    const weapon = ctx.equipped.weapon
    return !!weapon && fits(weapon, item) && !MODS.some((id) => id !== slot.id && ctx.equipped[id] && family(ctx.equipped[id].name) === family(item.name))
  },
  validate(ctx) {
    const issues: Issue[] = [], weapon = ctx.equipped.weapon, seen = new Map<string, string>()
    for (const id of MODS) {
      const mod = ctx.equipped[id]
      if (!mod) continue
      if (!weapon) issues.push({ level: 'error', slot: id, message: 'Choose a weapon before adding mods.' })
      else if (!fits(weapon, mod)) issues.push({ level: 'error', slot: id, message: `${mod.name} does not fit ${weapon.name}.` })
      const f = family(mod.name), other = seen.get(f)
      if (other) issues.push({ level: 'error', slot: id, message: other === mod.name ? `${mod.name} is equipped twice.` : `${mod.name} and ${other} cannot be used together.` })
      seen.set(f, mod.name)
      const { ignored } = parseMod(mod)
      if (ignored.length) issues.push({ level: 'warning', slot: id, message: `${mod.name}, not counted: ${ignored.join('; ').slice(0, 160)}` })
    }
    const min = equippedMods(ctx).reduce((n, m) => n + Math.ceil((m.stats.drain ?? 0) / 2), 0)
    if (min > 60) issues.push({ level: 'error', message: `These mods need at least ${min} capacity even with every slot polarised. The limit is 60 with an Orokin Catalyst.` })
    return issues
  },
  calculate(ctx) {
    const metrics: Record<string, number | null> = Object.fromEntries(warframe.metrics.map((m) => [m.id, null])), steps: CalcStep[] = []
    const frame = ctx.equipped.warframe, weapon = ctx.equipped.weapon, mods = equippedMods(ctx), input = ctx.config.inputs
    if (frame) metrics.ehp = (frame.stats.health ?? 0) * (1 + (frame.stats.armor ?? 0) / 300) + (frame.stats.shield ?? 0)
    if (!weapon) return { metrics, steps }
    const keep = (b: Bonus) => !b.conditional || input.conditional === true
    const total: Record<string, number> = {}
    let faction = 0
    for (const m of mods) for (const b of parseMod(m).bonuses) {
      if (!keep(b) || b.key === 'type') continue
      if (b.key === 'faction') { if (b.type === input.target_faction) faction += b.value; continue }
      total[b.key] = (total[b.key] ?? 0) + b.value * (b.bowDouble && weapon.type === 'Bow' ? 2 : 1)
    }
    if (mods.some(semiOnly)) total.fire_rate = 0
    const g = (k: string) => 1 + (total[k] ?? 0), s = weapon.stats
    const types = damageTypes(weapon, mods, total.damage ?? 0, keep)
    const hit = Object.values(types).reduce((n, v) => n + v, 0)
    const multishot = (s.multishot ?? 1) * g('multishot'), cc = Math.max(0, ((s.crit_chance ?? 0) / 100) * g('crit_chance')), cm = (s.crit_mult ?? 1) * g('crit_damage')
    const crit = 1 + cc * (cm - 1), rate = (s.fire_rate ?? 0) * Math.max(0.05, g('fire_rate')), status = ((s.status_chance ?? 0) / 100) * g('status')
    const perAttack = hit * multishot * crit * (1 + faction), burst = perAttack * rate
    const magazine = weapon.kind === 'melee' ? 0 : Math.max(1, Math.round((s.magazine ?? 0) * g('magazine'))), reload = (s.reload ?? 0) / Math.max(0.05, g('reload'))
    const cycle = magazine / rate + reload, sustained = magazine && s.magazine && s.reload ? (perAttack * magazine) / cycle : burst
    Object.assign(metrics, { hit_damage: hit, multishot, crit_chance: cc, crit_mult: cm, status_chance: status, procs: status * multishot * rate, fire_rate: rate, burst_dps: burst, sustained_dps: sustained, reload: weapon.kind === 'melee' ? null : reload,
      drain: mods.reduce((n, m) => n + (m.stats.drain ?? 0), 0), drain_polarised: mods.reduce((n, m) => n + Math.ceil((m.stats.drain ?? 0) / 2), 0) })
    for (const [t, v] of Object.entries(types)) steps.push({ label: `${t[0]!.toUpperCase()}${t.slice(1)} damage`, value: v })
    steps.push({ label: 'Damage per projectile', value: hit }, { label: 'Multishot', value: multishot, format: 'multiplier' }, { label: 'Average critical multiplier', value: crit, format: 'multiplier' }, { label: 'Attacks per second', value: rate }, { label: 'Burst DPS', value: burst })
    const seconds = Number(input.duration), points: [number, number][] = []
    for (let i = 0; i <= 60; i++) {
      const t = (seconds * i) / 60, attacks = sustained === burst ? t * rate : Math.floor(t / cycle) * magazine + Math.min(magazine, (t % cycle) * rate)
      points.push([t, attacks * perAttack])
    }
    return { metrics, steps, series: { xLabel: 'Seconds', yLabel: 'Total damage', points } }
  },
}
