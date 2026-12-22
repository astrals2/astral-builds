import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { destiny2 } from '@/games/destiny-2'
import { eldenRing } from '@/games/elden-ring'
import { genshinImpact } from '@/games/genshin-impact'
import { FOUR_PIECE } from '@/games/shared/genshin-sets'
import { helldivers2 } from '@/games/helldivers-2'
import { evaluate } from '@/core/engine'
import { adapters } from '@/games/registry'
import { monsterHunterWilds } from '@/games/monster-hunter-wilds'
import { monsterHunterWorld } from '@/games/monster-hunter-world'
import { parseSkillText, skillScope } from '@/games/shared/monster-hunter'
import { warframe } from '@/games/warframe'
import type { GameItem } from '@/core/types'
import { ctx, dataset } from '../helpers'

describe('Elden Ring', () => {
  const cases = JSON.parse(readFileSync('tests/fixtures/elden-ring-oracle.json', 'utf8')) as {
    weapon: string; affinity: string; attributes: Record<string, number>; twoHanding: boolean; upgrade: number; attack: Record<string, number>; spell: Record<string, number>
  }[]
  const metric = ['ar_physical', 'ar_magic', 'ar_fire', 'ar_lightning', 'ar_holy', 'poison', 'scarlet_rot', 'bleed', 'frost', 'sleep', 'madness', 'death_blight']
  it(`matches the independent calculator on ${cases.length} weapon setups`, () => {
    expect(cases.length).toBeGreaterThan(200)
    const items = dataset('elden-ring').items
    for (const c of cases) {
      const id = items.find((i) => i.name === c.weapon)!.id
      const { metrics } = eldenRing.calculate(ctx(eldenRing, { weapon: id }, { ...c.attributes, two_handing: c.twoHanding, upgrade: c.upgrade, affinity: c.affinity }))
      metric.forEach((m, i) => expect(metrics[m] ?? 0, `${c.weapon} ${c.affinity} +${c.upgrade} ${m}`).toBeCloseTo(c.attack[i] ?? 0, 6))
      const spell = Math.max(0, ...Object.values(c.spell))
      if (spell) expect(metrics.spell_scaling).toBeCloseTo(spell, 6)
    }
  })
  it('derives level from attributes', () => {
    // Vagabond starts at level 9 with 15/10/11/14/13/9/9/7.
    const r = eldenRing.calculate(ctx(eldenRing, {}, { vigor: 15, mind: 10, endurance: 11, str: 14, dex: 13, int: 9, fai: 9, arc: 7 }))
    expect(r.metrics.level).toBe(9)
  })
  it('warns when requirements are not met and rejects an unsupported affinity', () => {
    const issues = eldenRing.validate(ctx(eldenRing, { weapon: 'uchigatana' }, { affinity: 'Unique' }))
    expect(issues.some((i) => i.level === 'error' && /affinity/i.test(i.message))).toBe(true)
    // Somber weapons have a single variant, so the affinity setting is ignored for them.
    const somber = eldenRing.validate(ctx(eldenRing, { weapon: 'moonveil' }, { str: 10, dex: 10, int: 10, affinity: 'Heavy' }))
    expect(somber.some((i) => i.level === 'error')).toBe(false)
    expect(somber.some((i) => i.level === 'warning' && /INT/.test(i.message))).toBe(true)
  })
})

