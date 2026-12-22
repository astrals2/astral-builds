import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { evaluateContext } from '@/core/engine'
import type { InputValue } from '@/core/types'
import { getAdapter } from '@/games/registry'
import { siegeItems } from '../../scripts/ingest/sources/rainbow-six-siege'
import { ctx, dataset } from '../helpers'

const run = (slug: string, slots: Record<string, string>, inputs: Record<string, InputValue> = {}) => evaluateContext(getAdapter(slug)!, ctx(getAdapter(slug)!, slots, inputs))
const errors = (r: ReturnType<typeof run>) => r.issues.filter((i) => i.level === 'error').map((i) => i.slot)

describe('Rainbow Six Siege', () => {
  const operators = { Ann: { weapons: ['L85A2', 'M590A1'] }, Bo: { weapons: ['L85A2', 'P9'] }, Cy: { weapons: ['P9', 'SIX12'] } }
  const gun = (name: string, at5: number, pellets: number) => ({ name, class: 'AR', damages: { '5': at5 }, pellets, rpm: 600, capacity: [30, 1] })
  const items = siegeItems(operators, [gun('L85A2', 47, 1), gun('M590A1', 46, 8), gun('P9', 0, 1), gun('SIX12', 35, 8)])
  const item = (id: string) => items.find((i) => i.id === id)!
  it('counts every pellet of a shot and leaves an unmeasured damage out', () => {
    expect(item('weapon-m590a1').stats).toEqual({ damage: 368, rpm: 600, capacity: 30 })
    expect(item('weapon-p9').stats).toEqual({ rpm: 600, capacity: 30 })
  })
  it('opens a weapon to the operators that carry it', () => {
    expect(item('weapon-l85a2').data).toMatchObject({ classes: ['operator-ann', 'operator-bo'] })
  })
})

describe('League of Legends', () => {
  const lol = (slots: Record<string, string>, inputs = {}) => run('league-of-legends', slots, inputs)
  it('adds an item to the champion at level 1', () => {
    const jinx = dataset('league-of-legends').items.find((i) => i.id === 'jinx')!.stats, tri = dataset('league-of-legends').items.find((i) => i.id === 'trinity-force')!.stats
    const m = lol({ champion: 'jinx', 'item-1': 'trinity-force' }, { level: 1, target_armor: 100 }).result.metrics
    expect(m.ad).toBe(jinx.attackdamage! + tri.ad!); expect(m.health).toBe(jinx.hp! + tri.health!)
    // No critical chance: AD x base speed x (1 + 30%) x 100 / 200.
    expect(m.attack_dps).toBeCloseTo(m.ad! * jinx.attackspeed! * (1 + tri.attack_speed! / 100) * 0.5, 6)
  })
  it('allows one item for each shared passive and each kind of penetration', () => {
    expect(errors(lol({ 'item-1': 'trinity-force', 'item-2': 'lich-bane' }))).toEqual(['item-2'])
    expect(errors(lol({ 'item-1': 'mortal-reminder', 'item-2': 'lord-dominiks-regards' }))).toEqual(['item-2'])
    expect(errors(lol({ 'item-1': 'void-staff', 'item-2': 'cryptbloom' }))).toEqual(['item-2'])
    expect(errors(lol({ 'item-1': 'mortal-reminder', 'item-2': 'morellonomicon' }))).toEqual([])
  })
  it('only has items sold on the main map', () => expect(dataset('league-of-legends').items.filter((i) => ['Gambler’s Blade', "Gambler's Blade", 'Demon King\'s Crown'].includes(i.name))).toEqual([]))
  it('keeps secondary runes on another path and another row', () => {
    const r = { keystone: 'electrocute', 'rune-1': 'cheap-shot' }
    expect(errors(lol({ ...r, 'second-rune-1': 'sudden-impact' }))).not.toEqual([])
    expect(errors(lol({ ...r, 'second-rune-1': 'manaflow-band', 'second-rune-2': 'scorch' }))).toEqual([])
  })
})

describe('Dota 2', () => {
  it('turns attributes into health, armour and damage', () => {
    const h = dataset('dota-2').items.find((i) => i.id === 'anti-mage')!.stats, m = run('dota-2', { hero: 'anti-mage' }, { level: 1, target_armor: 0 }).result.metrics
    expect(m.health).toBe(h.base_health! + 22 * h.base_str!); expect(m.armor).toBeCloseTo(h.base_armor! + h.base_agi! / 6, 9)
    expect(m.attack_dps).toBeCloseTo((((h.base_attack_min! + h.base_attack_max!) / 2 + h.base_agi!) * (h.attack_speed! + h.base_agi!)) / 100 / h.attack_time!, 6)
  })
  it('allows one pair of boots and leaves out removed items', () => {
    expect(errors(run('dota-2', { hero: 'axe', 'item-1': 'phase-boots', 'item-2': 'power-treads' }))).toEqual(['item-2'])
    expect(dataset('dota-2').items.filter((i) => ['Wraith Pact', 'Necronomicon', 'Helm of the Overlord', 'Trident'].includes(i.name))).toEqual([])
  })
})

describe('Mobile Legends', () => {
  it('counts penetration that is written in a unique passive', () => {
    const roar = dataset('mobile-legends-bang-bang').items.find((i) => i.id === 'malefic-roar')!
    expect(roar.stats.physical_pen_pct).toBe(30)
    const m = run('mobile-legends-bang-bang', { hero: 'saber', 'item-1': 'malefic-roar' }, { target_defence: 100 }).result.metrics
    expect(m.physical_power).toBeCloseTo((roar.stats.physical_attack! * 120) / (120 + 70), 6)
  })
  it('refuses the same piece twice', () => expect(errors(run('mobile-legends-bang-bang', { 'item-1': 'malefic-roar', 'item-2': 'malefic-roar' }))).toEqual(['item-2']))
  it('has no placeholder heroes', () => expect(dataset('mobile-legends-bang-bang').items.filter((i) => /^(none|null)$/i.test(i.name))).toEqual([]))
})

describe('Honkai: Star Rail', () => {
  const hsr = (slots: Record<string, string>, inputs = {}) => run('honkai-star-rail', slots, inputs)
  const stat = (id: string) => dataset('honkai-star-rail').items.find((i) => i.id === id)!.stats
  it('applies percentages to character and light cone together', () => {
    const c = stat('seele'), l = stat('in-the-night'), m = hsr({ character: 'seele', 'light-cone': 'in-the-night', body: 'body-crit-dmg' }).result.metrics
    expect(m.atk).toBeCloseTo((c.base_atk! + l.base_atk!) * (1 + (c.atk_pct ?? 0) / 100) + 352.8, 1)
    expect(m.crit_dmg).toBeCloseTo(50 + (c.crit_dmg! - 50) + (l.crit_dmg ?? 0) + 64.8, 1)
  })
  it('refuses a light cone of another path', () => expect(errors(hsr({ character: 'seele', 'light-cone': 'amber' }))).toEqual(['light-cone']))
  it('counts four pieces only when both set slots match, and leaves out conditions', () => {
    const one = hsr({ character: 'seele', 'set-1': 'musketeer-of-wild-wheat' }).result.metrics, both = hsr({ character: 'seele', 'set-1': 'musketeer-of-wild-wheat', 'set-2': 'musketeer-of-wild-wheat' }).result.metrics
    expect(both.atk).toBeCloseTo(one.atk!, 6); expect(both.spd! / one.spd!).toBeCloseTo(1.06, 6)
    expect(dataset('honkai-star-rail').items.find((i) => i.id === 'hunter-of-glacial-forest')!.data!.four).toEqual({})
  })
  it('keeps a substat off the piece that has it as main stat', () => {
    const a = getAdapter('honkai-star-rail')!, cap = (slots: Record<string, string>) => a.allocation!(ctx(a, slots))!.inputs.find((i) => i.id === 'rolls_crit_dmg')!.max
    expect(cap({}) - cap({ body: 'body-crit-dmg' })).toBe(2)
  })
})

describe('Zenless Zone Zero', () => {
  const zzz = (slots: Record<string, string>, inputs = {}) => run('zenless-zone-zero', slots, inputs)
  it('matches the in-game level 60 values', () => {
    // Soldier 11 at level 60 with every core skill: 7,673 HP and 888 ATK. The Brimstone at level 60: 684 ATK.
    const m = zzz({ agent: 'soldier-11' }).result.metrics
    expect(Math.floor(m.hp! - 2200)).toBe(7673); expect(Math.floor(m.atk! - 316)).toBe(888)
    expect(Math.floor(dataset('zenless-zone-zero').items.find((i) => i.id === 'the-brimstone')!.stats.base_atk!)).toBe(684)
  })
  it('gives the two-piece stat for each set, and needs two different sets', () => {
    const none = zzz({ agent: 'soldier-11' }).result.metrics, two = zzz({ agent: 'soldier-11', 'set-4': 'woodpecker-electro' }).result.metrics
    expect(two.crit_rate! - none.crit_rate!).toBeCloseTo(8, 6)
    expect(errors(zzz({ 'set-4': 'woodpecker-electro', 'set-2': 'woodpecker-electro' }))).toHaveLength(1)
  })
})

describe('Summoners War', () => {
  it('adds rune percentages to base stats', () => {
    const z = dataset('summoners-war-sky-arena').items.find((i) => i.id === 'zaiross')!.stats, m = run('summoners-war-sky-arena', { monster: 'zaiross', 'set-4': 'fatal', 'rune-2': 'rune-2-atk-pct' }).result.metrics
    expect(z.base_atk).toBe(911); expect(m.atk).toBeCloseTo(911 * (1 + 0.35 + 0.63) + 160, 6)
  })
  it('only has monsters a player can own', () => expect(dataset('summoners-war-sky-arena').items.filter((i) => i.kind === 'monster').length).toBeGreaterThan(700))
})
describe('Epic Seven', () => {
  it('adds gear, set and artifact to base stats', () => {
    const items = dataset('epic-seven').items, h = items.find((i) => i.id === 'renoa')!, art = items.find((i) => i.kind === 'artifact' && i.data!.role === 'ranger')!
    const m = run('epic-seven', { hero: 'renoa', artifact: art.id, 'set-4': 'attack-set', ring: 'ring-atk-pct' }).result.metrics
    expect(m.atk).toBeCloseTo(h.stats.base_atk! * (1 + 0.45 + 0.65) + 525 + art.stats.atk!, 6)
  })
  it('refuses an artifact of another role', () => {
    const wrong = dataset('epic-seven').items.find((i) => i.kind === 'artifact' && i.data!.role === 'mage')!
    expect(errors(run('epic-seven', { hero: 'renoa', artifact: wrong.id }))).toEqual(['artifact'])
  })
})

