import type { GameDataset, GameItem } from './types'

export interface ItemChange { id: string; name: string; fields: { field: string; before: unknown; after: unknown }[] }
export interface DatasetDiff { added: string[]; removed: string[]; changed: ItemChange[] }

function fieldsOf(item: GameItem): Record<string, unknown> {
  return { kind: item.kind, name: item.name, type: item.type ?? '', ...Object.fromEntries(Object.entries(item.stats).map(([k, v]) => [`stats.${k}`, v])), effects: item.effects.join('\n'), data: JSON.stringify(item.data ?? {}) }
}

/** What changed between two versions of a game's data. Drives buff/nerf notes and stale-build detection. */
export function diffDatasets(before: Pick<GameDataset, 'items'>, after: Pick<GameDataset, 'items'>): DatasetDiff {
  const old = new Map(before.items.map((i) => [i.id, i])), now = new Map(after.items.map((i) => [i.id, i]))
  const changed: ItemChange[] = []
  for (const [id, item] of now) {
    const prev = old.get(id)
    if (!prev) continue
    const a = fieldsOf(prev), b = fieldsOf(item)
    const fields = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).map((field) => ({ field, before: a[field] ?? null, after: b[field] ?? null }))
    if (fields.length) changed.push({ id, name: item.name, fields })
  }
  return { added: [...now.keys()].filter((id) => !old.has(id)), removed: [...old.keys()].filter((id) => !now.has(id)), changed }
}