describe('Elden Ring equipment', () => {
  const calc = (slots: Record<string, string>, inputs = {}) => eldenRing.calculate(ctx(eldenRing, slots, inputs)).metrics
  const errors = (slots: Record<string, string>, inputs = {}) => eldenRing.validate(ctx(eldenRing, slots, inputs)).filter((i) => i.level === 'error').map((i) => i.slot)
  it('reads HP and equip load from the curves in the game files', () => {
    expect([1, 40, 60, 99].map((vigor) => calc({}, { vigor }).hp)).toEqual([300, 1450, 1900, 2100])
    expect([8, 25, 60].map((endurance) => calc({}, { endurance }).max_load)).toEqual([45, 72, 120])
  })
  it('files each armour piece under the part of the body it covers', () => {
    const kind = (id: string) => dataset('elden-ring').items.find((i) => i.id === id)?.kind
    expect([kind('rotten-duelist-greaves'), kind('fias-robe'), kind('deathbed-dress')]).toEqual(['legs', 'chest', 'chest'])
  })
  it('multiplies damage taken by each armour piece', () => {
    const m = calc({ chest: 'scale-armor', legs: 'leather-trousers' }, { vigor: 60 }), taken = 0.881 * 0.935
    expect(m.negation_physical).toBeCloseTo(1 - taken, 6)
    expect(m.ehp).toBeCloseTo(1900 / taken, 3)
    expect(m.weight).toBeCloseTo(8.8 + 5.5, 6)
    expect(m.poise).toBeCloseTo(29, 6)
  })
  it('applies talismans to attributes, HP, load and damage taken', () => {
    expect(calc({ 'talisman-1': 'crimson-amber-medallion-2' }, { vigor: 60 }).hp).toBeCloseTo(1900 * 1.08, 6)
    expect(calc({ 'talisman-1': 'great-jars-arsenal' }, { endurance: 25 }).max_load).toBeCloseTo(72 * 1.19, 6)
    expect(calc({ 'talisman-1': 'dragoncrest-greatshield-talisman' }).negation_physical).toBeCloseTo(0.2, 6)
    expect(calc({ 'talisman-1': 'bull-goats-talisman', chest: 'scale-armor' }).poise).toBeCloseTo(18 / 0.75, 6)
    const attributes = { str: 20, dex: 40 }
    expect(calc({ weapon: 'uchigatana', 'talisman-1': 'prosthesis-wearer-heirloom' }, attributes).ar_total).toBeCloseTo(calc({ weapon: 'uchigatana' }, { ...attributes, dex: 45 }).ar_total!, 6)
    // Attributes from equipment do not change the level.
    expect(calc({ 'talisman-1': 'radagons-soreseal' }).level).toBe(calc({}).level)
  })
  it('does not count an effect that has a condition', () => {
    const plain = calc({ weapon: 'uchigatana' })
    for (const id of ['crucible-scale-talisman', 'ritual-shield-talisman', 'blue-feathered-branchsword', 'blue-dancer-charm']) expect(calc({ weapon: 'uchigatana', 'talisman-1': id }), id).toMatchObject({ ar_total: plain.ar_total, negation_physical: 0 })
  })
  it('multiplies attack rating by the strongest hit of the ash of war', () => {
    const base = calc({ weapon: 'uchigatana', ash: 'unsheathe' })
    expect(base.skill_hit).toBeCloseTo(base.ar_total! * 2.45, 3)
    expect(calc({ weapon: 'uchigatana', ash: 'unsheathe', 'talisman-1': 'shard-of-alexander' }).skill_hit).toBeCloseTo(base.skill_hit! * 1.15, 3)
    expect(calc({ weapon: 'uchigatana' }).skill_hit).toBeNull()
  })
  it('raises spells with the talisman of their school only', () => {
    const staff = { weapon: 'carian-glintstone-staff' }, inputs = { int: 60 }, plain = calc(staff, inputs)
    expect(plain.spell_power).toBeCloseTo(plain.spell_scaling!, 6)
    expect(calc({ ...staff, 'talisman-1': 'graven-mass-talisman' }, inputs).spell_power).toBeCloseTo(plain.spell_power! * 1.08, 6)
    expect(calc({ ...staff, 'talisman-1': 'flocks-canvas-talisman' }, inputs).spell_power).toBeCloseTo(plain.spell_power!, 6)
  })
  it('keeps ashes, talismans and weight inside the rules', () => {
    expect(errors({ weapon: 'moonveil', ash: 'unsheathe' })).toEqual(['ash'])
    expect(errors({ weapon: 'uchigatana', ash: 'prelates-charge' })).toEqual(['ash'])
    expect(errors({ weapon: 'uchigatana', ash: 'unsheathe' })).toEqual([])
    expect(errors({ 'talisman-1': 'erdtrees-favor', 'talisman-2': 'erdtrees-favor-2' })).toEqual(['talisman-2'])
    expect(errors({ chest: 'bull-goat-armor', legs: 'bull-goat-greaves', head: 'bull-goat-helm' }, { endurance: 1 })).toEqual([undefined])
  })
})

describe('Monster Hunter shared rules', () => {
  it('reads attack and affinity from skill text', () => {
    expect(parseSkillText('Attack +4% Bonus: +9')).toEqual({ attackPct: 4, attack: 9 })
    expect(parseSkillText('While active, grants Attack +28 and increases Affinity by 20%')).toEqual({ attack: 28, affinity: 20 })
    expect(parseSkillText('Attacks that hit weak spots have 30% increased affinity, with an extra 20% on wounded parts.')).toEqual({ affinity: 30, woundAffinity: 20 })
    expect(parseSkillText('While active, increases attack power by 40% and increases defense by 150 points.')).toEqual({ attackPct: 40, defense: 150 })
    expect(parseSkillText('Increases damage dealt by critical hits by 40%.')).toEqual({ critDamage: 40 })
    expect(parseSkillText('Fire attack +20% Bonus: +60')).toEqual({ elementPct: 20, element: 60 })
  })
})