describe('Dark Souls III', () => {
  const ds3 = (slots: Record<string, string>, inputs = {}) => run('dark-souls-iii', { weapon: 'longsword', ...slots }, { str: 40, dex: 40, ...inputs })
  it('matches the attack rating shown in the game', () => {
    // +10 Longsword: 416 at 40 Strength and 40 Dexterity; Sharp gives 406 at 18 and 40.
    expect(Math.floor(ds3({}).result.metrics.ar_total!)).toBe(416)
    expect(Math.floor(ds3({}, { str: 18, luck: 7, infusion: 'Sharp' }).result.metrics.ar_total!)).toBe(406)
  })
  it('combines absorption by multiplying, not by adding', () => {
    const items = dataset('dark-souls-iii').items, h = items.find((i) => i.kind === 'head')!, c = items.find((i) => i.kind === 'chest')!
    expect(ds3({ head: h.id, chest: c.id }).result.metrics.standard).toBeCloseTo((1 - (1 - h.stats.standard! / 100) * (1 - c.stats.standard! / 100)) * 100, 6)
  })
  it('refuses two versions of one ring and a weapon you cannot wield', () => {
    expect(errors(ds3({ 'ring-1': 'life-ring', 'ring-2': 'life-ring-3' }))).toEqual(['ring-2'])
    expect(errors(ds3({}, { str: 1 }))).toEqual(['weapon'])
  })
})
describe('Lords of the Fallen (2023)', () => {
  const lotf = (slots: Record<string, string>, inputs = {}) => run('lords-of-the-fallen-2023', slots, { strength: 25, agility: 8, endurance: 8, vitality: 8, radiance: 8, inferno: 8, ...inputs })
  it('gives the base character the values of the game curves', () => {
    const m = lotf({}).result.metrics
    expect(m.hp).toBe(350); expect(m.level).toBe(12)
  })
  it('only takes a rune that fits the socket', () => {
    // Ancestor's Sword has three Strength sockets.
    const w = { weapon: 'ancestors-sword' }, plain = lotf(w).result.metrics, ativ = lotf({ ...w, 'weapon-rune-1': 'weapon-ativ' })
    expect(errors(ativ)).toEqual([]); expect(ativ.result.metrics.ar_total).toBeGreaterThan(plain.ar_total!)
    expect(errors(lotf({ ...w, 'weapon-rune-1': 'weapon-velox' }))).toEqual(['weapon-rune-1'])
  })
  it('refuses a shield while two-handing', () => expect(errors(lotf({ weapon: 'ancestors-sword', shield: dataset('lords-of-the-fallen-2023').items.find((i) => i.kind === 'shield')!.id }, { two_handed: true }))).toEqual(['shield']))
})

describe('Dofus', () => {
  const dofus = (slots: Record<string, string>, inputs = {}) => run('dofus', { class: 'class-iop', ...slots }, inputs)
  const item = (id: string) => dataset('dofus').items.find((i) => i.id === id)!
  it('starts from the base values of a level 200 character', () => {
    const m = dofus({}).result.metrics
    expect(m.ap).toBe(7); expect(m.mp).toBe(3); expect(m.hp).toBe(1050)
  })
  it('gives the bonus of the highest set step only', () => {
    const m = dofus({ hat: 'gobball-headgear', cape: 'gobball-cape' }, { level: 200 }).result.metrics, set = dataset('dofus').aux.sets as Record<string, { bonuses: Record<string, Record<string, number>> }>
    const two = set[String(item('gobball-cape').data!.set)]!.bonuses['2']!
    expect(m.strength).toBe((item('gobball-headgear').stats.strength ?? 0) + (item('gobball-cape').stats.strength ?? 0) + (two.strength ?? 0))
  })
  it('limits the points and counts what they cost', () => {
    expect(dofus({}, { points_strength: 398 }).issues.filter((i) => i.level === 'error')).toEqual([])
    expect(dofus({}, { points_strength: 399 }).issues.filter((i) => i.level === 'error')).toHaveLength(1)
  })
  it('refuses an item whose condition is not met', () => {
    const it = dataset('dofus').items.find((i) => i.kind === 'weapon' && (i.data!.conditions as string[][] | undefined)?.some((c) => c[0] === 'strength' && c[1] === '>'))!
    expect(errors(dofus({ weapon: it.id }))[0]).toBe('weapon')
  })
})

describe('Wakfu', () => {
  const items = () => dataset('wakfu').items
  it('counts mastery in N elements only for that many elements', () => {
    const three = items().find((i) => i.name === 'Primitive Headgear' && i.stats.mastery_three === 272)!, slots = { head: three.id }
    expect(run('wakfu', slots, { elements: 3 }).result.metrics.mastery).toBe(272)
    const two = items().find((i) => i.name === 'Wingulet' && i.stats.mastery_two === 244)!
    expect(run('wakfu', { neck: two.id }, { elements: 3 }).result.metrics.mastery).toBe(0); expect(run('wakfu', { neck: two.id }, { elements: 2 }).result.metrics.mastery).toBe(244)
  })
  it('gives base values for the level', () => { const m = run('wakfu', {}, { level: 100 }).result.metrics; expect(m.hp).toBe(1000); expect(m.ap).toBe(6); expect(m.crit).toBe(3) })
  it('allows one relic, one epic and no off-hand beside a two-handed weapon', () => {
    const relics = items().filter((i) => i.type?.startsWith('Relic') && ['head', 'chest'].includes(i.kind)), a = relics.find((i) => i.kind === 'head')!, b = relics.find((i) => i.kind === 'chest')!
    expect(errors(run('wakfu', { head: a.id, chest: b.id }))).toHaveLength(1)
    expect(errors(run('wakfu', { weapon: items().find((i) => i.kind === 'weapon-two-handed')!.id, offhand: items().find((i) => i.kind === 'offhand')!.id }))).toContain('offhand')
  })
})

describe('Monster Hunter Rise', () => {
  it('uses attack and element as the game shows them', () => {
    const w = dataset('monster-hunter-rise').items.find((i) => i.name === "Duke's Claymore")!, m = run('monster-hunter-rise', { weapon: w.id }).result.metrics
    // 320 raw on purple sharpness, no affinity; 39 dragon element.
    expect(m.efr).toBeCloseTo(320 * 1.39, 6); expect(m.element).toBeCloseTo(39 * 1.25, 6)
  })
  it('has no charm slot, because talismans are random', () => expect(getAdapter('monster-hunter-rise')!.slots.some((s) => s.id === 'charm')).toBe(false))
})

describe('Monster Hunter Generations Ultimate', () => {
  const mh = (slots: Record<string, string>, inputs = {}) => run('monster-hunter-generations-ultimate', slots, inputs), items = () => dataset('monster-hunter-generations-ultimate').items
  it('turns a skill on at its number of points', () => {
    const jewel = items().find((i) => i.name === 'Attack Jwl 3')!, three = items().filter((i) => i.data!.slots === 3 && i.kind === 'weapon' && i.type === 'Great Sword')[0]!
    const m = mh({ weapon: three.id, 'weapon-deco-1': jewel.id }, { goal: 'raw' }).result
    expect(m.metrics.goal_points).toBe(5); expect(m.metrics.goal_active).toBe(0)
  })
  it('counts how many slots a decoration takes in its own piece', () => {
    const jewel = items().find((i) => i.name === 'Attack Jwl 3')!, two = items().find((i) => i.kind === 'weapon' && i.data!.slots === 2)!
    expect(errors(mh({ weapon: two.id, 'weapon-deco-1': jewel.id }))).toEqual(['weapon-deco-1'])
  })
  it('keeps gunner armour away from blades', () => {
    const blade = items().find((i) => i.type === 'Great Sword')!, helm = items().find((i) => i.kind === 'head' && i.data!.hunter === 'gunner')!
    expect(errors(mh({ weapon: blade.id, head: helm.id }))).toEqual(['head'])
  })
})

describe('Diablo II: Resurrected', () => {
  const d2 = (slots: Record<string, string>, inputs = {}) => run('diablo-ii-resurrected', { class: 'class-sorceress', ...slots }, inputs), items = () => dataset('diablo-ii-resurrected').items
  it('counts skills to all, to the class and to the tree, but not to another class', () => {
    expect(d2({ helm: 'harlequin-crest' }).result.metrics.tree_skills).toBe(2)
    expect(d2({ class: 'class-druid', helm: 'jalals-mane' }, { tree: '16' }).result.metrics.tree_skills).toBe(4)
    expect(d2({ class: 'class-druid', helm: 'jalals-mane' }, { tree: '17' }).result.metrics.tree_skills).toBe(2)
    expect(errors(d2({ helm: 'jalals-mane' }))).toEqual(['helm'])
  })
  it('adds the runes of a runeword to it', () => {
    // Enigma: +2 skills, 45% faster run; Jah in armour gives 5% life, Ber 8% damage reduction.
    const e = items().find((i) => i.name === 'Enigma')!.stats
    expect(e.all_skills).toBe(2); expect(e.frw).toBe(45); expect(e.life_pct).toBe(5); expect(e.dr_pct).toBe(8)
  })
  it('gives set bonuses only with enough pieces', () => {
    const t = items().filter((i) => i.name.startsWith("Tal Rasha's")), bySlot = Object.fromEntries(t.map((i) => [{ body: 'armor' }[i.kind] ?? i.kind, i.id]))
    expect(t).toHaveLength(5)
    expect(d2({ helm: bySlot.helm!, belt: bySlot.belt!, armor: bySlot.armor! }).result.metrics.mf! - d2({ helm: bySlot.helm!, belt: bySlot.belt! }).result.metrics.mf!).toBeGreaterThanOrEqual(65)
  })
  it('allows no shield beside a two-handed weapon', () => {
    const two = items().find((i) => i.kind === 'weapon' && i.data!.two && !i.data!.classes)!, shield = items().find((i) => i.kind === 'shield' && !i.data!.classes)!
    expect(errors(d2({ weapon: two.id, shield: shield.id }))).toContain('shield')
  })
})

describe('World of Warcraft Classic', () => {
  const wow = (slots: Record<string, string>, inputs = {}) => run('world-of-warcraft-classic', slots, inputs), id = (n: string) => dataset('world-of-warcraft-classic').items.find((i) => i.name === n)!.id
  it('scores an item with the weights of the specialization', () => {
    // Fury and arms: 229-344 at 3.5 speed, 86 attack power and 33 stamina, which has no weight.
    const m = wow({ spec: 'spec-warrior', 'main-hand': id('Ashkandi, Greatsword of the Brotherhood') }, { phase: 3 }).result.metrics
    expect(m.score).toBeCloseTo(86 + 11.92 * (229 + 344) / 2 / 3.5, 2)
  })
  it('stops counting hit at the cap', () => {
    const w = (dataset('world-of-warcraft-classic').items.find((i) => i.id === 'spec-mage')!.data!.weights as Record<string, number>)
    expect(w.spell_hit).toBe(18.59); expect(w.res_fire).toBeUndefined()
  })
  it('keeps armour, weapons and phases to the rules', () => {
    expect(errors(wow({ spec: 'spec-mage', head: id('Judgement Crown') }))).toEqual(['head'])
    expect(errors(wow({ spec: 'spec-warrior', 'main-hand': id('Ashkandi, Greatsword of the Brotherhood') }, { phase: 1 }))).toEqual(['main-hand'])
    expect(errors(wow({ spec: 'spec-retribution-paladin', head: id('Judgement Crown') }))).toEqual([])
    expect(errors(wow({ spec: 'spec-feral-druid', head: id("Field Marshal's Dragonhide Helmet") }, { faction: 'horde' }))).toEqual(['head'])
  })
})

