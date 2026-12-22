import type { GameDataset, GameItem } from '../../../src/core/types'
import { getBytes, getJson, getText } from '../http'
import { clean, nums, parseCsv, round, slugify, today, unzip } from '../util'

/* eslint-disable @typescript-eslint/no-explicit-any -- upstream payloads are untyped; output is validated by datasetSchema */
type Any = any
export const AFFINITIES: Record<number, string> = { [-1]: 'Unique', 0: 'Standard', 1: 'Heavy', 2: 'Keen', 3: 'Quality', 4: 'Fire', 5: 'Flame Art', 6: 'Lightning', 7: 'Sacred', 8: 'Magic', 9: 'Cold', 10: 'Poison', 11: 'Blood', 12: 'Occult' }
const TYPES: Record<number, string> = { 1: 'Dagger', 3: 'Straight Sword', 5: 'Greatsword', 7: 'Colossal Sword', 9: 'Curved Sword', 11: 'Curved Greatsword', 13: 'Katana', 14: 'Twinblade', 15: 'Thrusting Sword', 16: 'Heavy Thrusting Sword', 17: 'Axe', 19: 'Greataxe', 21: 'Hammer', 23: 'Great Hammer', 24: 'Flail', 25: 'Spear', 28: 'Great Spear', 29: 'Halberd', 31: 'Reaper', 35: 'Fist', 37: 'Claw', 39: 'Whip', 41: 'Colossal Weapon', 50: 'Light Bow', 51: 'Bow', 53: 'Greatbow', 55: 'Crossbow', 56: 'Ballista', 57: 'Glintstone Staff', 61: 'Sacred Seal', 65: 'Small Shield', 67: 'Medium Shield', 69: 'Greatshield', 87: 'Torch', 88: 'Hand-to-Hand', 89: 'Perfume Bottle', 90: 'Thrusting Shield', 91: 'Throwing Blade', 92: 'Backhand Blade', 93: 'Light Greatsword', 94: 'Great Katana', 95: 'Beast Claw' }

type Row = Record<string, string>
const PARAMS = 'https://raw.githubusercontent.com/EldenRingDatabase/erdb/master/src/erdb/data/gamedata/1.10.0.zip'
const ARSENAL = 'https://raw.githubusercontent.com/FueledByRedBull/tarnisheds-arsenal/main/data/phase1'
const ELEMENTS = { physical: 'neutral', magic: 'magic', fire: 'fire', lightning: 'thunder', holy: 'dark' } as const
const PVE = { physical: 'Physics', magic: 'Magic', fire: 'Fire', lightning: 'Thunder', holy: 'Dark' } as const
const STATUS_FIELDS = { vigor: 'LifeForce', mind: 'Willpower', endurance: 'Endure', str: 'Strength', dex: 'Dexterity', int: 'Magic', fai: 'Faith', arc: 'Luck' }

/** The part of an equipment effect that is always active, in numbers. Anything with a condition is left out. */
function passive(rows: (Row | undefined)[]) {
  const out: Any = {}
  // A multiplier of 0 is an unset field in these tables, not "none at all".
  const times = (key: string, v: number) => { if (v > 0 && v !== 1) out[key] = round((out[key] ?? 1) * v, 6) }
  for (const e of rows) {
    if (!e || !['0', '71'].includes(e.stateInfo!) || e.conditionHp !== '-1' || e.conditionHpRate !== '-1' || e.invocationConditionsStateChange1 !== '0') continue
    const kinds = [e.magicSubCategoryChange1, e.magicSubCategoryChange2, e.magicSubCategoryChange3].filter((k) => k !== '0'), attack = Number(e.physicsAttackRate)
    if (kinds.length) {
      // 111 and 112 are the two halves of "skills"; every other category is one kind of attack.
      if (kinds.includes('111') && kinds.includes('112') && attack > 1) times('skill', attack)
      continue
    }
    if (e.wepParamChange === '3' && attack !== 1) { times(e.magParamChange === '1' ? 'sorcery' : 'incantation', attack); continue }
    for (const [id, f] of Object.entries(STATUS_FIELDS)) if (Number(e[`add${f}Status`])) (out.attributes ??= {})[id] = (out.attributes[id] ?? 0) + Number(e[`add${f}Status`])
    times('hp', Number(e.maxHpRate)); times('load', Number(e.equipWeightChangeRate)); times('poise', Number(e.toughnessDamageCutRate)); times('attack_physical', Number(e.physicsAttackPowerRate))
    for (const [t, f] of Object.entries(ELEMENTS)) {
      const v = Number(e[`${f}DamageCutRate`]) * Number(e[`defEnemyDmgCorrectRate_${PVE[t as 'fire']}`])
      if (v > 0 && v !== 1) (out.taken ??= {})[t] = round((out.taken[t] ?? 1) * v, 6)
    }
  }
  return out
}

