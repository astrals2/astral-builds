import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { nums, round, slugify, today } from '../util'

/* eslint-disable @typescript-eslint/no-explicit-any -- upstream payloads are untyped; output is validated by datasetSchema */
type Any = any
export const AFFINITIES: Record<number, string> = { [-1]: 'Unique', 0: 'Standard', 1: 'Heavy', 2: 'Keen', 3: 'Quality', 4: 'Fire', 5: 'Flame Art', 6: 'Lightning', 7: 'Sacred', 8: 'Magic', 9: 'Cold', 10: 'Poison', 11: 'Blood', 12: 'Occult' }
const TYPES: Record<number, string> = { 1: 'Dagger', 3: 'Straight Sword', 5: 'Greatsword', 7: 'Colossal Sword', 9: 'Curved Sword', 11: 'Curved Greatsword', 13: 'Katana', 14: 'Twinblade', 15: 'Thrusting Sword', 16: 'Heavy Thrusting Sword', 17: 'Axe', 19: 'Greataxe', 21: 'Hammer', 23: 'Great Hammer', 24: 'Flail', 25: 'Spear', 28: 'Great Spear', 29: 'Halberd', 31: 'Reaper', 35: 'Fist', 37: 'Claw', 39: 'Whip', 41: 'Colossal Weapon', 50: 'Light Bow', 51: 'Bow', 53: 'Greatbow', 55: 'Crossbow', 56: 'Ballista', 57: 'Glintstone Staff', 61: 'Sacred Seal', 65: 'Small Shield', 67: 'Medium Shield', 69: 'Greatshield', 87: 'Torch', 88: 'Hand-to-Hand', 89: 'Perfume Bottle', 90: 'Thrusting Shield', 91: 'Throwing Blade', 92: 'Backhand Blade', 93: 'Light Greatsword', 94: 'Great Katana', 95: 'Beast Claw' }

export async function eldenRing(): Promise<GameDataset> {
  const reg = await getJson<Any>('https://raw.githubusercontent.com/ThomasJClark/elden-ring-weapon-calculator/master/public/regulation-vanilla-v1.17.js')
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
    return {
      id: slugify(name), kind: 'weapon', name, type: TYPES[base.weaponType] ?? 'Other', effects: [], tags: [base.dlc && 'Shadow of the Erdtree', base.paired && 'Paired'].filter(Boolean) as string[],
      stats: nums({ attack_physical: dmg[0], attack_magic: dmg[1], attack_fire: dmg[2], attack_lightning: dmg[3], attack_holy: dmg[4],
        ...Object.fromEntries(Object.entries(base.requirements).map(([k, v]) => [`req_${k}`, v])),
        ...Object.fromEntries(Object.entries(sc).map(([k, v]) => [`scale_${k}`, round((v as number) * 100, 1)])) }),
      sourceUrl: typeof base.url === 'string' && base.url.startsWith('https://') ? base.url : undefined,
      data: {
        weaponType: base.weaponType, requirements: base.requirements, paired: !!base.paired, caster: base.sorceryTool ? 'sorcery' : base.incantationTool ? 'incantation' : null,
        affinities: Object.fromEntries(variants.map((v) => [AFFINITIES[v.affinityId] ?? `Affinity ${v.affinityId}`, { attack: v.attack, scaling: v.attributeScaling, status: v.statusSpEffectParamIds ?? [], reinforce: v.reinforceTypeId, correct: v.attackElementCorrectId, graphs: v.calcCorrectGraphIds ?? {} }])),
      },
    }
  })
  const pick = (o: Any, ids: Set<number>) => Object.fromEntries([...ids].filter((i) => o[i]).map((i) => [i, o[i]]))
  return {
    game: 'elden-ring', version: 'Regulation 1.17', generatedAt: today(), items,
    aux: { graphs: pick(reg.calcCorrectGraphs, usedG), corrects: pick(reg.attackElementCorrects, usedC), reinforce: pick(reg.reinforceTypes, usedR), statusParams: pick(reg.statusSpEffectParams, usedS), scalingTiers: reg.scalingTiers },
    sources: [{ id: 'er-calc', name: 'elden-ring-weapon-calculator regulation data', url: 'https://github.com/ThomasJClark/elden-ring-weapon-calculator', type: 'public_dataset', licence: 'MIT', reliability: 'high', verifiedAt: today(), notes: 'Extracted from the game regulation file, version 1.17.' }],
  }
}