describe('Path of Exile', () => {
  const poe = (slots: Record<string, string>, inputs = {}, slug = 'path-of-exile') => run(slug, slots, inputs), d = (slug = 'path-of-exile') => dataset(slug).items
  it('gives the damage of a spell at level 20 from its effectiveness', () => {
    const s = d().find((i) => i.id === 'fireball')!, m = poe({ skill: s.id }).result.metrics, [a, b] = (s.data!.base as Record<string, number[]>).fire!
    // Level 70: (3.885209 + 0.360246 x 69) x 2.921 x 1.0495^69, times 0.8 and 1.2.
    const e = (3.885209 + 0.360246 * 69) * 2.9210000038147 * (1 + 0.049499999731779) ** 69
    expect(a).toBeCloseTo(Math.round(e * 0.8), 0); expect(b).toBeCloseTo(Math.round(e * 1.2), 0)
    expect(m.hit).toBeCloseTo((a! + b!) / 2, 6); expect(m.rate).toBeCloseTo(1 / 0.75, 6); expect(m.dps).toBeCloseTo(m.hit! * (1 + 0.05 * 0.5) / 0.75, 6)
  })
  it('multiplies supports and refuses those that do not apply', () => {
    const one = poe({ skill: 'fireball' }).result.metrics, two = poe({ skill: 'fireball', 'support-1': 'support-controlled-destruction' }).result.metrics
    expect(two.hit! / one.hit!).toBeGreaterThan(1.3); expect(two.crit_chance).toBeCloseTo(1, 6)
    expect(errors(poe({ skill: 'fireball', 'support-1': 'support-melee-physical-damage' }))).toEqual(['support-1'])
  })
  it('needs a weapon the skill can use', () => {
    const bow = d().find((i) => i.type === 'Bow')!, sword = d().find((i) => i.type === 'Two Handed Sword')!
    expect(errors(poe({ skill: 'cyclone', weapon: bow.id }))).toEqual(['weapon'])
    expect(poe({ skill: 'cyclone', weapon: sword.id }).result.metrics.dps).toBeGreaterThan(0)
  })
  it('works for the second game', () => {
    const m = poe({ skill: 'fireball' }, {}, 'path-of-exile-2').result.metrics
    expect(m.hit).toBeCloseTo((266 + 399) / 2, 6); expect(m.rate).toBeCloseTo(1 / 1.2, 6); expect(m.dps).toBeCloseTo(m.hit! * (1 + 0.07) / 1.2, 6)
  })
})

describe('Diablo III', () => {
  const d3 = (slots: Record<string, string>) => run('diablo-iii', { class: 'class-wizard', skill: 'wizard-hydra', ...slots }), items = () => dataset('diablo-iii').items, id = (n: string) => items().find((i) => i.name === n)!.id
  it('multiplies the bonuses of texts that name the skill', () => {
    const m = d3({ head: id('The Magistrate') }).result.metrics
    expect(items().filter((i) => i.name === "Serpent's Sparker")).toHaveLength(1)
    const s = d3({ 'main-hand': id("Serpent's Sparker") }).result.metrics
    expect(s.matches).toBe(1); expect(s.multiplier).toBeCloseTo(3.75, 6); expect(m.matches).toBe(1)
  })
  it('wakes a set up with one piece less when an item says so', () => {
    const set = items().filter((i) => i.data?.set === 'typhon'), slots = Object.fromEntries(set.slice(0, 5).map((i) => [i.kind, i.id]))
    const five = d3(slots).result.metrics, ring = d3({ ...slots, 'cube-jewelry': id('Ring of Royal Grandeur') }).result.metrics
    expect(five.set_bonuses).toBe(2); expect(ring.set_bonuses).toBe(3); expect(ring.multiplier! / five.multiplier!).toBeCloseTo(14, 6)
  })
  it('knows the class of a set from the skills it names, and gives primary skills their own bonuses', () => {
    expect(errors(d3({ head: id("Trag'Oul's Guise") }))).toEqual(['head'])
    const with_ = (skill: string) => run('diablo-iii', { class: 'class-wizard', skill, 'gem-1': id("Simplicity's Strength") }).result.metrics.multiplier
    expect(with_('wizard-magic-missile')).toBeCloseTo(1.25, 6); expect(with_('wizard-hydra')).toBe(1)
  })
  it('keeps items of other classes out, and one power in one place', () => {
    const bow = items().find((i) => i.type === 'Quiver')!
    expect(errors(d3({ 'off-hand': bow.id }))).toEqual(['off-hand'])
    expect(errors(d3({ 'main-hand': id("Serpent's Sparker"), 'cube-weapon': id("Serpent's Sparker") }))).toEqual(['cube-weapon'])
  })
})

describe('Diablo IV', () => {
  const d4 = (slots: Record<string, string>) => run('diablo-iv', { class: 'class-sorcerer', skill: 'sorcerer-hydra', ...slots }), items = () => dataset('diablo-iv').items, about = (s: string, kind: string, slot?: string) => items().filter((i) => i.kind === kind && (!slot || (i.data!.slots as string[]).includes(slot)) && (i.data!.powers as { s: string[] }[] | undefined)?.some((p) => p.s.includes(s)))
  it('counts powers that name the skill', () => {
    const a = about('sorcerer-pyromancy-skills', 'aspect', 'ring')[0]!
    expect(d4({ amulet: about('sorcerer-hydra', 'amulet')[0]!.id }).result.metrics).toMatchObject({ matches: 1, boosts: 1 })
    expect(d4({ skill: 'sorcerer-pyromancy-skills', 'ring-1': a.id }).result.metrics.matches).toBe(1); expect(d4({ skill: 'sorcerer-meteor', 'ring-1': a.id }).result.metrics.matches).toBe(0)
    expect(errors(d4({ 'ring-1': a.id, 'ring-2': a.id }))).toEqual(['ring-2'])
  })
  it('keeps an aspect to its slots and extra weapons to the classes that carry them', () => {
    const boots = items().find((i) => i.kind === 'aspect' && !i.data!.classes && !(i.data!.slots as string[]).includes('helm'))!, weapon = items().find((i) => i.kind === 'aspect' && !i.data!.classes && (i.data!.slots as string[]).includes('weapon'))!
    expect(errors(d4({ helm: boots.id }))).toEqual(['helm']); expect(errors(d4({ 'weapon-3': weapon.id }))).toEqual(['weapon-3'])
    expect(errors(run('diablo-iv', { class: 'class-barbarian', skill: 'barbarian-rend', 'weapon-3': weapon.id }))).toEqual([])
  })
})

describe('The Division 2', () => {
  const d2 = (slots: Record<string, string>, inputs = {}) => run('tom-clancys-the-division-2', slots, inputs)
  it('adds attributes, caps the critical chance and multiplies by talents', () => {
    const m = d2({ 'mask-core': 'core-weapon-damage', 'mask-1': 'attribute-critical-hit-chance', 'mask-2': 'attribute-critical-hit-damage', 'chest-talent': 'chest-talent-perfect-glass-cannon' }, { headshots: 0 }).result.metrics
    expect(m.weapon_damage).toBeCloseTo(15, 6); expect(m.crit_chance).toBeCloseTo(6, 6)
    expect(m.weapon_power).toBeCloseTo(1.15 * 1.3 * (1 + 0.06 * 0.12), 6)
    const six = Object.fromEntries(['mask', 'backpack', 'chest', 'gloves', 'holster', 'kneepads'].flatMap((p) => [[`${p}-1`, 'attribute-critical-hit-chance']]).concat([['mask-mod', 'mod-critical-hit-chance'], ['chest-mod', 'mod-critical-hit-chance'], ['backpack-mod', 'mod-critical-hit-chance'], ['weapon-talent', 'weapon-talent-perfect-finisher']]))
    expect(d2(six).result.metrics.crit_chance).toBe(60)
  })
  it('refuses the same attribute twice on a piece, the same skill twice and the mod of another skill', () => {
    expect(errors(d2({ 'mask-1': 'attribute-health', 'mask-2': 'attribute-health' }))).toEqual(['mask-1', 'mask-2'])
    expect(errors(d2({ 'skill-1': 'turret-assault', 'skill-2': 'turret-sniper' }))).toEqual(['skill-2'])
    const mod = dataset('tom-clancys-the-division-2').items.find((i) => i.kind === 'skill-mod' && i.data!.skill === 'hive')!
    expect(errors(d2({ 'skill-1': 'turret-assault', 'skill-1-mod-1': mod.id }))).toEqual(['skill-1-mod-1'])
  })
  it('keeps talents that only change a gear set out', () => {
    expect(dataset('tom-clancys-the-division-2').items.some((i) => /Best Buds|Blessed/.test(i.name))).toBe(false)
  })
})

describe('Dark Souls and Dark Souls II', () => {
  it('adds the armour pieces at their highest upgrade', () => {
    const d = dataset('dark-souls'), pick = (k: string, n: RegExp) => d.items.find((i) => i.kind === k && n.test(i.name))!, h = pick('head', /^Witch Hat/), c = pick('chest', /^Witch Cloak/)
    const m = run('dark-souls', { head: h.id, chest: c.id }).result.metrics
    expect(m.physical).toBeCloseTo(65.1, 6); expect(m.weight).toBeCloseTo(5.1, 6); expect(m.elemental).toBeCloseTo((18.6 + 66.7 + 9.3 + 31 + 10.8 + 40.3) / 3, 6)
  })
  it('keeps only the highest upgrade of a piece', () => {
    const names = dataset('dark-souls-ii').items.map((i) => i.name)
    expect(names).toContain('Minotaur Helm'); expect(names.some((n) => /\+\d/.test(n))).toBe(false); expect(new Set(names).size).toBe(names.length)
    expect(dataset('dark-souls-ii').items.find((i) => i.name === 'Minotaur Helm')!.stats).toMatchObject({ physical: 122, strike: 128, weight: 9.8, poise: 30 })
  })
})

describe('Arcane Odyssey', () => {
  const ao = (slots: Record<string, string>) => run('arcane-odyssey', { magic: 'magic-fire', ...slots })
  it('gives an Atlantean piece the first bonus it does not have yet', () => {
    const m = ao({ leggings: 'sunken-iron-greaves', 'leggings-modifier': 'modifier-atlantean' }).result.metrics
    expect(m).toMatchObject({ defense: 247, size: 28, power: 13, insanity: 1 })
    expect(ao({ leggings: 'sunken-iron-greaves', 'leggings-modifier': 'modifier-atlantean', 'leggings-enchantment': 'enchantment-powerful' }).result.metrics).toMatchObject({ power: 14, dexterity: 38 })
  })
  it('counts sockets, helmets and pieces that can only be Atlantean', () => {
    expect(errors(ao({ leggings: 'sunken-iron-greaves', 'leggings-gem-1': 'gem-agate', 'leggings-gem-2': 'gem-agate', 'leggings-gem-3': 'gem-agate' }))).toEqual(['leggings-gem-3'])
    expect(errors(ao({ 'accessory-1': 'sunken-iron-helmet', 'accessory-2': 'sunken-warrior-helmet' }))).toEqual(['accessory-2'])
    expect(errors(ao({ leggings: 'sunken-iron-greaves', 'leggings-modifier': 'modifier-frozen' }))).toEqual(['leggings-modifier'])
    expect(errors(ao({ leggings: 'sunken-iron-greaves', 'leggings-modifier': 'modifier-atlantean', 'leggings-enchantment': 'enchantment-virtuous' }))).toEqual(['leggings-modifier'])
  })
  it('refuses the same accessory twice', () => { expect(errors(ao({ 'accessory-1': 'vatrachos-cape', 'accessory-2': 'vatrachos-cape' }))).toEqual(['accessory-2']) })
  it('reads the Arcsphere of the chosen magic', () => { expect(ao({ 'accessory-1': 'arcsphere-fire' }).result.metrics.power).toBe(14); expect(errors(ao({ 'accessory-1': 'arcsphere-glass' }))).toEqual(['accessory-1']) })
})