/** Armour, talismans and ashes of war, plus the curves that turn vigor into HP and endurance into equip load. */
async function equipment() {
  const files = ['EquipParamProtector.csv', 'EquipParamAccessory.csv', 'SpEffectParam.csv', 'CalcCorrectGraph.csv', 'ProtectorName.fmg.xml', 'AccessoryName.fmg.xml', 'AccessoryInfo.fmg.xml']
  const zip = unzip(await getBytes(PARAMS), files), table = (f: string) => parseCsv(zip.get(f)!, ';')
  const names = (f: string) => new Map([...zip.get(f)!.matchAll(/<text id="(\d+)">([\s\S]*?)<\/text>/g)].map((m) => [m[1]!, clean(m[2]!.replace(/&amp;/g, '&'))]))
  const effects = new Map(table('SpEffectParam.csv').map((r) => [r['Row ID']!, r])), armour = names('ProtectorName.fmg.xml'), talismans = names('AccessoryName.fmg.xml'), info = names('AccessoryInfo.fmg.xml')
  // Rows marked [ERROR] and the Ragged set are in the files but cannot be obtained; the first five rows are the bare body.
  const real = (id: string, name: string | undefined): name is string => !!name && !/^\[ERROR\]|^%null%|^Ragged /.test(name) && Number(id) >= 1000 && !/^10[0-3]00$/.test(id)
  const items: GameItem[] = []
  for (const a of table('EquipParamProtector.csv')) {
    // The equip flags put four pieces on the head by mistake; the category is right for all of them.
    const id = a['Row ID']!, name = armour.get(id), kind = ['head', 'chest', 'arms', 'legs'][Number(a.protectorCategory)]
    if (!real(id, name) || !kind) continue
    const taken = Object.fromEntries(Object.entries(ELEMENTS).map(([t, f]) => [t, Number(a[`${f}DamageCutRate`])]))
    const poise = round(Number(a.toughnessCorrectRate) * 1000, 1)
    items.push({
      id: slugify(name), kind, name, effects: [], tags: [], sourceUrl: 'https://github.com/EldenRingDatabase/erdb',
      stats: nums({ weight: Number(a.weight), poise, ...Object.fromEntries(Object.entries(taken).map(([t, v]) => [`neg_${t}`, round((1 - v) * 100, 1)])), immunity: Number(a.resistPoison), robustness: Number(a.resistBlood), focus: Number(a.resistSleep), vitality: Number(a.resistCurse) }),
      data: { taken, passive: passive([a.residentSpEffectId, a.residentSpEffectId2, a.residentSpEffectId3].map((e) => effects.get(e!))) },
    })
  }
  for (const a of table('EquipParamAccessory.csv')) {
    const id = a['Row ID']!, name = talismans.get(id)
    if (!real(id, name)) continue
    items.push({ id: slugify(name), kind: 'talisman', name, stats: nums({ weight: Number(a.weight) }), effects: [info.get(id) ?? ''].filter(Boolean), tags: [], sourceUrl: 'https://github.com/EldenRingDatabase/erdb', data: { group: Number(a.accessoryGroup), passive: passive([effects.get(a.refId!)]) } })
  }
  const curves = table('CalcCorrectGraph.csv'), curve = (id: string) => {
    const r = curves.find((x) => x['Row ID'] === id)!
    return [0, 1, 2, 3, 4].map((i) => ({ maxVal: Number(r[`stageMaxVal${i}`]), maxGrowVal: Number(r[`stageMaxGrowVal${i}`]), adjPt: Number(r[`adjPt_maxGrowVal${i}`]) }))
  }
  return { items, curves: { hp: curve('100'), load: curve('220') } }
}

/** Which weapons take which ash, and the motion value of its strongest hit for each weapon type. */
async function ashes() {
  const [list, attacks, weapons] = (await Promise.all(['aow', 'aow_attack_data', 'weapons'].map((f) => getText(`${ARSENAL}/${f}.csv`)))).map((t) => parseCsv(t)) as [Row[], Row[], Row[]]
  const rows = Map.groupBy(attacks, (r) => r.aow_id!)
  const items: GameItem[] = list.map((a) => {
    const hits: Record<string, number> = {}
    for (const h of rows.get(a.aow_id!) ?? []) {
      // Hits with their own flat damage scale in a way the sheet does not give, so they are not counted.
      if (h.is_lacking_fp !== '0' || h.is_damaging !== '1' || ['physical', 'magic', 'fire', 'lightning', 'holy'].some((t) => Number(h[`attack_base_${t}`]) > 0)) continue
      const type = h.variant_weapon_type || 'any', mv = Number(h.physical_mv)
      if (mv > (hits[type] ?? 0)) hits[type] = mv
    }
    return { id: slugify(a.name!), kind: 'ash', name: a.name!, stats: nums({ motion_value: hits.any }), effects: [], tags: [], sourceUrl: 'https://github.com/FueledByRedBull/tarnisheds-arsenal', data: { types: a.valid_weapon_types!.split('|'), affinities: a.valid_affinities!.split('|'), hits } }
  })
  const plain = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return { items, weapons: new Map(weapons.map((w) => [plain(w.name!), { weight: Number(w.weight), types: w.weapon_type_keys!.split('|'), ash: w.can_change_aow === '1', skill: w.native_skill_name! }])), plain }
}