describe('which skills count', () => {
  it.each([
    ['Attack Boost', 'Attack +21 Affinity +5%', 'always'], ['Critical Boost', 'Increases damage dealt by critical hits by 40%.', 'always'], ['Attack Boost', 'Attack +4% Bonus: +9', 'always'], ['Handicraft', 'Weapon sharpness +50', 'always'],
    ['Critical Eye', 'Affinity +20%', 'always'], ['Fire Attack', 'Fire attack +20% Bonus: +60', 'always'],
    ['Weakness Exploit', 'Attacks that hit weak points gain affinity +5%, with an extra 3% on wounds.', 'weak_point'],
    ['Agitator', 'Attack +4 and affinity +3% while active.', 'conditional'], ['Foray', 'Attack +15 and affinity +20% against large monsters affected by poison or paralysis.', 'conditional'],
    ['Critical Draw', 'Affinity +100%', 'specific'], ['Critical Draw', 'Draw attack affinity +100%', 'specific'], ['Airborne', 'Jumping attack power +10%', 'specific'], ['Rapid Morph', 'Speed +30% Morph attack power +20%', 'specific'],
    ['Artillery', "Increases power of each attack by 50% and reduces Wyvern's Fire cooldown by 70%.", 'specific'],
  ])('%s: "%s" is %s', (name, text, scope) => expect(skillScope(name, text)).toBe(scope))
})

describe('Monster Hunter: World', () => {
  it('multiplies raw by sharpness and affinity', () => {
    // Purgation's Atrocity: 210 raw, best sharpness blue (x1.2), no affinity, dragon 150 (x1.0625).
    const r = monsterHunterWorld.calculate(ctx(monsterHunterWorld, { weapon: 'purgations-atrocity' }))
    expect(r.metrics.efr).toBeCloseTo(210 * 1.2, 6)
    expect(r.metrics.element).toBeCloseTo(15 * 1.0625, 6)
  })
  it('only counts conditional skills when the condition is on', () => {
    const jewel = dataset('monster-hunter-world').items.find((i) => i.name === 'Tenderizer Jewel 2')!
    const slots = { weapon: 'purgations-atrocity', 'deco-1': jewel.id }
    expect(monsterHunterWorld.calculate(ctx(monsterHunterWorld, slots)).metrics.affinity).toBe(0)
    expect(monsterHunterWorld.calculate(ctx(monsterHunterWorld, slots, { weak_point: true })).metrics.affinity).toBeCloseTo(0.1, 9)
  })
  it('has Master Rank weapons, and negative affinity where the game has it', () => {
    const w = dataset('monster-hunter-world').items.filter((i) => i.kind === 'weapon')
    expect(w.filter((i) => Number(i.rarity) >= 9).length).toBeGreaterThan(1000)
    expect(w.find((i) => i.name === 'Flammenzahn')!.stats.affinity).toBe(-30)
  })
  it('stops a skill at its normal limit until the matching secret raises it', () => {
    const d = dataset('monster-hunter-world'), skill = (name: string, level: number, id: string) => ({ id, kind: 'charm', name: id, stats: {}, effects: [], tags: [], data: { skills: [{ name, level }] } })
    const with_ = (slots: Record<string, GameItem>) => monsterHunterWorld.calculate({ ...ctx(monsterHunterWorld, { weapon: 'purgations-atrocity' }, { conditional: true }), equipped: { weapon: d.items.find((i) => i.id === 'purgations-atrocity')!, ...slots } }).metrics.true_raw!
    const five = with_({ charm: skill('Agitator', 5, 'five') }), seven = with_({ charm: skill('Agitator', 7, 'seven') })
    expect(seven).toBe(five)
    expect(with_({ charm: skill('Agitator', 7, 'seven'), head: { ...skill('Agitator Secret', 1, 'secret'), kind: 'head' } })).toBeGreaterThan(five)
  })
  it('rejects a decoration that no slot can hold', () => {
    const d = dataset('monster-hunter-world').items.find((i) => i.kind === 'decoration' && i.stats.slot === 4)!
    const issues = monsterHunterWorld.validate(ctx(monsterHunterWorld, { weapon: 'purgations-atrocity', 'deco-1': d.id }))
    expect(issues.some((i) => i.level === 'error')).toBe(true)
  })
})