describe('Helldivers 2', () => {
  const hd = (slots: Record<string, string>, inputs = {}) => run('helldivers-2', slots, inputs)
  it('works out damage per second and per magazine from the sheet', () => {
    const m = hd({ primary: 'ar-23-liberator' }).result.metrics
    expect(m.primary_dps).toBeCloseTo((90 * 640) / 60, 6); expect(m.primary_magazine).toBe(90 * 45)
    expect(hd({ primary: 'arc-12-blitzer' }).result.metrics.primary_magazine).toBeNull(); expect(hd({ primary: 'las-5-scythe' }).result.metrics.primary_dps).toBeNull()
  })
  it('counts items that mention the focus and tools against heavy armour', () => {
    const m = hd({ primary: 'ar-2-coyote', grenade: 'g-10-incendiary', 'stratagem-1': 'eagle-napalm-airstrike', 'stratagem-2': 'spear' }, { focus: 'fire' }).result.metrics
    expect(m.focus_matches).toBe(3); expect(m.anti_tank).toBe(1)
    expect(hd({ 'stratagem-1': 'grenade-launcher' }).result.metrics.anti_tank).toBe(0)
  })
  it('refuses the same stratagem twice and warns about two backpacks', () => {
    expect(errors(hd({ 'stratagem-1': 'spear', 'stratagem-2': 'spear' }))).toEqual(['stratagem-2'])
    expect(hd({ 'stratagem-1': 'jump-pack', 'stratagem-2': 'supply-pack' }).issues.map((i) => i.level)).toEqual(['warning'])
  })
})

describe('Neverwinter', () => {
  const nw = (slots: Record<string, string>, inputs = {}) => run('neverwinter', slots, inputs)
  it('turns ratings into percentages against item level', () => {
    const one = nw({ class: 'arbiter' }).result.metrics
    expect(one.item_level).toBe(5000)
    // With no gear every rating is 5,000 short: Accuracy is 50% - 5%, Power 60% - 15%. Forte (60% - 15%) gives Power half of itself.
    expect(one.accuracy).toBeCloseTo(45, 6); expect(one.power).toBeCloseTo(45 + 45 / 2, 6)
  })
  it('adds combined rating to every rating', () => {
    const a = nw({ class: 'arbiter' }).result.metrics, b = nw({ class: 'arbiter', 'ring-1': 'm24-eilistraee-s-grace' }).result.metrics
    expect(b.accuracy! - a.accuracy!).toBeCloseTo((1480 - 1850) / 1000, 6); expect(b.combat_advantage! - a.combat_advantage!).toBeCloseTo((1480 + 5550 - 1850) / 1000, 6)
  })
  it('counts a set bonus only with enough pieces and an area bonus only against groups', () => {
    const sets = dataset('neverwinter').aux.bonuses as Record<string, { grants: { min?: number; enemies?: [number, number] }[] }>
    expect(Object.values(sets).some((b) => b.grants.some((g) => g.min === 2))).toBe(true); expect(Object.values(sets).some((b) => b.grants.some((g) => g.enemies?.[0] === 2))).toBe(true)
  })
  it('leaves out the stand-ins of the source tool, which are not items', () => {
    expect(dataset('neverwinter').items.filter((i) => /^(Generic|Max) /.test(i.name) || (!['class', 'race'].includes(i.kind) && !i.stats.il && i.kind !== 'bonus-enchantment')).map((i) => i.name)).toEqual([])
  })
  it('refuses the same artifact twice and gear of another class', () => {
    expect(errors(nw({ class: 'arbiter', 'artifact-1': 'demon-skull', 'artifact-2': 'demon-skull' }))).toEqual(['artifact-2'])
    expect(errors(nw({ class: 'arcanist', mainhand: 'm26-duergar-mercenary-s-steel-pactblade' }))).toEqual(['mainhand'])
  })
})

describe('Old School RuneScape', () => {
  const os = (slots: Record<string, string>, inputs = {}) => run('old-school-runescape', slots, inputs), id = (name: string) => dataset('old-school-runescape').items.find((i) => i.name === name)!.id
  it('works out maximum hit and damage per second for a whip', () => {
    const m = os({ weapon: id('Abyssal whip') }, { target_defence: 100, target_bonus: 50 }).result.metrics
    // Effective strength 99 + 3 + 8 = 110, strength bonus 82. 4 ticks of 0.6 s.
    expect(m.max_hit).toBe(Math.floor((110 * (82 + 64) + 320) / 640))
    const attack = 107 * (82 + 64), defence = 109 * (50 + 64), chance = 1 - (defence + 2) / (2 * (attack + 1))
    expect(m.accuracy).toBeCloseTo(chance * 100, 6); expect(m.dps).toBeCloseTo((chance * m.max_hit!) / 2 / 2.4, 6)
  })
  it('counts ammunition only for a weapon that fires it', () => {
    const arrows = id('Dragon arrow'), bow = id('Twisted bow')
    expect(os({ weapon: bow, ammo: arrows }).result.metrics.max_hit!).toBeGreaterThan(os({ weapon: bow }).result.metrics.max_hit!)
    expect(errors(os({ weapon: id('Armadyl crossbow'), ammo: arrows }))).toEqual(['ammo'])
    // Some crossbows fire only bolts of their own.
    expect(errors(os({ weapon: id('Ascension crossbows'), ammo: id('Onyx bolts') }))).toEqual(['ammo']); expect(errors(os({ weapon: id('Ascension crossbows'), ammo: id('Ascension bolts') }))).toEqual([])
    expect(errors(os({ weapon: id('Rune crossbow'), ammo: id('Sunlight antler bolts') }))).toEqual(['ammo'])
  })
  it('leaves out gear that exists only in events, minigames and other game modes', () => {
    const names = new Set(dataset('old-school-runescape').items.map((i) => i.name))
    expect(['Emperor ring', 'Thousand-dragon ward', 'Wilderness champion amulet', 'Blunt arrow', "Vesta's chainbody", 'The dogsword', "V's helm"].filter((n) => names.has(n))).toEqual([])
    expect(['Torva platebody', 'Amulet of torture', 'Avernic defender', 'Ultor ring'].filter((n) => !names.has(n))).toEqual([])
  })
  it('refuses a shield next to a two-handed weapon and gear above your level', () => {
    expect(errors(os({ weapon: id('Twisted bow'), shield: id('Avernic defender') }))).toEqual(['shield'])
    expect(errors(os({ weapon: id('Abyssal whip') }, { attack: 60 }))).toEqual(['weapon'])
  })
})

describe('Last Epoch', () => {
  const le = (slots: Record<string, string>, inputs = {}) => run('last-epoch', slots, inputs), one = (name: string) => dataset('last-epoch').items.find((i) => i.name === name)!
  it('works out a spell from its base damage, critical strikes and cast time', () => {
    const m = le({ skill: one('Fireball').id }).result.metrics
    // 25 fire damage, 5% critical chance at 200%, cast every 0.6818 s. A Mage starts with 3 Intelligence, worth 4% each.
    expect(m.hit).toBeCloseTo(25 * 1.12, 6); expect(m.dps).toBeCloseTo((25 * 1.12 * 1.05) / 0.6818182, 4)
  })
  it('applies a bonus only when every word of it describes the skill', () => {
    const fire = one('Calamity')
    const fireball = le({ skill: one('Fireball').id, head: fire.id }).result.metrics, rive = le({ skill: one('Rive').id, head: fire.id }).result.metrics
    expect(fireball.increased! - le({ skill: one('Fireball').id }).result.metrics.increased!).toBeCloseTo(65, 6) // 50 fire on the item, 15 spell on its base
    expect(rive.increased).toBe(le({ skill: one('Rive').id }).result.metrics.increased)
  })
  it('keeps minion bonuses to minion skills and asks for a bow for bow skills', () => {
    const items = dataset('last-epoch').items, minion = items.find((i) => i.kind === 'relic' && (i.data!.mods as unknown[][]).some((m) => m[0] === 'inc' && (m[1] as string[]).join() === 'minion'))!
    expect(le({ skill: one('Summon Wolf').id, relic: minion.id }).result.metrics.increased!).toBeGreaterThan(le({ skill: one('Summon Wolf').id }).result.metrics.increased!)
    expect(le({ skill: one('Fireball').id, relic: minion.id }).result.metrics.increased! - le({ skill: one('Fireball').id }).result.metrics.increased!).toBeLessThan(200)
    const sword = items.find((i) => i.kind === 'weapon' && i.type === 'One-Handed Sword')!
    expect(errors(le({ skill: one('Detonating Arrow').id, weapon: sword.id }))).toEqual(['weapon'])
  })
})

describe('Tower of Fantasy', () => {
  const tof = (slots: Record<string, string>, inputs = {}) => run('tower-of-fantasy', slots, inputs)
  it('counts resonance, traits and matrices for the element of the main weapon', () => {
    // One Flame weapon: 60% critical rate at 50% critical damage and nothing else.
    expect(tof({ 'weapon-1': 'cobalt-b' }).result.metrics.damage).toBeCloseTo(1.3, 6)
    // Salidy's two pieces add 26% flame attack, four pieces 22% flame damage.
    const two = tof({ 'weapon-1': 'cobalt-b', 'matrix-1-1': 'matrix-salidy' }).result.metrics, four = tof({ 'weapon-1': 'cobalt-b', 'matrix-1-1': 'matrix-salidy', 'matrix-1-2': 'matrix-salidy' }).result.metrics
    expect(two.attack).toBeCloseTo(0.26, 6); expect(two.elemental).toBe(0); expect(four.elemental).toBeCloseTo(0.22, 6); expect(four.damage).toBeCloseTo(1.3 * 1.26 * 1.22, 6)
    expect(tof({ 'weapon-1': 'tsubasa', 'matrix-1-1': 'matrix-salidy' }).result.metrics.attack).toBe(0)
  })
  it('counts the same matrix bonus once and reads stars', () => {
    const slots = { 'weapon-1': 'cobalt-b', 'weapon-2': 'king', 'matrix-1-1': 'matrix-salidy' }
    expect(tof({ ...slots, 'matrix-2-1': 'matrix-salidy' }).result.metrics.attack).toBe(tof(slots).result.metrics.attack)
    expect(tof({ 'weapon-1': 'cobalt-b', 'matrix-1-1': 'matrix-salidy' }, { matrix_stars: 3 }).result.metrics.attack).toBeCloseTo(0.32, 6)
  })
  it('refuses two forms of one weapon', () => expect(errors(tof({ 'weapon-1': 'nola-altered', 'weapon-2': 'nola-flame-physical' }))).toEqual(['weapon-2']))
})

describe('Pokémon UNITE', () => {
  const unite = (slots: Record<string, string>, inputs = {}) => run('pokemon-unite', { pokemon: 'venusaur', ...slots }, inputs)
  it('adds held items to the stats of the level', () => {
    const base = unite({}).result.metrics.sp_atk!
    expect(unite({}, { level: 1 }).result.metrics.sp_atk).toBe(50)
    expect(unite({ 'held-1': 'wise-glasses' }).result.metrics.main_attack).toBeCloseTo((base + 39) * 1.07, 6)
    expect(unite({ 'held-1': 'sp-atk-specs' }, { goals: 6 }).result.metrics.main_attack).toBeCloseTo(base + 24 + 16 * 6, 6)
  })
  it('keeps moves to their Pokémon and one copy of each item', () => {
    expect(unite({ 'move-1': 'venusaur-giga-drain', 'move-2': 'venusaur-solar-beam', 'held-1': 'energy-amplifier' }).result.metrics.moves_per_minute).toBeCloseTo((60 / 7 + 60 / 10) / 0.955, 6)
    expect(errors(run('pokemon-unite', { pokemon: 'charizard', 'move-1': 'venusaur-giga-drain' }))).toEqual(['move-1']); expect(errors(unite({ 'held-1': 'leftovers', 'held-2': 'leftovers' }))).toEqual(['held-2'])
  })
})