export async function eldenRing(): Promise<GameDataset> {
  const reg = await getJson<Any>('https://raw.githubusercontent.com/ThomasJClark/elden-ring-weapon-calculator/master/public/regulation-vanilla-v1.17.js')
  const [gear, aow] = await Promise.all([equipment(), ashes()])
  const byWeapon = new Map<string, Any[]>()
  for (const w of reg.weapons) byWeapon.set(w.weaponName, [...(byWeapon.get(w.weaponName) ?? []), w])
  const usedR = new Set<number>(), usedC = new Set<number>(), usedG = new Set<number>([0, 6]), usedS = new Set<number>()
  const items: GameItem[] = [...byWeapon].map(([name, variants]) => {
    const base = variants.find((v) => v.affinityId === 0) ?? variants[0]
    const dmg = Object.fromEntries(base.attack), sc = Object.fromEntries(base.attributeScaling)
    for (const v of variants) {
      usedR.add(v.reinforceTypeId); usedC.add(v.attackElementCorrectId)
      Object.values(v.calcCorrectGraphIds ?? {}).forEach((g) => usedG.add(g as number))
      const levels = reg.reinforceTypes[v.reinforceTypeId]
      ;(v.statusSpEffectParamIds ?? []).forEach((id: number, i: number) => { if (id) for (const l of levels) usedS.add(id + (l[`statusSpEffectId${i + 1}`] ?? 0)) })
    }
    const more = aow.weapons.get(aow.plain(name))
    return {
      id: slugify(name), kind: 'weapon', name, type: TYPES[base.weaponType] ?? 'Other', effects: more && more.skill !== 'No Skill' ? [`Skill: ${clean(more.skill)}`] : [], tags: [base.dlc && 'Shadow of the Erdtree', base.paired && 'Paired'].filter(Boolean) as string[],
      stats: nums({ weight: more?.weight, attack_physical: dmg[0], attack_magic: dmg[1], attack_fire: dmg[2], attack_lightning: dmg[3], attack_holy: dmg[4],
        ...Object.fromEntries(Object.entries(base.requirements).map(([k, v]) => [`req_${k}`, v])),
        ...Object.fromEntries(Object.entries(sc).map(([k, v]) => [`scale_${k}`, round((v as number) * 100, 1)])) }),
      sourceUrl: typeof base.url === 'string' && base.url.startsWith('https://') ? base.url : undefined,
      data: {
        weaponType: base.weaponType, ashTypes: more?.ash ? more.types : [], requirements: base.requirements, paired: !!base.paired, caster: base.sorceryTool ? 'sorcery' : base.incantationTool ? 'incantation' : null,
        affinities: Object.fromEntries(variants.map((v) => [AFFINITIES[v.affinityId] ?? `Affinity ${v.affinityId}`, { attack: v.attack, scaling: v.attributeScaling, status: v.statusSpEffectParamIds ?? [], reinforce: v.reinforceTypeId, correct: v.attackElementCorrectId, graphs: v.calcCorrectGraphIds ?? {} }])),
      },
    }
  })
  const pick = (o: Any, ids: Set<number>) => Object.fromEntries([...ids].filter((i) => o[i]).map((i) => [i, o[i]]))
  return {
    game: 'elden-ring', version: 'Regulation 1.17', generatedAt: today(), items: [...items, ...gear.items, ...aow.items],
    aux: { graphs: pick(reg.calcCorrectGraphs, usedG), corrects: pick(reg.attackElementCorrects, usedC), reinforce: pick(reg.reinforceTypes, usedR), statusParams: pick(reg.statusSpEffectParams, usedS), scalingTiers: reg.scalingTiers, curves: gear.curves },
    sources: [{ id: 'er-calc', name: 'elden-ring-weapon-calculator regulation data', url: 'https://github.com/ThomasJClark/elden-ring-weapon-calculator', type: 'public_dataset', licence: 'MIT', reliability: 'high', verifiedAt: today(), notes: 'Extracted from the game regulation file, version 1.17.' },
      { id: 'erdb', name: 'ERDB', url: 'https://github.com/EldenRingDatabase/erdb', type: 'public_dataset', licence: 'MIT', reliability: 'high', verifiedAt: today(), notes: 'Armour, talismans and the HP and equip load curves, from the game files of patch 1.10. Nothing from Shadow of the Erdtree.' },
      { id: 'tarnisheds-arsenal', name: "Tarnished's Arsenal", url: 'https://github.com/FueledByRedBull/tarnisheds-arsenal', type: 'public_dataset', licence: 'MIT', reliability: 'high', verifiedAt: today(), notes: 'Ashes of war, motion values and weapon weights, from regulation 1.17.2.' }],
  }
}