describe('Monster Hunter gear', () => {
  it.each([[monsterHunterWorld, 'deco-', ['weapon', 'head', 'chest', 'gloves', 'waist', 'legs']], [monsterHunterWilds, 'armor-deco-', ['head', 'chest', 'gloves', 'waist', 'legs']]] as const)('%s has a place for every decoration its gear can hold', (a, prefix, gear) => {
    const items = dataset(a.slug).items, most = gear.reduce((n, kind) => n + Math.max(...items.filter((i) => i.kind === kind).map((i) => (i.data?.slots as number[]).length)), 0)
    expect(a.slots.filter((s) => s.id.startsWith(prefix)).length).toBeGreaterThanOrEqual(most)
  })
  it('counts skill levels up to each maximum, and not above it', () => {
    const jewel = dataset('monster-hunter-world').items.find((i) => i.kind === 'decoration' && i.name === 'Attack Jewel 1')!, charm = { ...jewel, kind: 'charm', data: { skills: [{ name: 'Attack Boost', level: 9 }] } }
    const c = ctx(monsterHunterWorld, { weapon: 'purgations-atrocity' })
    expect(monsterHunterWorld.calculate({ ...c, equipped: { ...c.equipped, charm } }).metrics).toMatchObject({ skill_levels: 7, wasted: 2 })
  })
})

describe('Monster Hunter Wilds', () => {
  const find = (n: string) => dataset('monster-hunter-wilds').items.find((i) => i.name === n)!
  it('applies weapon skills, affinity and sharpness', () => {
    // Sieglinde: 210 raw, 15% affinity, best sharpness white (x1.32).
    const r = monsterHunterWilds.calculate(ctx(monsterHunterWilds, { weapon: find('Sieglinde').id }))
    expect(r.metrics.efr).toBeCloseTo(210 * 1.32 * (1 + 0.15 * 0.25), 6)
  })
  it('keeps weapon and armour decorations in their own slots', () => {
    const armourDeco = dataset('monster-hunter-wilds').items.find((i) => i.kind === 'armor-decoration' && i.stats.slot === 1)!
    const issues = monsterHunterWilds.validate(ctx(monsterHunterWilds, { weapon: find('Sieglinde').id, 'armor-deco-1': armourDeco.id }))
    expect(issues.some((i) => i.level === 'error')).toBe(true)
  })
})

describe('Warframe', () => {
  const inputs = { target_faction: 'none' }
  it('leaves an unmodded weapon at its listed values', () => {
    const r = warframe.calculate(ctx(warframe, { weapon: 'soma-prime' }, inputs))
    expect(r.metrics.hit_damage).toBeCloseTo(12, 4)
    expect(r.metrics.burst_dps).toBeCloseTo(12 * (1 + 0.3 * 2) * 15, 2)
    expect(r.metrics.sustained_dps).toBeCloseTo((12 * 1.6 * 200) / (200 / 15 + 3), 2)
  })
  it('stacks damage additively and elements multiplicatively', () => {
    const r = warframe.calculate(ctx(warframe, { weapon: 'soma-prime', 'mod-1': 'serration', 'mod-2': 'split-chamber', 'mod-3': 'hellfire' }, inputs))
    expect(r.metrics.hit_damage).toBeCloseTo(12 * 2.65 * 1.9, 3)
    expect(r.metrics.multishot).toBeCloseTo(1.9, 6)
  })
  it('combines elements in mod order', () => {
    const r = warframe.calculate(ctx(warframe, { weapon: 'soma-prime', 'mod-1': 'cryo-rounds', 'mod-2': 'infected-clip', 'mod-3': 'hellfire' }, inputs))
    expect(r.steps.some((s) => /Viral/.test(s.label))).toBe(true)
    expect(r.steps.some((s) => /Heat/.test(s.label))).toBe(true)
  })
  it('rejects duplicates, incompatible mods and mutually exclusive versions', () => {
    const errors = (mods: Record<string, string>) => warframe.validate(ctx(warframe, { weapon: 'soma-prime', ...mods })).filter((i) => i.level === 'error').length
    expect(errors({ 'mod-1': 'serration' })).toBe(0)
    expect(errors({ 'mod-1': 'serration', 'mod-2': 'serration' })).toBeGreaterThan(0)
    expect(errors({ 'mod-1': 'hornet-strike' })).toBeGreaterThan(0)
    expect(errors({ 'mod-1': 'cryo-rounds', 'mod-2': 'primed-cryo-rounds' })).toBeGreaterThan(0)
  })
  it('applies faction multipliers only against that faction', () => {
    const dps = (target_faction: string) => warframe.calculate(ctx(warframe, { weapon: 'soma-prime', 'mod-1': 'primed-bane-of-grineer' }, { target_faction })).metrics.burst_dps!
    expect(dps('Grineer') / dps('none')).toBeCloseTo(1.55, 6)
    expect(dps('Corpus')).toBeCloseTo(dps('none'), 6)
  })
  it('keeps semi-automatic mods off automatic weapons, and variants apart', () => {
    const errors = (weapon: string, mods: Record<string, string>) => warframe.validate(ctx(warframe, { weapon, ...mods })).filter((i) => i.level === 'error').length
    expect(errors('soma-prime', { 'mod-1': 'semi-rifle-cannonade' })).toBeGreaterThan(0)
    expect(errors('latron-prime', { 'mod-1': 'semi-rifle-cannonade' })).toBe(0)
    expect(errors('nikana-prime', { 'mod-1': 'sacrificial-pressure', 'mod-2': 'pressure-point' })).toBeGreaterThan(0)
  })
  it('ignores fire-rate changes when a mod locks fire rate', () => {
    const rate = (mods: Record<string, string>) => warframe.calculate(ctx(warframe, { weapon: 'latron-prime', ...mods })).metrics.fire_rate!
    expect(rate({ 'mod-1': 'semi-rifle-cannonade', 'mod-2': 'speed-trigger' })).toBeCloseTo(rate({}), 9)
  })
  it('computes effective health from armour', () => {
    const r = warframe.calculate(ctx(warframe, { warframe: 'rhino-prime' }))
    expect(r.metrics.ehp).toBeCloseTo(270 * (1 + 290 / 300) + 455, 6)
  })
})