describe('Titan Quest', () => {
  const tq = (slots: Record<string, string>, inputs = {}) => run('titan-quest', { 'mastery-1': 'earth', 'mastery-2': 'storm', ...slots }, inputs)
  it('counts a spell with its modifiers and percent bonuses', () => {
    // Volcanic Orb at rank 12: 109.5 fire and 55 physical. Earth Enchantment adds 100% fire damage.
    expect(tq({ main: 'earth-volcanic-orb' }).result.metrics.damage).toBeCloseTo(164.5, 6)
    expect(tq({ main: 'earth-volcanic-orb', 'skill-1': 'earth-earth-enchantment' }).result.metrics.damage).toBeCloseTo(109.5 * 2 + 55, 6)
    expect(tq({ main: 'storm-ice-shard', 'skill-1': 'earth-earth-enchantment' }).result.metrics.damage).toBeCloseTo(71.5, 6)
  })
  it('spends points on skills and on the mastery level they need', () => {
    expect(tq({ main: 'earth-volcanic-orb' }).result.metrics.points).toBe(12 + 4)
    expect(errors(tq({ main: 'earth-volcanic-orb', 'skill-1': 'earth-fragmentation' }, { level: 10 }))).toContain('skill-1')
    expect(errors(tq({ main: 'earth-volcanic-orb', 'skill-1': 'earth-fragmentation' }))).toEqual([])
  })
  it('refuses a modifier without its skill, another mastery and the wrong weapon', () => {
    expect(errors(tq({ 'skill-1': 'earth-fragmentation' }))).toEqual(['skill-1']); expect(errors(tq({ 'skill-1': 'rogue-anatomy' }))).toEqual(['skill-1'])
    expect(errors(tq({ 'mastery-2': 'warfare', main: 'warfare-onslaught', weapon: 'staff' }))).toEqual(['main'])
  })
  it('adds weapon damage only to attacks that use the weapon', () => {
    expect(tq({ 'mastery-2': 'warfare', main: 'warfare-onslaught', weapon: 'bow' }, { weapon_damage: 100 }).result.metrics.damage).toBeCloseTo(152, 6)
  })
})

describe('Borderlands 2', () => {
  const bl2 = (slots: Record<string, string>, inputs = {}) => run('borderlands-2', { character: 'commando', ...slots }, inputs)
  it('adds the full rank of each skill and reads conditions', () => {
    expect(bl2({ 'skill-1': 'commando-impact' }).result.metrics).toMatchObject({ gun_output: 120, melee_output: 115 })
    const all = { 'skill-1': 'commando-impact', 'skill-2': 'commando-metal-storm' }
    expect(bl2(all).result.metrics.gun_output).toBeCloseTo(100 * 1.2 * 1.6, 6); expect(bl2(all, { kill: false }).result.metrics.gun_output).toBeCloseTo(120, 6)
    expect(run('borderlands-2', { character: 'mechromancer', 'skill-1': 'mechromancer-close-enough', 'skill-2': 'mechromancer-smaller-lighter-faster', 'skill-3': 'mechromancer-anarchy' }, { anarchy: 400 }).result.metrics.gun_output).toBeCloseTo(100 + 1.75 * 150, 6)
  })
  it('opens a tier with five points for each tier above and keeps to the points of the level', () => {
    expect(errors(bl2({ 'skill-1': 'commando-metal-storm' }))).toEqual(['skill-1']); expect(errors(bl2({ 'skill-1': 'commando-ready', 'skill-2': 'commando-metal-storm' }))).toEqual(['skill-2'])
    expect(errors(bl2({ 'skill-1': 'commando-impact', 'skill-2': 'commando-ready' }, { level: 9 }))).not.toEqual([]); expect(errors(bl2({ 'skill-1': 'siren-ward' }))).toEqual(['skill-1'])
  })
})

describe('Torchlight II', () => {
  const data = dataset('torchlight-ii'), named = (name: string) => data.items.find((i) => i.name === name)!.id
  const tl = (slots: Record<string, string>, inputs = {}) => run('torchlight-ii', { class: 'berserker', ...slots }, inputs)
  it('reads weapon damage per second from the damage range and the attack time', () => {
    const r = tl({ weapon: named('Peasant Crossbow') })
    expect(errors(r)).toEqual([])
    expect(r.result.metrics.dps).toBeCloseTo((13 + 25) / 2 / 0.56, 1)
  })
  it('keeps a shield out of a two-handed build and follows the level', () => {
    const shield = data.items.find((i) => i.kind === 'shield')!
    expect(errors(tl({ weapon: named('Peasant Crossbow'), shield: shield.id }, { level: 100 }))).toEqual(['shield'])
    expect(errors(tl({ weapon: named('Iron-Prod Crossbow') }, { level: 1 }))).toEqual(['weapon'])
  })
})

describe('Battle for Wesnoth', () => {
  it('reads unit values from the game files', async () => {
    const { unitType } = await import('../../scripts/ingest/sources/battle-for-wesnoth')
    const u = unitType('[unit_type]\n id=Spearman\n name= _ "Spearman"\n hitpoints=36\n movement=5\n cost=14\n [attack]\n  name=spear\n  description=_"spear"\n  type=pierce\n  range=melee\n  damage=7\n  number=3\n [/attack]\n [attack_anim]\n  [filter_attack]\n   name=spear\n  [/filter_attack]\n [/attack_anim]\n[/unit_type]')!
    expect(u).toMatchObject({ id: 'Spearman', stats: { cost: 14, hp: 36, movement: 5, melee: 21 } })
  })
  it('keeps a recruit list to its faction, its gold and two of each unit', () => {
    const w = (slots: Record<string, string>, inputs = {}) => run('battle-for-wesnoth', { class: 'loyalists', ...slots }, inputs)
    expect(w({ 'unit-1': 'spearman', 'unit-2': 'spearman' }).result.metrics).toMatchObject({ cost: 28, hp: 72, melee: 42 })
    expect(errors(w({ 'unit-1': 'spearman', 'unit-2': 'spearman', 'unit-3': 'spearman' }))).toContain('unit-3')
    expect(errors(w({ 'unit-1': 'spearman', 'unit-2': 'spearman' }, { gold: 20 }))).not.toEqual([])
    expect(errors(w({ 'unit-1': 'elvish-archer' }))).toEqual(['unit-1'])
  })
})

describe('Yu-Gi-Oh! Master Duel', () => {
  it('keeps only whole archetypes of Master Duel cards', async () => {
    const { ygoItems } = await import('../../scripts/ingest/sources/yu-gi-oh-master-duel')
    const card = (id: number, archetype: string, frameType = 'effect', formats = ['Master Duel']) => ({ id, name: `${archetype} ${id}`, archetype, frameType, desc: 'text', misc_info: [{ formats }] })
    const small = Array.from({ length: 8 }, (_, i) => card(i, 'Alpha'))
    const items = ygoItems([...small, card(20, 'Alpha', 'link'), card(21, 'Alpha', 'effect', ['TCG']), card(22, 'Beta'), card(23, 'Alpha', 'token')])
    expect(items.filter((i) => i.kind === 'archetype').map((i) => i.id)).toEqual(['alpha'])
    expect(items.filter((i) => i.kind === 'main')).toHaveLength(8)
    expect(items.filter((i) => i.kind === 'extra').map((i) => i.data)).toEqual([{ classes: ['alpha'], unique: '20' }])
    const real = dataset('yu-gi-oh-master-duel').items.find((i) => i.kind === 'main')!
    expect(errors(run('yu-gi-oh-master-duel', { class: (real.data!.classes as string[])[0]!, 'main-1': real.id, 'main-2': real.id }))).toContain('main-2')
  })
  it('publishes one copy of each card', () => {
    const builds = JSON.parse(readFileSync('data/builds/yu-gi-oh-master-duel.json', 'utf8')) as { config: { slots: Record<string, string | null> } }[]
    for (const b of builds) { const ids = Object.entries(b.config.slots).flatMap(([slot, id]) => (slot !== 'class' && id ? [id] : [])); expect(new Set(ids).size).toBe(ids.length) }
  })
  it('counts card types and keeps a deck to its archetype', () => {
    const data = dataset('yu-gi-oh-master-duel'), card = data.items.find((i) => i.kind === 'main')!
    const own = (card.data!.classes as string[])[0]!, other = data.items.find((i) => i.kind === 'archetype' && i.id !== own)!
    const m = run('yu-gi-oh-master-duel', { class: own, 'main-1': card.id }).result.metrics
    expect(m.monsters! + m.spells! + m.traps!).toBe(1)
    expect(errors(run('yu-gi-oh-master-duel', { class: other.id, 'main-1': card.id }))).toContain('main-1')
  })
})

describe('Yu-Gi-Oh! Duel Links', () => {
  it('keeps only cards of Duel Links, with an Extra Deck every player can hold', async () => {
    const { ygoItems } = await import('../../scripts/ingest/sources/yu-gi-oh-master-duel')
    const card = (id: number, archetype: string, frameType = 'effect', formats = ['Duel Links']) => ({ id, name: `${archetype} ${id}`, archetype, frameType, desc: 'text', misc_info: [{ formats }] })
    const group = (name: string, from: number, links: number) => [...Array.from({ length: 8 }, (_, i) => card(from + i, name)), ...Array.from({ length: links }, (_, i) => card(from + 20 + i, name, 'link'))]
    const items = ygoItems([...group('Alpha', 0, 5), ...group('Beta', 100, 6), card(200, 'Alpha', 'effect', ['Master Duel'])], 'Duel Links', 5)
    expect(items.filter((i) => i.kind === 'archetype').map((i) => i.id)).toEqual(['alpha'])
    expect(items.filter((i) => i.kind === 'main')).toHaveLength(8)
  })
  it('keeps a core to its archetype', () => {
    const data = dataset('yugioh-duel-links'), card = data.items.find((i) => i.kind === 'main')!
    const own = (card.data!.classes as string[])[0]!, other = data.items.find((i) => i.kind === 'archetype' && i.id !== own)!
    expect(errors(run('yugioh-duel-links', { class: own, 'main-1': card.id }))).toEqual([])
    expect(errors(run('yugioh-duel-links', { class: other.id, 'main-1': card.id }))).toContain('main-1')
  })
})

describe('Sorcery: Contested Realm', () => {
  const card = (name: string, subtypes: string[], element = 'air', type = 'Minion') => ({ id: name, name, slug: name, engine: { type, cost: 2, attack: 1, air: 0, earth: 0, fire: 0, water: 0, [element]: 2, subtypes, rules: 'text' } })
  const many = (n: number, subtype: string, element?: string) => Array.from({ length: n }, (_, i) => card(`${subtype}-${element}-${i}`, [subtype], element))
  it('groups a tribe, splits a large one by element and copies no card text', async () => {
    const { sorceryItems } = await import('../../scripts/ingest/sources/sorcery-contested-realm')
    const items = sorceryItems([...many(5, 'Demon'), ...many(20, 'Mortal', 'air'), ...many(6, 'Mortal', 'fire'), ...many(4, 'Troll'), card('a-site', ['Demon'], 'air', 'Site')])
    expect(items.filter((i) => i.kind === 'tribe').map((i) => i.name)).toEqual(['Demon', 'Mortal (Air)', 'Mortal (Fire)'])
    expect(items.filter((i) => i.kind === 'card')).toHaveLength(31)
    expect(items.find((i) => i.id === 'demon')!.effects).toEqual(['Highest element threshold in this core: Air 2'])
    expect(items.find((i) => i.kind === 'card')!.effects).toEqual([])
  })
  it('keeps a core to its tribe and adds up its cards', () => {
    const data = dataset('sorcery-contested-realm'), one = data.items.find((i) => i.kind === 'card')!
    const own = (one.data!.classes as string[])[0]!, other = data.items.find((i) => i.kind === 'tribe' && !(one.data!.classes as string[]).includes(i.id))!
    expect(run('sorcery-contested-realm', { class: own, 'card-1': one.id }).result.metrics.cost).toBe(one.stats.cost)
    expect(errors(run('sorcery-contested-realm', { class: other.id, 'card-1': one.id }))).toContain('card-1')
  })
})

