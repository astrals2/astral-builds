import type { CalcContext, CalcStep, GameAdapter, GameItem, Issue } from '@/core/types'

const PHYSICAL = ['impact', 'puncture', 'slash'] as const
const BASIC = ['heat', 'cold', 'electricity', 'toxin'] as const
const COMBINE: Record<string, string> = { 'cold+heat': 'blast', 'electricity+heat': 'radiation', 'heat+toxin': 'gas', 'cold+electricity': 'magnetic', 'cold+toxin': 'viral', 'electricity+toxin': 'corrosive' }
const FACTIONS = ['Grineer', 'Corpus', 'Infested', 'Orokin', 'Murmur']
/** These need a semi-automatic trigger and fix the fire rate. The dataset omits both rules. */
const semiOnly = (mod: GameItem) => /^Semi-/.test(mod.name)
const MODS = Array.from({ length: 8 }, (_, i) => `mod-${i + 1}`), FRAME_MODS = Array.from({ length: 8 }, (_, i) => `frame-mod-${i + 1}`)
const WEAPON_MODS = [...MODS, 'exilus'], ALL_FRAME_MODS = [...FRAME_MODS, 'frame-exilus'], FRAME_ARCANES = ['frame-arcane-1', 'frame-arcane-2']
/** Versions that replace a mod under a different name. */
const FAMILY: Record<string, string> = {
  'galvanized chamber': 'split chamber', 'galvanized diffusion': 'barrel diffusion', 'galvanized hell': "hell's chamber", 'galvanized aptitude': 'rifle aptitude',
  'galvanized savvy': 'shotgun savvy', 'galvanized shot': 'sure shot', 'galvanized steel': 'true steel', 'sacrificial steel': 'true steel', 'sacrificial pressure': 'pressure point',
  'amalgam ripkas true steel': 'true steel', 'amalgam furax body count': 'body count', 'amalgam javlok magazine warp': 'magazine warp', 'amalgam argonak metal auger': 'metal auger', 'amalgam daikyu target acquired': 'target acquired',
}
const family = (name: string) => { const n = name.toLowerCase(); return FAMILY[n] ?? n.replace(/^(primed|umbral|sacrificial|amalgam|archon|spectral|flawed) /, '') }

const KEYS: [RegExp, string][] = [
  [/^(melee )?damage$/i, 'damage'], [/^multishot$/i, 'multishot'], [/^critical chance$/i, 'crit_chance'], [/^critical damage$/i, 'crit_damage'], [/^status chance$/i, 'status'],
  [/^(fire rate|attack speed)$/i, 'fire_rate'], [/^magazine capacity$/i, 'magazine'], [/^reload speed$/i, 'reload'], [/^(heat|cold|electricity|toxin|impact|puncture|slash)$/i, 'type'], [/^damage to (\w+)$/i, 'faction'], [/^weapon recoil$/i, 'recoil'],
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
    if (/^(on|while) .+:$/i.test(line)) { header = true; continue }
    const f = /^x(\d+(?:\.\d+)?) Damage to (\w+)$/i.exec(line)
    if (f) { bonuses.push({ key: 'faction', type: f[2], value: Number(f[1]) - 1, conditional: header, bowDouble: false }); continue }
    // Arcanes also put the condition and the bonus on one line: "While Overshields Active: +300% Critical Chance".
    const inline = /^(?:on|while) [^:]+: *(?:gain )?(\+.+)$/i.exec(line), timed = header || !!inline
    const cap = /stacks up to (\d+)(x|%)/i.exec(line)
    let read = false
    for (const part of (inline?.[1] ?? line).split(/ and (?=[+-]\d)/i)) {
      const m = /^([+-]?\d+(?:\.\d+)?)% (.+)$/.exec(part)
      if (!m) continue
      const stacks = cap ? (cap[2] === 'x' ? Number(cap[1]) : Number(cap[1]) / Number(m[1])) : 1
      const bowDouble = /x2 for bows/i.test(m[2]!), brief = / for [\d.]+s|when aiming| on weak point hits/i.test(line)
      const rest = m[2]!.replace(/\(x2 for (bows|heavy attacks)\)/i, '').replace(/ on weak point hits/i, '').replace(/ for [\d.]+s\.?.*$/i, '').replace(/\.? stacks up to .*$/i, '').replace(/ when aiming.*$/i, '').trim()
      const key = KEYS.find(([re]) => re.test(rest))
      if (!key) continue
      read = true
      bonuses.push({ key: key[1], type: key[1] === 'type' ? rest.toLowerCase() : key[1] === 'faction' ? key[0].exec(rest)![1] : undefined, value: (Number(m[1]) / 100) * stacks, conditional: timed || brief, bowDouble })
    }
    if (!read) ignored.push(line)
  }
  const out = { bonuses, ignored }
  parsed.set(mod, out)
  return out
}