describe('Warframe loadout', () => {
  const calc = (slots: Record<string, string>, inputs = {}) => warframe.calculate(ctx(warframe, slots, inputs)).metrics
  const errors = (slots: Record<string, string>) => warframe.validate(ctx(warframe, slots)).filter((i) => i.level === 'error').map((i) => i.slot)
  it('adds health, armour and shield mods to effective health', () => {
    // Rhino Prime: 270 health, 290 armour, 455 shields. Vitality +100%, Steel Fiber +100%, Physique +20% from the aura.
    expect(calc({ warframe: 'rhino-prime', 'frame-mod-1': 'vitality', 'frame-mod-2': 'steel-fiber', aura: 'physique' }).ehp).toBeCloseTo(270 * 2.2 * (1 + 580 / 300) + 455, 6)
  })
  it('does not give the Warframe what an aura gives to companions', () => {
    expect(calc({ warframe: 'rhino-prime', aura: 'shepherd' }).ehp).toBeCloseTo(calc({ warframe: 'rhino-prime' }).ehp!, 9)
  })
  it('counts arcane armour only while its condition holds', () => {
    const slots = { warframe: 'rhino-prime', 'frame-arcane-1': 'arcane-guardian' }
    expect(calc(slots).ehp).toBeCloseTo(calc({ warframe: 'rhino-prime' }).ehp!, 9)
    expect(calc(slots, { conditional: true }).ehp).toBeCloseTo(270 * (1 + (290 + 900) / 300) + 455, 6)
  })
  it('adds the permanent part of a weapon arcane always, and the stacks only when asked', () => {
    const slots = { weapon: 'soma-prime', 'weapon-arcane': 'primary-merciless' }
    expect(calc(slots).reload).toBeCloseTo(3 / 1.3, 6)
    expect(calc(slots).hit_damage).toBeCloseTo(12, 4)
    expect(calc(slots, { conditional: true }).hit_damage).toBeCloseTo(12 * (1 + 0.3 * 12), 3)
    expect(calc(slots, { conditional: true }).reload).toBeCloseTo(3 / 1.3, 6)
  })
  it('gives a damage aura only to the weapons it names', () => {
    expect(calc({ weapon: 'nikana-prime', aura: 'steel-charge' }).hit_damage! / calc({ weapon: 'nikana-prime' }).hit_damage!).toBeCloseTo(1.6, 6)
    expect(calc({ weapon: 'soma-prime', aura: 'steel-charge' }).hit_damage).toBeCloseTo(12, 4)
  })
  it('keeps each piece in the place the game allows', () => {
    expect(errors({ weapon: 'nikana-prime', stance: 'blind-justice', 'weapon-arcane': 'melee-crescendo' })).toEqual([])
    expect(errors({ weapon: 'orthos', stance: 'blind-justice' })).toEqual(['stance'])
    expect(errors({ weapon: 'soma-prime', 'weapon-arcane': 'melee-crescendo' })).toEqual(['weapon-arcane'])
    expect(errors({ weapon: 'soma-prime', exilus: 'serration' })).toEqual(['exilus'])
    expect(errors({ weapon: 'soma-prime', 'mod-1': 'stabilizer', exilus: 'stabilizer' })).toEqual(['exilus'])
    expect(errors({ warframe: 'rhino-prime', 'frame-mod-1': 'vitality', 'frame-mod-2': 'umbral-vitality' })).toEqual(['frame-mod-2'])
    expect(errors({ warframe: 'rhino-prime', 'frame-arcane-1': 'arcane-grace', 'frame-arcane-2': 'arcane-grace' })).toEqual(['frame-arcane-2'])
  })
  it('reports recoil, sprint speed and the capacity of a matching stance', () => {
    expect(calc({ weapon: 'soma-prime', exilus: 'stabilizer' }).recoil).toBeCloseTo(0.1, 6)
    expect(calc({ warframe: 'rhino-prime', 'frame-mod-1': 'armored-agility' }).sprint).toBeCloseTo(1.15, 6)
    expect(calc({ weapon: 'nikana-prime', stance: 'blind-justice' }).stance_capacity).toBe(10)
  })
})