describe('Fire Emblem Heroes', () => {
  it('reads each form of a hero and takes the last skill listed in each slot', async () => {
    const { fehItems } = await import('../../scripts/ingest/sources/fire-emblem-heroes')
    const form = (name: string, extra = '') => `===Stats===\n{{CharStats FEH\n|name=${name}\n|wpntype=Sword\n|unittype=Infantry\n|version=1.2\n|HP=17\n|atk=8\n|spd=6\n|def=7\n|res=4\n|HP_gr=55\n|atk_gr=60\n|spd_gr=55\n|def_gr=55\n|res_gr=30\n|-\n|weapon1=Iron Sword\n|weapon2=[[Ragnell]]\n|special1=Luna\n${extra}}}\n`
    const items = fehItems([form('Ike: A', '|passa1=Heavy Blade 1\n|passa2=Heavy Blade 2\n') + form('Ike: B'), '{{CharStats FEH\n|name=Nobody\n}}'])
    const heroes = items.filter((i) => i.kind === 'hero')
    expect(heroes.map((h) => h.name)).toEqual(['Ike: A', 'Ike: B'])
    expect(heroes[0]!.stats).toMatchObject({ hp: 17, atk: 8, atk_growth: 60 })
    expect(items.filter((i) => i.kind === 'weapon').map((i) => [i.name, i.data!.classes])).toEqual([['Ragnell', ['ike-a', 'ike-b']]])
    expect(items.filter((i) => i.kind === 'passive-a').map((i) => i.name)).toEqual(['Heavy Blade 2'])
  })
  it('gives every spelling of a movement type the same name', async () => {
    const { fehItems } = await import('../../scripts/ingest/sources/fire-emblem-heroes')
    const form = (name: string, move: string) => `{{CharStats FEH\n|name=${name}\n|unittype=${move}\n|HP=17\n|atk=8\n|spd=6\n|def=7\n|res=4\n|weapon1=Iron Sword\n}}`
    expect(fehItems([['armor', 'Armored', 'infantry', ''].map((m, n) => form(`H${n}`, m)).join('\n')]).filter((i) => i.kind === 'hero').map((h) => h.type)).toEqual(['Armored', 'Armored', 'Infantry', undefined])
  })
  it('keeps a skill to the heroes that learn it', () => {
    const data = dataset('fire-emblem-heroes'), weapon = data.items.find((i) => i.kind === 'weapon')!
    const own = weapon.data!.classes as string[], other = data.items.find((i) => i.kind === 'hero' && !own.includes(i.id))!
    expect(errors(run('fire-emblem-heroes', { class: own[0]!, weapon: weapon.id }))).toEqual([])
    expect(errors(run('fire-emblem-heroes', { class: other.id, weapon: weapon.id }))).toContain('weapon')
  })
})

describe('Arknights', () => {
  const page = `{{CharinfoV2\n|干员名=x\n|干员外文名=Amiya\n|稀有度=4\n|职业=术师\n}}\n{{属性\n|部署费用=18→20\n|阻挡数=1\n|攻击速度=1.6s\n|精英0_满级_攻击=390\n|精英2_满级_生命上限=1480\n|精英2_满级_攻击=612\n|精英2_满级_防御=121\n|精英2_满级_法术抗性=20\n|信赖加成_生命上限=200\n|信赖加成_攻击=70\n|模组1数据=max_hp:150;atk:50\n}}\n{{技能2\n|技能名=甲\n|技能名en=Chimera\n|技能7消耗=130\n|技能专精3初始=15\n|技能专精3消耗=120\n|技能专精3持续=30\n}}\n{{模组\n|名称=badge\n}}\n{{模组\n|名称=m\n|类型=CCR-Y\n}}`
  it('reads an operator at the highest elite stage, with trust, skills at mastery 3 and modules', async () => {
    const { arknightsItems } = await import('../../scripts/ingest/sources/arknights')
    const items = arknightsItems([page])
    expect(items.map((i) => [i.kind, i.name])).toEqual([['operator', 'Amiya'], ['skill', 'Chimera'], ['module', 'Amiya module CCR-Y']])
    expect(items[0]!.stats).toMatchObject({ hp: 1680, atk: 682, def: 121, res: 20, cost: 20, block: 1, interval: 1.6, rarity: 5 })
    expect(items[1]!.stats).toEqual({ sp_initial: 15, sp_cost: 120, duration: 30 })
    expect(items[2]!.stats).toEqual({ hp: 150, atk: 50 })
  })
  it('adds the module to the operator and works out attack per second', () => {
    const data = dataset('arknights'), part = data.items.find((i) => i.kind === 'module' && i.stats.atk && !i.stats.attack_speed)!
    const op = data.items.find((i) => i.id === (part.data!.classes as string[])[0])!
    const m = run('arknights', { class: op.id, module: part.id }).result.metrics
    expect(m.atk).toBe(op.stats.atk! + part.stats.atk!)
    expect(m.atk_per_second).toBeCloseTo(m.atk! / op.stats.interval!, 6)
  })
})

describe('World of Warcraft', () => {
  const profile = (actor: string, ilevel: number) => `deathknight="${actor}"\nspec=blood\nrole=tank\ntalents=CoPAAA\npotion=draught_2\nflask=flask_of_x_2\n\nactions=auto_attack\nactions+=/use_items\nactions+=/death_strike,if=x\nactions+=/heart_strike\n\nhead=grim_casque,id=1,bonus_id=2,ilevel=${ilevel}\nfinger1=band,id=2,ilevel=300\nmain_hand=fury,id=3,ilevel=310\n\n# gear_strength=1927\n# gear_crit_rating=1261\n`
  it('reads a simulation profile into gear, talents and the published totals', async () => {
    const { wowItems } = await import('../../scripts/ingest/sources/world-of-warcraft')
    const items = wowItems([{ text: profile('MID2_Death_Knight_Blood', 334), url: 'u1' }, { text: 'not a profile', url: 'u2' }])
    expect(items.map((i) => [i.kind, i.name])).toEqual([['profile', 'Blood Death Knight'], ['head', 'Grim Casque'], ['finger', 'Band'], ['main-hand', 'Fury'], ['talents', 'Talents: Blood Death Knight']])
    expect(items[0]).toMatchObject({ type: 'Death Knight', data: { totals: { strength: 1927, crit: 1261 } } })
    expect(items.at(-1)!.effects).toEqual(['Talent import string: CoPAAA', 'Consumables: Draught, Flask Of X', 'Abilities in the priority list: Death Strike, Heart Strike'])
  })
  it('publishes each profile with its own gear and nothing added', () => {
    const data = dataset('world-of-warcraft'), builds = JSON.parse(readFileSync('data/builds/world-of-warcraft.json', 'utf8')) as { config: { slots: Record<string, string | null> } }[]
    expect(builds).toHaveLength(data.items.filter((i) => i.kind === 'profile').length)
    for (const b of builds) {
      const { class: own, ...rest } = b.config.slots
      expect(Object.fromEntries(Object.entries(rest).filter(([, id]) => id))).toEqual(data.items.find((i) => i.id === own)!.data!.gear)
    }
  })
  it('shows the published totals only for the published gear', () => {
    const data = dataset('world-of-warcraft'), own = data.items.find((i) => i.kind === 'profile')!
    const gear = own.data!.gear as Record<string, string>
    const full = run('world-of-warcraft', { class: own.id, ...gear }).result.metrics
    expect(full.stamina).toBe((own.data!.totals as Record<string, number>).stamina)
    expect(full.item_level).toBeGreaterThan(200)
    const { head: _, ...rest } = gear
    expect(run('world-of-warcraft', { class: own.id, ...rest }).result.metrics.stamina).toBeNull()
  })
})

describe('AdventureQuest Worlds', () => {
  const skill = (n: string, rank: number) => `<p><strong><span style="text-decoration: underline;">${n}</span></strong><br />\n<strong>Rank Needed:</strong> ${rank}<br />\n<strong>Description:</strong> Deals &quot;damage&quot;.</p>\n`
  const page = (title: string, description: string) => `<title>${title} - AQW</title><div id="page-content"><p><strong>Description:</strong> ${description}<br />\n<strong>Skills:</strong></p>${skill('Auto Attack', 0)}${skill('Abolish', 1)}</div>`
  it('reads the skills and the recommended enhancement, and skips pages without one', async () => {
    const { aqwItems } = await import('../../scripts/ingest/sources/adventurequest-worlds')
    const items = aqwItems([
      { html: page('Paladin (Class)', 'Recommended enhancement: Hybrid. Good.'), url: 'u1' },
      { html: page('Silver Paladin', 'Recommended enhancement: Luck.'), url: 'u2' },
      { html: page('Plain (Class)', 'No advice.'), url: 'u3' },
    ])
    // The second page has the same skills as the first: it would be the same build.
    expect(items.map((i) => [i.kind, i.name])).toEqual([['class', 'Paladin'], ['enhancement', 'Hybrid']])
    expect(items[0]).toMatchObject({ type: 'Hybrid', data: { gear: { enhancement: 'enhancement-hybrid' } }, sourceUrl: 'u1' })
    expect(items[0]!.effects[1]).toBe('Abolish (rank 1): Deals "damage".')
  })
  it('publishes each class with the enhancement the wiki recommends', () => {
    const data = dataset('adventurequest-worlds'), builds = JSON.parse(readFileSync('data/builds/adventurequest-worlds.json', 'utf8')) as { config: { slots: Record<string, string> } }[]
    expect(builds.length).toBeGreaterThanOrEqual(10)
    for (const b of builds) expect(b.config.slots.enhancement).toBe((data.items.find((i) => i.id === b.config.slots.class)!.data!.gear as Record<string, string>).enhancement)
  })
})

