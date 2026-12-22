import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, slugify, today, uniqueIds } from '../util'

const TAG = 'NetHack-3.6.7_Released'
const SOURCE = `https://github.com/NetHack/NetHack/blob/${TAG}/src/objects.c`

/** Where each armour macro keeps weight, resulting armour class and magic cancellation. */
const ARMOUR: Record<string, { kind: string; wt: number; ac: number; mc: number }> = {
  HELM: { kind: 'helm', wt: 7, ac: 9, mc: 10 }, CLOAK: { kind: 'cloak', wt: 7, ac: 9, mc: 10 },
  GLOVES: { kind: 'gloves', wt: 7, ac: 9, mc: 10 }, BOOTS: { kind: 'boots', wt: 7, ac: 9, mc: 10 },
  SHIELD: { kind: 'shield', wt: 8, ac: 10, mc: 11 }, ARMOR: { kind: 'suit', wt: 8, ac: 10, mc: 11 },
}

export function nethackItems(source: string): GameItem[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^#if 0[\s\S]*?^#endif.*$/gm, '')
  const out: GameItem[] = []
  for (const [, macro, body] of code.matchAll(/^(WEAPON|HELM|CLOAK|SHIELD|GLOVES|BOOTS|ARMOR|DRGN_ARMR)\(([\s\S]*?)\),\s*$/gm)) {
    const a = body!.split(',').map((s) => s.trim())
    const name = clean(a[0]!.replace(/"/g, ''), 80), num = (i: number) => {
      const n = Number(a[i])
      if (!Number.isFinite(n)) throw new Error(`NetHack ${name}: "${a[i]}" is not a number`)
      return n
    }
    const item = (kind: string, stats: Record<string, number>, data?: Record<string, unknown>, type?: string): GameItem =>
      ({ id: slugify(name), kind, name, ...(type && { type }), stats, effects: [], tags: [], sourceUrl: SOURCE, ...(data && { data }) })
    if (macro === 'WEAPON') {
      const skill = a[12]!
      // A negative skill marks what is thrown, not wielded.
      if (skill.startsWith('-')) continue
      const small = num(8), large = num(9)
      out.push(item('weapon', { damage_small: (small + 1) / 2, damage_large: (large + 1) / 2, to_hit: num(10), weight: num(6) }, { twoHanded: num(4) === 1 }, skill.replace('P_', '').replace(/_/g, ' ').toLowerCase()))
    } else if (macro === 'DRGN_ARMR') {
      out.push(item('suit', { protection: 10 - num(4), cancellation: 0, weight: 40 }))
    } else {
      const m = ARMOUR[macro!]!
      const kind = macro === 'ARMOR' && a[12] === 'ARM_SHIRT' ? 'shirt' : m.kind
      out.push(item(kind, { protection: 10 - num(m.ac), cancellation: num(m.mc), weight: num(m.wt) }))
    }
  }
  return uniqueIds(out)
}

export async function nethack(): Promise<GameDataset> {
  const items = nethackItems(await getText(`https://raw.githubusercontent.com/NetHack/NetHack/${TAG}/src/objects.c`))
  if (items.length < 100) throw new Error('NetHack: the object table gave too few items')
  return { game: 'nethack', version: '3.6.7', generatedAt: new Date().toISOString(), aux: {}, items,
    sources: [{ id: 'nethack-objects', name: 'NetHack 3.6.7 object table', url: SOURCE, type: 'public_dataset', licence: 'NetHack General Public License', reliability: 'high', verifiedAt: today(), notes: 'Official source code. Base numbers of weapons and armour only.' }] }
}