interface FrameBonus { key: 'health' | 'armor' | 'shield' | 'sprint'; how: 'percent' | 'flat' | 'times'; value: number; conditional: boolean }
const parsedFrame = new WeakMap<GameItem, { bonuses: FrameBonus[]; ignored: string[] }>()
const FRAME_LINE = /^(?:Squad (?:gains|receives) )?(?:\d+% chance for )?([+-]\d[\d,]*(?:\.\d+)?)(%?) (?:Max(?:imum)? )?(Health|Armor|Shield Capacity|Sprint Speed)(?! (?:Regen|Orb|Pickup))(.*)$/i
/** The same for mods, auras and arcanes of the Warframe itself. Only health, armour, shields and sprint speed are read. */
export function parseFrameMod(mod: GameItem) {
  const hit = parsedFrame.get(mod)
  if (hit) return hit
  const bonuses: FrameBonus[] = [], ignored: string[] = []
  let header = false
  for (const line of mod.effects) {
    if (/^(on|while) .+:$/i.test(line)) { header = true; continue }
    const shields = /^x(\d*\.\d+) Max Shield Capacity$/i.exec(line)?.[1] ?? (/^Remove all Shields/i.test(line) ? '0' : undefined)
    if (shields !== undefined) bonuses.push({ key: 'shield', how: 'times', value: Number(shields), conditional: false })
    let read = false
    // "Squad's Companions receive ..." is not about the Warframe.
    for (const part of /\bcompanions?\b/i.test(line) ? [] : line.split(/ and (?=[+-]\d)/i)) {
      const m = FRAME_LINE.exec(part), tail = m?.[4]!.trim() ?? '', stacks = Number(/stacks up to (\d+)x/i.exec(line)?.[1] ?? 1)
      // Anything left over that is not a duration or a stack limit is a condition nobody can set here.
      if (!m || !/^\.?\s*(for [\d.]+s\b.*)?(stacks up to \d+x\.?)?$/i.test(tail)) continue
      read = true
      const key = ({ health: 'health', armor: 'armor', 'shield capacity': 'shield', 'sprint speed': 'sprint' } as const)[m[3]!.toLowerCase() as 'health']
      bonuses.push({ key, how: m[2] ? 'percent' : 'flat', value: (Number(m[1]!.replace(/,/g, '')) / (m[2] ? 100 : 1)) * stacks, conditional: header || / for [\d.]+s/.test(line) || stacks > 1 })
    }
    if (!read && shields !== '0' && line !== '+1 Arcane Revive') ignored.push(line)
  }
  const out = { bonuses, ignored }
  parsedFrame.set(mod, out)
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

const frameName = (f: GameItem) => f.name.replace(/ (Prime|Umbra)$/, '').toLowerCase()
/** Mods made for one Warframe name it; the rest say WARFRAME. */
const fitsFrame = (frame: GameItem, mod: GameItem) => { const c = String(mod.data?.compat ?? '').toLowerCase(); return c === 'warframe' || c === frame.name.toLowerCase() || c === frameName(frame) }
function fitsArcane(weapon: GameItem, arcane: GameItem): boolean {
  const f = String(arcane.data?.fits ?? '').toLowerCase()
  return f === weapon.kind || f === String(weapon.type ?? '').toLowerCase()
}
const fitsStance = (weapon: GameItem, stance: GameItem) => ((stance.data?.stances as string[] | undefined) ?? []).some((t) => ((weapon.data?.stances as string[] | undefined) ?? []).includes(t))
/** "Squad receives +60% Melee Damage" and the like: which weapons, how much. */
function auraDamage(aura: GameItem | undefined, weapon: GameItem, conditional: boolean): number {
  let sum = 0, header = false
  for (const line of aura?.effects ?? []) {
    if (/^on .+:$/i.test(line)) { header = true; continue }
    const m = /^Squad (?:receives|gains) \+?(\d+(?:\.\d+)?)% (Melee|Rifle|Shotgun|Pistol|Sniper Rifle|Weapon) Damage\b/i.exec(line)
    if (!m || (header && !conditional)) continue
    const of = m[2]!.toLowerCase(), sniper = weapon.type === 'Sniper', shotgun = weapon.type === 'Shotgun'
    if (of === 'weapon' || (of === 'melee' && weapon.kind === 'melee') || (of === 'pistol' && weapon.kind === 'secondary') || (weapon.kind === 'primary' && ((of === 'shotgun' && shotgun) || (of === 'sniper rifle' && sniper) || (of === 'rifle' && !shotgun)))) sum += Number(m[1]) / 100
  }
  return sum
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

const pick = (ctx: CalcContext, ids: string[]) => ids.map((id) => ctx.equipped[id]).filter((m): m is GameItem => !!m)
const equippedMods = (ctx: CalcContext) => pick(ctx, WEAPON_MODS)
const polarised = (mods: GameItem[]) => mods.reduce((n, m) => n + Math.ceil((m.stats.drain ?? 0) / 2), 0)

export const warframe: GameAdapter = {
  slug: 'warframe', adapterVersion: '2.0.0',
  slots: [
    { id: 'weapon', label: 'Weapon', kinds: ['primary', 'secondary', 'melee'], group: 'Weapon', required: true },
    ...MODS.map((id, i) => ({ id, label: `Mod ${i + 1}`, kinds: ['mod'], group: 'Mods' })),
    { id: 'exilus', label: 'Exilus mod', kinds: ['mod'], group: 'Mods' }, { id: 'stance', label: 'Stance', kinds: ['stance'], group: 'Mods' }, { id: 'weapon-arcane', label: 'Weapon arcane', kinds: ['weapon-arcane'], group: 'Mods' },
    { id: 'warframe', label: 'Warframe', kinds: ['warframe'], group: 'Warframe' }, { id: 'aura', label: 'Aura', kinds: ['aura'], group: 'Warframe' },
    ...FRAME_MODS.map((id, i) => ({ id, label: `Warframe mod ${i + 1}`, kinds: ['frame-mod'], group: 'Warframe' })), { id: 'frame-exilus', label: 'Warframe Exilus mod', kinds: ['frame-mod'], group: 'Warframe' },
    ...FRAME_ARCANES.map((id, i) => ({ id, label: `Warframe arcane ${i + 1}`, kinds: ['frame-arcane'], group: 'Warframe' })),
  ],
  inputs: [
    { id: 'conditional', label: 'Conditional bonuses at full stacks', group: 'conditions', type: 'boolean', default: false, help: 'Counts on-kill and on-headshot bonuses at their maximum.' },
    { id: 'target_faction', label: 'Target faction', group: 'target', type: 'select', default: 'none', options: [{ value: 'none', label: 'No faction bonus' }, ...FACTIONS.map((f) => ({ value: f, label: f }))] },
    { id: 'duration', label: 'Fight length', group: 'target', type: 'number', default: 30, min: 1, max: 300, unit: 's' },
  ],
  metrics: [
    { id: 'burst_dps', label: 'Burst DPS', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'burst' },
    { id: 'sustained_dps', label: 'Sustained DPS', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'sustained' },
    { id: 'hit_damage', label: 'Damage per projectile', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, formula: 'hit' },
    { id: 'multishot', label: 'Multishot', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', digits: 2 },
    { id: 'crit_chance', label: 'Critical chance', format: 'percent', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true },
    { id: 'crit_mult', label: 'Critical multiplier', format: 'multiplier', group: 'offence', higherIsBetter: true, provenance: 'calculated' },
    { id: 'status_chance', label: 'Status chance', format: 'percent', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true },
    { id: 'procs', label: 'Status effects per second', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 2 },
    { id: 'fire_rate', label: 'Attacks per second', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', digits: 2 },
    { id: 'reload', label: 'Reload time', format: 'seconds', group: 'utility', higherIsBetter: false, provenance: 'calculated' },
    { id: 'recoil', label: 'Weapon recoil', format: 'percent', group: 'utility', higherIsBetter: false, provenance: 'calculated', objective: true, digits: 0 },
    { id: 'ehp', label: 'Effective health', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'ehp' },
    { id: 'sprint', label: 'Sprint speed', format: 'number', group: 'utility', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 2 },
    { id: 'stance_capacity', label: 'Mod capacity from a stance of the matching polarity', format: 'number', group: 'utility', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0 },
    { id: 'drain', label: 'Mod drain, no polarities', format: 'number', group: 'cost', higherIsBetter: false, provenance: 'calculated', digits: 0 },
    { id: 'drain_polarised', label: 'Mod drain, all slots polarised', format: 'number', group: 'cost', higherIsBetter: false, provenance: 'calculated', digits: 0 },
  ],
  formulas: [
    { id: 'hit', name: 'Damage per projectile', expression: 'Hit = Σ types [ Base × (1 + Damage%) × (1 + Physical%) ] + Base total × (1 + Damage%) × Element%', provenance: 'community', sourceUrl: 'https://wiki.warframe.com/w/Critical_Hit', variables: [{ symbol: 'Damage%', meaning: 'Sum of all damage mods' }, { symbol: 'Element%', meaning: 'Sum of elemental mods. Two basic elements merge, in mod order' }] },
    { id: 'crit', name: 'Average critical multiplier', expression: 'Crit = 1 + CritChance × (CritMultiplier − 1)', provenance: 'community', sourceUrl: 'https://wiki.warframe.com/w/Critical_Hit', variables: [{ symbol: 'CritChance', meaning: 'Can exceed 100%, which reaches higher crit tiers' }] },
    { id: 'burst', name: 'Burst DPS', expression: 'Burst = Hit × Multishot × Crit × AttacksPerSecond × (1 + Faction%)', provenance: 'community', sourceUrl: 'https://wiki.warframe.com/w/Critical_Hit', variables: [{ symbol: 'Faction%', meaning: 'Applies only if you pick a target faction' }] },
    { id: 'sustained', name: 'Sustained DPS', expression: 'Sustained = Damage per magazine ÷ (Magazine ÷ AttacksPerSecond + Reload)', provenance: 'community', sourceUrl: 'https://wiki.warframe.com/w/Critical_Hit', variables: [{ symbol: 'Reload', meaning: 'Base reload ÷ (1 + ReloadSpeed%)' }] },
    { id: 'ehp', name: 'Effective health', expression: 'EHP = Health × (1 + Health%) × (1 + Armor × (1 + Armor%) ÷ 300) + Shields × (1 + Shield%)', provenance: 'community', sourceUrl: 'https://wiki.warframe.com/w/Damage_2.0', variables: [{ symbol: 'Armor', meaning: 'Reduces health damage by Armor ÷ (Armor + 300)' }, { symbol: 'Health%', meaning: 'Sum over Warframe mods and the aura. Armor% and Shield% work the same way' }], notes: 'Starts from the unranked Warframe. Flat bonuses are added after the percentages.' },
  ],
  categories: [{ id: 'primary', label: 'Primary' }, { id: 'secondary', label: 'Secondary' }, { id: 'melee', label: 'Melee' }, { id: 'critical', label: 'Critical' }, { id: 'status', label: 'Status' }, { id: 'survivability', label: 'Survivability' }],
  kinds: { primary: 'Primary weapons', secondary: 'Secondary weapons', melee: 'Melee weapons', warframe: 'Warframes', mod: 'Weapon mods', stance: 'Stances', 'weapon-arcane': 'Weapon arcanes', aura: 'Auras', 'frame-mod': 'Warframe mods', 'frame-arcane': 'Warframe arcanes' },
  statLabels: { damage: 'Total damage', crit_chance: 'Critical chance (%)', crit_mult: 'Critical multiplier', status_chance: 'Status chance (%)', fire_rate: 'Attacks per second', magazine: 'Magazine', reload: 'Reload (s)', multishot: 'Multishot', mastery: 'Mastery rank', disposition: 'Riven disposition', health: 'Health', shield: 'Shield', armor: 'Armour', energy: 'Energy', sprint: 'Sprint speed', drain: 'Max-rank drain', capacity: 'Mod capacity given', rank: 'Max rank' },
  limitations: [
    'Charge time is not counted, so bows and other charged weapons score higher than they play.',
    'Enemy armour, resistances, status damage over time, headshots and damage quantisation are not modelled.',
    'Rivens have random stats and Incarnon forms are not in the data, so neither is included. Stance combos and their multipliers are not in the data either.',
    'Set bonuses (Umbral, Gladiator, Augur and others), damage resistance, health regeneration and abilities are not counted in effective health.',
    'Arcane damage is added to the damage mods. Arcane lines without a plain bonus are listed as not counted.',
    'The first listed attack is used. Explosion damage is not added.',
  ],
  accepts(ctx, slot, item) {
    const { weapon, warframe: frame } = ctx.equipped, alone = (ids: string[]) => !ids.some((id) => id !== slot.id && ctx.equipped[id] && family(ctx.equipped[id].name) === family(item.name))
    if (WEAPON_MODS.includes(slot.id)) return !!weapon && (slot.id !== 'exilus' || item.data?.exilus === true) && fits(weapon, item) && alone(WEAPON_MODS)
    if (ALL_FRAME_MODS.includes(slot.id)) return !!frame && (slot.id !== 'frame-exilus' || item.data?.exilus === true) && fitsFrame(frame, item) && alone(ALL_FRAME_MODS)
    if (slot.id === 'stance') return !!weapon && fitsStance(weapon, item)
    if (slot.id === 'weapon-arcane') return !!weapon && fitsArcane(weapon, item)
    if (FRAME_ARCANES.includes(slot.id)) return !!frame && !FRAME_ARCANES.some((id) => id !== slot.id && ctx.equipped[id]?.id === item.id)
    return slot.id !== 'aura' || !!frame
  },
  validate(ctx) {
    const issues: Issue[] = [], { weapon, warframe: frame, stance, aura } = ctx.equipped, arcane = ctx.equipped['weapon-arcane']
    const error = (slot: string, message: string) => issues.push({ level: 'error', slot, message })
    const check = (ids: string[], owner: GameItem | undefined, what: string, ok: (o: GameItem, m: GameItem) => boolean, read: (m: GameItem) => { ignored: string[] }) => {
      const seen = new Map<string, string>()
      for (const id of ids) {
        const mod = ctx.equipped[id]
        if (!mod) continue
        const f = family(mod.name), other = seen.get(f)
        if (!owner) error(id, `Choose a ${what} before adding mods.`)
        else if (!ok(owner, mod)) error(id, `${mod.name} does not fit ${owner.name}.`)
        else if (id.endsWith('exilus') && mod.data?.exilus !== true) error(id, `${mod.name} is not an Exilus mod.`)
        else if (other) error(id, other === mod.name ? `${mod.name} is equipped twice.` : `${mod.name} and ${other} cannot be used together.`)
        seen.set(f, mod.name)
        const { ignored } = read(mod)
        if (ignored.length) issues.push({ level: 'warning', slot: id, message: `${mod.name}, not counted: ${ignored.join('; ').slice(0, 160)}` })
      }
    }
    check(WEAPON_MODS, weapon, 'weapon', fits, parseMod); check(ALL_FRAME_MODS, frame, 'Warframe', fitsFrame, parseFrameMod)
    if (stance && !(weapon && fitsStance(weapon, stance))) error('stance', weapon ? `${stance.name} does not fit ${weapon.name}.` : 'Choose a weapon before adding a stance.')
    if (arcane && !(weapon && fitsArcane(weapon, arcane))) error('weapon-arcane', weapon ? `${arcane.name} does not fit ${weapon.name}.` : 'Choose a weapon before adding an arcane.')
    if (arcane && parseMod(arcane).ignored.length) issues.push({ level: 'warning', slot: 'weapon-arcane', message: `${arcane.name}, not counted: ${parseMod(arcane).ignored.join('; ').slice(0, 160)}` })
    for (const id of ['aura', ...FRAME_ARCANES]) if (ctx.equipped[id] && !frame) error(id, 'Choose a Warframe first.')
    const [first, second] = FRAME_ARCANES.map((id) => ctx.equipped[id])
    if (first && first.id === second?.id) error('frame-arcane-2', `${first.name} is equipped twice.`)
    // A stance or an aura in a slot of its own polarity gives twice its capacity.
    const room = (extra: GameItem | undefined) => 60 + 2 * (extra?.stats.capacity ?? 0), need = polarised(equippedMods(ctx)), frameNeed = polarised(pick(ctx, ALL_FRAME_MODS))
    if (need > room(stance)) issues.push({ level: 'error', message: `These mods need at least ${need} capacity even with every slot polarised. The limit is ${room(stance)} with an Orokin Catalyst${stance ? ' and this stance' : ''}.` })
    if (frameNeed > room(aura)) issues.push({ level: 'error', message: `These Warframe mods need at least ${frameNeed} capacity even with every slot polarised. The limit is ${room(aura)} with an Orokin Reactor${aura ? ' and this aura' : ''}.` })
    return issues
  },
  calculate(ctx) {
    const metrics: Record<string, number | null> = Object.fromEntries(warframe.metrics.map((m) => [m.id, null])), steps: CalcStep[] = []
    const frame = ctx.equipped.warframe, weapon = ctx.equipped.weapon, mods = equippedMods(ctx), input = ctx.config.inputs
    if (frame) {
      const sum = { health: [0, 0, 1], armor: [0, 0, 1], shield: [0, 0, 1], sprint: [0, 0, 1] }
      for (const m of pick(ctx, ['aura', ...ALL_FRAME_MODS, ...FRAME_ARCANES])) for (const b of parseFrameMod(m).bonuses) if (!b.conditional || input.conditional === true) {
        const t = sum[b.key]
        if (b.how === 'times') t[2]! *= b.value; else t[b.how === 'percent' ? 0 : 1]! += b.value
      }
      const of = (k: keyof typeof sum, base: number | undefined) => Math.max(0, (base ?? 0) * (1 + sum[k][0]!) + (base ? sum[k][1]! : 0)) * sum[k][2]!
      const health = of('health', frame.stats.health), armor = of('armor', frame.stats.armor), shield = of('shield', frame.stats.shield)
      metrics.ehp = health * (1 + armor / 300) + shield; metrics.sprint = of('sprint', frame.stats.sprint)
      steps.push({ label: 'Health', value: health }, { label: 'Armour', value: armor }, { label: 'Shields', value: shield })
    }
    const stance = ctx.equipped.stance
    if (stance && weapon && stance.data?.polarity === weapon.data?.stancePolarity) metrics.stance_capacity = 2 * (stance.stats.capacity ?? 0)
    if (!weapon) return { metrics, steps }
    const keep = (b: Bonus) => !b.conditional || input.conditional === true
    const total: Record<string, number> = {}
    let faction = 0
    const arcane = ctx.equipped['weapon-arcane'], sources = arcane ? [...mods, arcane] : mods
    for (const m of sources) for (const b of parseMod(m).bonuses) {
      if (!keep(b) || b.key === 'type') continue
      if (b.key === 'faction') { if (b.type === input.target_faction) faction += b.value; continue }
      total[b.key] = (total[b.key] ?? 0) + b.value * (b.bowDouble && weapon.type === 'Bow' ? 2 : 1)
    }
    total.damage = (total.damage ?? 0) + auraDamage(ctx.equipped.aura, weapon, input.conditional === true)
    if (mods.some(semiOnly)) total.fire_rate = 0
    const g = (k: string) => 1 + (total[k] ?? 0), s = weapon.stats
    const types = damageTypes(weapon, mods, total.damage ?? 0, keep)
    const hit = Object.values(types).reduce((n, v) => n + v, 0)
    const multishot = (s.multishot ?? 1) * g('multishot'), cc = Math.max(0, ((s.crit_chance ?? 0) / 100) * g('crit_chance')), cm = (s.crit_mult ?? 1) * g('crit_damage')
    const crit = 1 + cc * (cm - 1), rate = (s.fire_rate ?? 0) * Math.max(0.05, g('fire_rate')), status = ((s.status_chance ?? 0) / 100) * g('status')
    const perAttack = hit * multishot * crit * (1 + faction), burst = perAttack * rate
    const magazine = weapon.kind === 'melee' ? 0 : Math.max(1, Math.round((s.magazine ?? 0) * g('magazine'))), reload = (s.reload ?? 0) / Math.max(0.05, g('reload'))
    const cycle = magazine / rate + reload, sustained = magazine && s.magazine && s.reload ? (perAttack * magazine) / cycle : burst
    Object.assign(metrics, { hit_damage: hit, multishot, crit_chance: cc, crit_mult: cm, status_chance: status, procs: status * multishot * rate, fire_rate: rate, burst_dps: burst, sustained_dps: sustained, recoil: Math.max(0, g('recoil')), reload: weapon.kind === 'melee' ? null : reload,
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