describe('Punishing: Gray Raven', () => {
  const link = (n: string) => `<a href="/wiki/${n}" title="${n}"><img /></a>`
  const table = (names: string[]) => `<table class="wikitable" id="build"><tbody><tr>${names.map((n, i) => `<td><div class="number">0${i + 1}</div><div class="image">${link(n)}</div></td>`).join('')}</tr></tbody></table>`
  const tab = (label: string, names: string[]) => `<article class="tabber__panel" role="tabpanel" id="tabber-${label.replace(/ /g, '_')}">${table(names)}<div class="cb-title"><div>Usage</div></div><div class="cb-text"><div><ul><li>War Zone</li></ul></div></div></article>`
  const main = ['Heisen', 'Heisen', 'Heisen', 'Frederick', 'Heisen', 'Frederick']
  const page = `<div id="header">Class</div><div id="content"></div><div id="text">Attacker</div><p>Optimal Weapon: <a href="/wiki/Tonitrus" title="Tonitrus">Tonitrus</a></p><p>Optimal CUB: <a href="/wiki/Toniris" title="Toniris">Toniris</a></p><h2 id="Memory_Builds_x">Memory Builds</h2>${tab('Main Build', main)}${tab('Same Again', [...main].reverse())}${tab('Gaps', main.slice(1))}<h2 id="Weapon_Resonance">x</h2>`
  it('reads one build for each complete and distinct memory set', async () => {
    const { pgrItems } = await import('../../scripts/ingest/sources/punishing-gray-raven')
    const items = pgrItems([{ name: 'Bianca: Veritas', html: page, url: 'u' }, { name: 'No Builds: Frame', html: '<p></p>', url: 'u2' }])
    const frame = items.find((i) => i.kind === 'frame')!
    expect(items.filter((i) => i.kind === 'frame')).toHaveLength(1)
    expect(frame).toMatchObject({ name: 'Bianca: Veritas', type: 'Attacker', data: { gear: { weapon: 'weapon-tonitrus', cub: 'cub-toniris' } } })
    expect(frame.data!.builds).toEqual([{ label: 'Main Build', memories: main.map((n) => `memory-${n.toLowerCase()}`), usage: ['War Zone'], details: [] }])
  })
  it('publishes each frame with the memories the wiki recommends', () => {
    const data = dataset('punishing-gray-raven'), builds = JSON.parse(readFileSync('data/builds/punishing-gray-raven.json', 'utf8')) as { config: { slots: Record<string, string> } }[]
    expect(builds.length).toBeGreaterThanOrEqual(10)
    for (const b of builds) {
      const sets = data.items.find((i) => i.id === b.config.slots.frame)!.data!.builds as { memories: string[] }[]
      expect(sets.map((s) => s.memories)).toContainEqual([1, 2, 3, 4, 5, 6].map((n) => b.config.slots[`memory-${n}`]))
    }
  })
})

describe('MU Online', () => {
  const classes = `public enum CharacterClasses : long {
    All = 0xFFFFFFFF, DarkWizard = 0b0000_0001, GrandMaster = 0b0000_0100, DarkKnight = 0b0001_0000, BladeMaster = 0b0100_0000, DuelMaster = 0b0010_0000_0000_0000,
    AllMGs = DuelMaster, AllKnights = DarkKnight | BladeMaster,
  }`
  const n = (k: string) => `LocalizedString.FromResource(() => ItemNames.${k})`
  const code = [
    `this.CreateWeapon(0, 0, 0, 0, 1, 2, true, ${n('Kris')}, 6, 6, 11, 50, 20, 0, 0, 40, 40, 0, 0, CharacterClasses.All);`,
    `this.CreateWeapon(4, 7, 1, 0, 1, 1, false, ${n('Bolt')}, 0, 0, 0, 0, 255, 0, 0, 0, 0, 0, 0, CharacterClasses.All);`,
    `this.CreateArmor(1, 3, 2, 3, ${n('DragonArmor')}, 59, 37, 68, 120, 30, CharacterClasses.AllKnights);`,
    `this.CreateGloves(0, ${n('BronzeGloves')}, 13, 4, 4, 34, 0, 80, 20, CharacterClasses.AllKnights);`,
  ].join('\n')
  const names = ['Kris', 'Bolt', 'DragonArmor', 'BronzeGloves'].map((k) => `<data name="${k}" xml:space="preserve">\n <value>${k} &amp; co</value>\n </data>`).join('')
  it('reads item calls, adds magic gladiators where the game does and skips ammunition', async () => {
    const { muItems } = await import('../../scripts/ingest/sources/mu-online')
    const items = muItems([code], classes, names, 'u').filter((i) => i.kind !== 'class')
    expect(items.map((i) => [i.kind, i.name, i.stats, i.data!.classes])).toEqual([
      ['weapon', 'Kris & co', { damage_min: 6, damage_max: 11, attack_speed: 50 }, ['grand-master', 'blade-master', 'duel-master']],
      ['armor', 'DragonArmor & co', { defense: 37 }, ['blade-master', 'duel-master']],
      ['gloves', 'BronzeGloves & co', { defense: 4, attack_speed: 4 }, ['blade-master']],
    ])
  })
  it('keeps a shield away from a weapon two columns wide', () => {
    const data = dataset('mu-online'), wide = data.items.find((i) => i.kind === 'weapon' && i.data!.wide)!
    const master = (wide.data!.classes as string[])[0]!, shield = data.items.find((i) => i.kind === 'shield' && (i.data!.classes as string[]).includes(master))!
    expect(errors(run('mu-online', { class: master, weapon: wide.id, shield: shield.id }))).toContain('shield')
  })
  it('publishes builds for all seven class lines', () => {
    const builds = JSON.parse(readFileSync('data/builds/mu-online.json', 'utf8')) as { config: { slots: Record<string, string> } }[]
    expect(new Set(builds.map((b) => b.config.slots.class)).size).toBe(7)
  })
})

describe('Ultima Online', () => {
  const file = (name: string, parent: string, body = '') => ({ name, code: `public class ${name} : ${parent} {\n [Constructable]\n public ${name}() : base(1) { }\n ${body} }` })
  const prop = (n: string, v: string) => `public override int ${n} { get { return ${v}; } }\n`
  it('reads weapons and armour from the C# classes', async () => {
    const { uoItems } = await import('../../scripts/ingest/sources/ultima-online')
    const items = uoItems([
      file('Katana', 'BaseSword', prop('AosMinDamage', '10') + prop('AosMaxDamage', '14') + 'public override float MlSpeed { get { return 2.50f; } }'),
      file('Kryss', 'BaseSword', prop('AosMinDamage', '10') + prop('AosMaxDamage', '12') + 'public override float MlSpeed { get { return 2.0f; } }\npublic override SkillName DefSkill { get { return SkillName.Fencing; } }'),
      file('PlateChest', 'BaseArmor', prop('BasePhysicalResistance', '5')),
      file('WoodlandArms', 'BaseArmor', 'public override Race RequiredRace { get { return Race.Elf; } }'),
      file('HeaterShield', 'BaseShield'),
      file('FemalePlateChest', 'BaseArmor', prop('BasePhysicalResistance', '5') + 'public override bool AllowMaleWearer\n        {\n            get\n            {\n                return false;\n            }\n        }'),
    ], 'u').filter((i) => i.kind !== 'skill')
    expect(items.map((i) => [i.kind, i.name, i.stats, i.data!.classes])).toEqual([
      ['weapon', 'Katana', { damage_min: 10, damage_max: 14, swing_seconds: 2.5 }, ['swordsmanship']],
      ['weapon', 'Kryss', { damage_min: 10, damage_max: 12, swing_seconds: 2 }, ['fencing']],
      ['chest', 'Plate Chest', { physical: 5 }, ['swordsmanship', 'fencing', 'mace-fighting', 'archery']],
    ])
  })
  it('publishes builds for all five weapon skills', () => {
    const builds = JSON.parse(readFileSync('data/builds/ultima-online.json', 'utf8')) as { config: { slots: Record<string, string> } }[]
    expect(new Set(builds.map((b) => b.config.slots.class)).size).toBe(5)
  })
})

describe('Demon’s Souls', () => {
  it('reads plain tables and script tables', async () => {
    const { tableRows, demonsSoulsItem } = await import('../../scripts/ingest/sources/demons-souls')
    const [plain] = tableRows('<tr><th>name</th><th>damage</th><th>wt</th><th>Stats Needed<br/>Stat Bonuses</th></tr><tr><td><a>Sword</a></td><td>100/20/0<br/>(Normal)</td><td>2.0</td><td>10*/12/0/0<br/>D/E/-/-</td></tr>')
    expect(demonsSoulsItem(plain!, 'weapon', 'Dagger', 'u')).toMatchObject({ stats: { physical_attack: 100, magic_attack: 20, weight: 2 }, data: { required: { str: 10, dex: 12, magic: 0, faith: 0 } } })
    const [scripted] = tableRows("data.addColumn('string','Name');data.addColumn('number','Phys');data.addColumn('number','Wt');data.addColumn('number','Gender');data.setCell(0, 0, 'A', '<a href=x>King`s Plate</a>', {});data.setCell(0, 1, 31, '31 / 30', {});data.setCell(0, 2, 7.1, '7.1', {});data.setCell(0, 3, 1, 'Male Only', {});")
    expect(demonsSoulsItem(scripted!, 'chest', 'chest', 'u')).toMatchObject({ name: 'King’s Plate', stats: { physical_defence: 31, weight: 7.1 }, data: { only: 'male' } })
  })
  it('refuses a weapon the class cannot wield', () => {
    const data = dataset('demons-souls'), royalty = data.items.find((i) => i.kind === 'class' && i.name === 'Royalty')!
    const heavy = data.items.find((i) => i.kind === 'weapon' && (i.data!.required as { str: number }).str > royalty.stats.str!)!
    expect(errors(run('demons-souls', { class: royalty.id, weapon: heavy.id }))).toContain('weapon')
    expect(run('demons-souls', { weapon: heavy.id }).result.metrics.physical_attack).toBe(heavy.stats.physical_attack)
  })
})

describe('Cataclysm: Dark Days Ahead', () => {
  it('gives a weapon the styles that accept it, following copy-from', async () => {
    const { cddaItems } = await import('../../scripts/ingest/sources/cataclysm-dda')
    const styles = [{ type: 'martial_art', id: 'style_bo', name: { str: 'Bojutsu' }, weapon_category: ['STAVES'] }, { type: 'martial_art', id: 'style_none', name: { str: 'No style' } }]
    const objects = [
      { id: 'stick', type: 'ITEM', name: { str: 'stick' }, weight: '1 kg', melee_damage: { bash: 10 }, weapon_category: ['STAVES'], techniques: ['WBLOCK_1'] },
      { id: 'iron', type: 'ITEM', name: { str: 'iron staff' }, 'copy-from': 'stick', weight: '1500 g' },
      { id: 'odd', type: 'ITEM', name: { str: 'odd staff' }, 'copy-from': 'stick', proportional: { melee_damage: { bash: 2 } } },
    ]
    const items = cddaItems(styles, objects.map((o) => ({ ...o, url: 'https://example.org' })), 'https://example.org')
    expect(items.map((i) => i.id)).toEqual(['bojutsu', 'stick', 'iron-staff'])
    expect(items[2]).toMatchObject({ stats: { damage: 10, weight: 1500, techniques: 1 }, data: { classes: ['bojutsu'] } })
  })
  it('keeps a weapon to the styles the game lists', () => {
    const data = dataset('cataclysm-dda'), weapon = data.items.find((i) => i.kind === 'weapon')!
    const style = (weapon.data!.classes as string[])[0]!, other = data.items.find((i) => i.kind === 'style' && !(weapon.data!.classes as string[]).includes(i.id))!
    expect(run('cataclysm-dda', { class: style, weapon: weapon.id }).result.metrics.damage).toBe(weapon.stats.damage)
    expect(errors(run('cataclysm-dda', { class: other.id, weapon: weapon.id }))).toContain('weapon')
  })
})