describe('Genshin Impact', () => {
  it('follows the published damage formula step by step', () => {
    const r = genshinImpact.calculate(ctx(genshinImpact, { character: 'hu-tao', weapon: 'staff-of-homa' }, {
      talent: 'normal-1-hit-dmg', damage_type: 'element', talent_level: 10, atk_pct: 0, flat_atk: 311, crit_rate: 0, crit_dmg: 0, em: 100, dmg_bonus: 46.6, reaction: 'amp15',
      character_level: 90, enemy_level: 90, enemy_res: 10, res_shred: 0, def_reduction: 0,
    }))
    const atk = 106.43 + 608.07 + 311
    const amp = 1.5 * (1 + (2.78 * 100) / 1500)
    const nonCrit = atk * 0.8365 * 1.466 * 0.5 * 0.9 * amp
    expect(r.metrics.non_crit).toBeCloseTo(nonCrit, 2)
    // 5% base CRIT Rate; 50% base + 38.4% ascension + 66.15% weapon CRIT DMG.
    expect(r.metrics.average).toBeCloseTo(nonCrit * (1 + 0.05 * 1.5455), 2)
  })
  it('handles negative and high resistance', () => {
    const at = (enemy_res: number) => genshinImpact.calculate(ctx(genshinImpact, { character: 'hu-tao', weapon: 'staff-of-homa' }, { talent: 'normal-1-hit-dmg', enemy_res })).metrics.non_crit!
    expect(at(-20) / at(0)).toBeCloseTo(1.1, 6)
    expect(at(80) / at(0)).toBeCloseTo(1 / 4.2, 6)
  })
  it('treats normal attacks as physical unless they are infused', () => {
    const of = (character: string, weapon: string, inputs: object, sets = {}) => genshinImpact.calculate(ctx(genshinImpact, { character, weapon, ...sets }, { talent: 'normal-1-hit-dmg', dmg_bonus: 0, ...inputs })).metrics.non_crit!
    const plain = of('hu-tao', 'staff-of-homa', {})
    // Physical hits do not react, and take the physical bonus instead of the element's.
    expect(of('hu-tao', 'staff-of-homa', { reaction: 'amp20' })).toBeCloseTo(plain, 6)
    expect(of('hu-tao', 'staff-of-homa', { reaction: 'amp20', damage_type: 'element' })).toBeGreaterThan(plain * 1.9)
    expect(of('hu-tao', 'staff-of-homa', {}, { 'set-1': 'bloodstained-chivalry' }) / plain).toBeCloseTo(1.25, 6)
    expect(of('hu-tao', 'staff-of-homa', { damage_type: 'element' }, { 'set-1': 'bloodstained-chivalry' })).toBeCloseTo(plain, 6)
  })
  const calc = (slots: Record<string, string>, inputs = {}) => genshinImpact.calculate(ctx(genshinImpact, slots, { flat_atk: 0, flat_hp: 0, ...inputs })).metrics
  const TAO = { character: 'hu-tao', weapon: 'staff-of-homa' }, burst = { talent: 'burst-skill-dmg' }
  it('reads every plain two-piece bonus, however the text words it', () => {
    const skill = { talent: 'normal-1-hit-dmg', damage_type: 'physical' }, ratio = (set: string, inputs: object) => calc({ ...TAO, 'set-1': set }, inputs).non_crit! / calc(TAO, inputs).non_crit!
    expect(ratio('pale-flame', skill)).toBeCloseTo(1.25, 6)
    expect(ratio('martial-artist', skill)).toBeCloseTo(1.15, 6)
    expect(ratio('martial-artist', burst)).toBeCloseTo(1, 6)
    expect(ratio('noblesse-oblige', burst)).toBeCloseTo(1.2, 6)
    expect(calc({ ...TAO, 'set-1': 'emblem-of-severed-fate' }).er).toBeCloseTo(1.2, 6)
    expect(calc({ ...TAO, 'set-1': 'adventurer' }).hp! - calc(TAO).hp!).toBeCloseTo(1000, 6)
  })
  it('adds a four-piece effect only with four pieces, and only while its condition is assumed', () => {
    const four = { ...TAO, 'set-1': 'noblesse-oblige', 'set-2': 'noblesse-oblige' }, base = 106.43 + 608.07
    expect(calc(four).atk).toBeCloseTo(base, 1)
    expect(calc(four, { set_conditions: 'self' }).atk).toBeCloseTo(base * 1.2, 1)
    expect(calc({ ...TAO, 'set-1': 'noblesse-oblige' }, { set_conditions: 'self' }).atk).toBeCloseTo(base, 1)
    // The four-piece keeps the two-piece bonus once, not twice.
    expect(calc(four, burst).non_crit! / calc(TAO, burst).non_crit!).toBeCloseTo(1.2, 6)
  })
  it('needs "all" for conditions the character cannot meet alone', () => {
    const four = { ...TAO, 'set-1': 'marechaussee-hunter', 'set-2': 'marechaussee-hunter' }, rate = (set_conditions: string) => calc(four, { set_conditions }).crit_rate!
    expect([rate('none'), rate('self')]).toEqual([rate('none'), rate('none')])
    expect(rate('all') - rate('none')).toBeCloseTo(0.36, 6)
  })
  it('turns Energy Recharge into burst damage with four Emblem pieces, up to 75%', () => {
    const four = { ...TAO, 'set-1': 'emblem-of-severed-fate', 'set-2': 'emblem-of-severed-fate' }
    expect(calc(four, burst).non_crit! / calc(TAO, burst).non_crit!).toBeCloseTo(1 + 0.25 * 1.2, 6)
    expect(calc(four, { ...burst, rolls_er: 60 }).non_crit! / calc(TAO, burst).non_crit!).toBeCloseTo(1.75, 6)
  })
  it('takes main stats from the pieces and substats from average rolls', () => {
    const bare = calc(TAO), full = calc({ ...TAO, sands: 'sands-hp-pct', goblet: 'goblet-pyro-dmg', circlet: 'circlet-crit-rate' }, { rolls_crit_dmg: 10, rolls_fixed: 2 })
    expect(full.crit_rate! - bare.crit_rate!).toBeCloseTo(0.311 + 2 * 0.03305, 6)
    expect(full.crit_dmg! - bare.crit_dmg!).toBeCloseTo(12 * 0.06605, 3)
    const base = dataset('genshin-impact').items.find((i) => i.id === 'hu-tao')!.stats.hp!
    expect(full.hp! - bare.hp!).toBeCloseTo(base * (0.466 + 2 * 0.04955) + 2 * 253.94, 0)
  })
  it('allows fewer rolls in a substat that is also a main stat', () => {
    const plan = genshinImpact.allocation!(ctx(genshinImpact, { ...TAO, circlet: 'circlet-crit-rate' }, { rolls_crit_rate: 8, rolls_crit_dmg: 10, rolls_hp_pct: 2 }))!
    expect(plan.total).toBe(20)
    expect(Object.fromEntries(plan.inputs.map((i) => [i.id, i.max]))).toMatchObject({ rolls_crit_rate: 8, rolls_crit_dmg: 10 })
  })
  it('quotes every four-piece number from the text in the dataset', () => {
    const sets = new Map(dataset('genshin-impact').items.filter((i) => i.kind === 'artifact-set').map((i) => [i.id, i.effects.join(' ')]))
    for (const [id, effects] of Object.entries(FOUR_PIECE)) for (const e of effects) expect(sets.get(id), id).toContain(e.quote)
  })
  it('lists charged and aimed shots that the source names without the word DMG', () => {
    const ids = (id: string) => (dataset('genshin-impact').items.find((i) => i.id === id)!.data!.hits as { id: string }[]).map((h) => h.id)
    expect(ids('hu-tao')).toContain('normal-charged-attack')
    expect(ids('ganyu')).toContain('normal-aimed-shot')
    expect(ids('hu-tao').join()).not.toContain('stamina')
  })
  it('rejects a weapon the character cannot hold', () => {
    const bow = dataset('genshin-impact').items.find((i) => i.kind === 'weapon' && i.type === 'Bow')!
    expect(genshinImpact.validate(ctx(genshinImpact, { character: 'hu-tao', weapon: bow.id })).some((i) => i.level === 'error')).toBe(true)
  })
})