describe('Heroes of the Storm', () => {
  it('links talents to the basic abilities the data names', async () => {
    const { heroItems } = await import('../../scripts/ingest/sources/heroes-of-the-storm')
    const items = heroItems({ name: 'Valla', abilities: { Valla: [{ name: 'Multishot', description: 'Deal damage.', hotkey: 'W', abilityId: 'Valla|W1' }] }, talents: { '4': [{ name: 'Fire At Will', description: 'Quest.', abilityLinks: ['Valla|W1'], isQuest: true }] } }, 'https://example.org')
    expect(items.map((i) => i.kind)).toEqual(['hero', 'ability', 'talent-b'])
    expect(items[2]!.data).toEqual({ classes: ['valla'], links: ['valla-multishot'], quest: true })
  })
  it('counts linked talents and keeps a hero to their own', () => {
    const data = dataset('heroes-of-the-storm'), talent = data.items.find((i) => i.kind === 'talent-a' &&(i.data!.links as string[]).includes('valla-multishot'))!
    const slots = { class: 'valla', skill: 'valla-multishot', 'talent-1': talent.id }
    expect(run('heroes-of-the-storm', slots).result.metrics.linked).toBe(1)
    expect(errors(run('heroes-of-the-storm', { ...slots, class: 'abathur' }))).toContain('talent-1')
  })
})

describe('Ragnarok Online', () => {
  const data = dataset('ragnarok-online')
  it('counts only bonuses that always apply', async () => {
    const { scriptBonuses } = await import('../../scripts/ingest/sources/ragnarok-online')
    expect(scriptBonuses('.@r = getrefine();\nbonus bStr,2;\nif (.@r > 5)\n   bonus bAtk,10;\nif (.@r > 7) {\n   bonus bDex,3;\n}\nbonus bBaseAtk,50+BaseLevel;\nbonus2 bSubEle,Ele_Fire,5;\nbonus bMaxHP,100;')).toEqual({ str: 2, max_hp: 100 })
  })
  it('leaves out game master and event items', () => expect(data.items.filter((i) => /angra manyu|ahura mazdah|boosting/i.test(i.name))).toEqual([]))
  it('keeps a job to its own gear and a shield out of a two-handed build', () => {
    const two = data.items.find((i) => i.data?.twoHanded && Number(i.data.level) <= 99 && (i.data.classes as string[] | undefined)?.includes('knight'))!, shield = data.items.find((i) => i.kind === 'shield' && Number(i.data!.level) <= 99 && (i.data!.classes as string[] | undefined)?.includes('knight'))!
    expect(errors(run('ragnarok-online', { class: 'knight', weapon: two.id }))).toEqual([])
    expect(errors(run('ragnarok-online', { class: 'knight', weapon: two.id, shield: shield.id }))).toEqual(['shield'])
  })
})

describe('Palworld', () => {
  const data = dataset('palworld'), id = (name: string) => data.items.find((i) => i.name === name)!.id
  it('adds work levels of the team and lets each species in once', () => {
    const r = run('palworld', { 'pal-1': id('Nyafia') })
    expect(r.result.metrics).toMatchObject({ handiwork: 4, mining: 0, hp: 110 })
    expect(errors(run('palworld', { 'pal-1': id('Nyafia'), 'pal-2': id('Nyafia') }))).toEqual(['pal-2'])
  })
})

describe('Terraria', () => {
  const data = dataset('terraria'), id = (name: string) => data.items.find((i) => i.name === name)!.id
  it('reads damage per second from damage, use time and critical chance', () => {
    const r = run('terraria', { weapon: id('Iron Broadsword') })
    expect(r.result.metrics.dps).toBeCloseTo((10 * 60 / 21) * 1.04, 1)
    expect(data.items.find((i) => i.name === 'Dynamite')).toBeUndefined()
  })
})

describe('Lineage II', () => {
  const data = dataset('lineage-ii'), id = (name: string) => data.items.find((i) => i.name === name)!.id
  it('keeps full body armour away from leggings and drops test weapons', () => {
    expect(data.items.filter((i) => (i.stats.p_atk ?? 0) > 1000)).toEqual([])
    const legs = data.items.find((i) => i.kind === 'legs')!
    expect(errors(run('lineage-ii', { chest: id('Full Plate Armor'), legs: legs.id }, { grade: 's' }))).toEqual(['legs'])
    expect(run('lineage-ii', { weapon: id('Short Sword') }).result.metrics.p_atk).toBe(8)
  })
})

describe('Diablo', () => {
  const base = 'uniqueBaseItem\tname\titemType\tequipType\tdropRate\tminDamage\tmaxDamage\tminArmor\tmaxArmor\tminStrength\tminMagic\tminDexterity\nAXE\tAxe\tAxe\tTwo-handed\t1\t4\t12\t0\t0\t22\t0\t0\nCAP\tCap\tHelm\tHelm\t1\t0\t0\t1\t3\t100\t0\t0\n'
  const unique = 'name\tuniqueBaseItem\tpower0\tpower0.value1\tpower0.value2\tpower1\tpower1.value1\tpower1.value2\nTest Axe\tAXE\tDAMP\t100\t100\tSTR_CURSE\t5\t10\n'
  const max = (str: number) => `Attribute\tValue\nmaxStr\t${str}\nmaxMag\t50\nmaxDex\t60\n`
  it('gives a unique the numbers of its base item and its powers at the best roll', async () => {
    const { diabloItems } = await import('../../scripts/ingest/sources/diablo')
    const items = diabloItems(base, unique, { warrior: max(250), rogue: max(55), sorcerer: max(45) }, 'u')
    expect(items.find((i) => i.id === 'test-axe')).toMatchObject({ stats: { damage_min: 4, damage_max: 12, damage_pct: 100, str: -5 }, data: { twoHanded: true, classes: ['warrior', 'rogue', 'sorcerer'] } })
    expect(items.find((i) => i.id === 'cap')!.data!.classes).toEqual(['warrior'])
  })
  it('does not give a shield to a two-handed weapon', () => {
    const items = dataset('diablo').items, two = items.find((i) => i.kind === 'weapon' && i.data!.twoHanded)!, shield = items.find((i) => i.kind === 'shield')!
    expect(errors(run('diablo', { class: 'warrior', weapon: two.id, shield: shield.id }))).not.toEqual([])
  })
})

describe('NetHack', () => {
  it('reads weapons and armour from the object table and leaves thrown weapons out', async () => {
    const { nethackItems } = await import('../../scripts/ingest/sources/nethack')
    const items = nethackItems('WEAPON("dart", None,\n  1, 1, 0, 60, 1, 2, 3, 2, 0, P, -P_DART, IRON, HI_METAL),\nWEAPON("tsurugi", "long samurai sword",\n  0, 0, 1, 0, 60, 500, 16, 8, 2, S, P_TWO_HANDED_SWORD,\n  METAL, HI_METAL),\n#if 0\nHELM("never", None, 1, 0, 0, 0, 0, 3, 1, 9, 0, CLOTH, C),\n#endif\nHELM("orcish helm", "iron skull cap", /* note */\n  0, 0, 0, 6, 1, 30, 10, 9, 0, IRON, CLR_BLACK),\n')
    expect(items.map((i) => i.id)).toEqual(['tsurugi', 'orcish-helm'])
    expect(items[0]!.stats).toMatchObject({ damage_small: 8.5, damage_large: 4.5, to_hit: 2, weight: 60 })
    expect(items[1]!.stats).toEqual({ protection: 1, cancellation: 0, weight: 30 })
  })
  it('does not give a shield to a two-handed weapon', () => {
    const items = dataset('nethack').items, two = items.find((i) => i.data?.twoHanded)!, shield = items.find((i) => i.kind === 'shield')!
    expect(errors(run('nethack', { weapon: two.id, shield: shield.id }))).not.toEqual([])
  })
})

describe('Dungeon Crawl Stone Soup', () => {
  it('reads the item tables and leaves out removed and oversized items', async () => {
    const { crawlItems } = await import('../../scripts/ingest/sources/dungeon-crawl-stone-soup')
    const items = crawlItems([
      '{ WPN_CLUB, "club", 5, 3, 13,\n SK_MACES_FLAILS, SIZE_LITTLE, SIZE_LITTLE, MI_NONE,',
      '#if TAG_MAJOR_VERSION == 34\n{ WPN_HAMMER, "hammer", 7, 3, 13,\n SK_MACES_FLAILS, SIZE_LITTLE, SIZE_LITTLE, MI_NONE,\n#endif',
      '{ WPN_GIANT_CLUB, "giant club", 20, -6, 16,\n SK_MACES_FLAILS, SIZE_LARGE, NUM_SIZE_LEVELS, MI_NONE,',
      '{ ARM_KITE_SHIELD, "kite shield", 8, -100, 70,\n SLOT_OFFHAND, SIZE_SMALL, SIZE_LARGE, true },',
      '    DRAGON_ARMOUR(FIRE, "fire", 8, -110, 500,',
    ].join('\n'))
    expect(items.map((i) => i.id)).toEqual(['club', 'kite-shield', 'fire-dragon-scales'])
    expect(items[1]!.stats).toEqual({ shield: 8, encumbrance: 10 })
    expect(crawlItems('{ WPN_GREAT_MACE, "great mace", 17, -4, 17,\n SK_MACES_FLAILS, SIZE_MEDIUM, NUM_SIZE_LEVELS, MI_NONE,')[0]!.data!.twoHanded).toBe(true)
    expect(items[2]!.stats).toEqual({ ac: 8, encumbrance: 11 })
  })
  it('does not give a shield to a two-handed weapon', () => {
    const items = dataset('dungeon-crawl-stone-soup').items, two = items.find((i) => i.data?.twoHanded)!, shield = items.find((i) => i.kind === 'shield')!
    expect(errors(run('dungeon-crawl-stone-soup', { weapon: two.id, shield: shield.id }))).not.toEqual([])
  })
})

describe('Shattered Pixel Dungeon', () => {
  it('reads level 0 damage from the weapon class, falling back to the parent class', async () => {
    const { spdWeapon } = await import('../../scripts/ingest/sources/shattered-pixel-dungeon')
    const parent = 'public int min(int lvl) {\n return  tier +  //base\n lvl;\n}\npublic int max(int lvl) {\n return  5*(tier+1) +\n lvl*(tier+1);\n}\n'
    expect(spdWeapon('{\n tier = 1;\n DLY = 0.5f; //2x speed\n}\npublic int max(int lvl) {\n return Math.round(2.5f*(tier+1)) +\n lvl*Math.round(0.5f*(tier+1));\n}\n', parent))
      .toEqual({ tier: 1, damage_min: 1, damage_max: 5, damage_turn: 6, accuracy: 1, delay: 0.5, reach: 1 })
  })
  it('adds the weapon and the armor', () => {
    const items = dataset('shattered-pixel-dungeon').items, id = (name: string) => items.find((i) => i.name === name)!.id
    const r = run('shattered-pixel-dungeon', { weapon: id('Greataxe'), armor: id('Plate armor') })
    expect(r.result.metrics).toMatchObject({ damage_turn: 25, block_max: 10 })
  })
})

describe('Pokémon main series', () => {
  it('counts damage against every type, with the bonus for the same type', () => {
    const r = run('pokemon-red-blue-yellow', { pokemon: 'charizard', 'move-1': 'flamethrower' })
    expect(errors(r)).toEqual([])
    expect(r.result.metrics.super_effective).toBe(3)
  })
  it('refuses a move the Pokémon cannot learn in that generation', () => {
    expect(errors(run('pokemon-red-blue-yellow', { pokemon: 'charizard', 'move-1': 'surf' }))).toEqual(['move-1'])
    expect(errors(run('pokemon-red-blue-yellow', { pokemon: 'charizard', 'move-1': 'flamethrower', 'move-2': 'flamethrower' }))).toEqual(['move-2'])
  })
})