describe('Helldivers 2', () => {
  it('computes fire-rate DPS and magazine damage', () => {
    const r = helldivers2.calculate(ctx(helldivers2, { primary: 'ar-23c-liberator-concussive' }))
    expect(r.metrics.primary_dps).toBeCloseTo((65 * 320) / 60, 6)
    expect(r.metrics.primary_magazine).toBe(65 * 30)
  })
})

describe('Destiny 2', () => {
  const items = dataset('destiny-2').items
  it('allows one exotic weapon and one exotic armour piece', () => {
    const k = items.find((i) => i.kind === 'kinetic')!, e = items.find((i) => i.kind === 'energy')!
    expect(destiny2.validate(ctx(destiny2, { kinetic: k.id })).filter((i) => i.level === 'error')).toEqual([])
    expect(destiny2.validate(ctx(destiny2, { kinetic: k.id, energy: e.id })).some((i) => i.level === 'error')).toBe(true)
  })
  it('counts fragment stats and enforces fragment capacity', () => {
    const f = items.find((i) => i.id === 'facet-of-defiance')!
    const c = ctx(destiny2, { 'fragment-1': f.id }, { class: 'Warlock', subclass: 'Prismatic', stat_class: 100 })
    expect(destiny2.calculate(c).metrics.stat_class).toBe(110)
    expect(destiny2.validate(c).some((i) => /fragment/i.test(i.message))).toBe(true)
  })
  it('offers every class and subclass a choice for each ability', () => {
    for (const cls of ['Titan', 'Hunter', 'Warlock']) for (const subclass of ['Prismatic', 'Solar', 'Arc', 'Void', 'Stasis', 'Strand']) {
      const c = ctx(destiny2, {}, { class: cls, subclass })
      for (const id of ['super', 'class-ability', 'movement', 'melee', 'grenade']) {
        const slot = destiny2.slots.find((s) => s.id === id)!
        expect(items.filter((i) => slot.kinds.includes(i.kind) && destiny2.accepts!(c, slot, i)).length, `${cls} ${subclass} ${id}`).toBeGreaterThan(0)
      }
    }
  })
  it('keeps abilities to the classes and subclasses that have them', () => {
    const errors = (slots: Record<string, string>, inputs: Record<string, string>) => destiny2.validate(ctx(destiny2, slots, inputs)).filter((i) => i.level === 'error').map((i) => i.slot)
    expect(errors({ grenade: 'storm-grenade' }, { class: 'Titan', subclass: 'Arc' })).toEqual([])
    expect(errors({ grenade: 'storm-grenade' }, { class: 'Warlock', subclass: 'Prismatic' })).toEqual([])
    expect(errors({ grenade: 'storm-grenade' }, { class: 'Titan', subclass: 'Prismatic' })).toEqual(['grenade'])
    expect(errors({ melee: 'thunderclap' }, { class: 'Hunter', subclass: 'Arc' })).toEqual(['melee'])
  })
  it('adds stat mods, and allows the same one on several pieces', () => {
    const c = ctx(destiny2, { 'stat-mod-1': 'grenade-mod', 'stat-mod-2': 'grenade-mod', 'stat-mod-3': 'minor-super-mod' }, { stat_grenade: 70, stat_super: 70 })
    expect(destiny2.validate(c)).toEqual([])
    expect(destiny2.calculate(c).metrics).toMatchObject({ stat_grenade: 90, stat_super: 75 })
  })
  it('counts equipped pieces whose text names the focus', () => {
    const count = (focus: string) => destiny2.calculate(ctx(destiny2, { grenade: 'storm-grenade', 'stat-mod-1': 'grenade-mod' }, { class: 'Warlock', subclass: 'Arc', focus })).metrics.focus_matches
    expect([count('none'), count('grenade'), count('melee')]).toEqual([0, 1, 0])
  })
  it('offers Prismatic aspects to every class', () => {
    for (const c of ['Titan', 'Hunter', 'Warlock']) expect(items.filter((i) => i.kind === 'aspect' && i.data?.element === 'Prismatic' && i.data.cls === c).length, c).toBeGreaterThanOrEqual(2)
  })
  it('states that damage is unavailable instead of inventing it', () => {
    expect(destiny2.metrics.some((m) => /dps|damage/i.test(m.id))).toBe(false)
    expect(destiny2.limitations.join(' ')).toMatch(/damage/i)
  })
})

describe('every adapter', () => {
  it('never presents a number as more certain than its formula', () => {
    const doubt = { official: 0, tested: 1, calculated: 1, community: 2, estimated: 3, unverified: 4 }
    for (const a of Object.values(adapters)) for (const m of a.metrics) {
      const f = a.formulas.find((x) => x.id === m.formula)
      if (f) expect(doubt[m.provenance], `${a.slug} ${m.id}`).toBeGreaterThanOrEqual(doubt[f.provenance])
    }
  })
  it('does not count hidden element, as the limitation says', () => {
    const d = dataset('monster-hunter-world'), a = adapters['monster-hunter-world']!
    const hidden = d.items.filter((i) => (i.data?.element as { hidden?: boolean } | null)?.hidden)
    expect(hidden.length).toBeGreaterThan(50)
    for (const w of hidden) expect(evaluate(a, ctx(a, { weapon: w.id }).config, d.items, d.aux).result.metrics.element, w.id).toBe(0)
  })
})
