import { byName, json, path, table, type Source } from '../lib'

type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any

/** Gems are listed by their base item; the base item's picture is the gem's icon. Only exact names are matched. */
const root = 'https://repoe-fork.github.io'

export default (async () => {
  const [gems, bases] = await Promise.all(['gems', 'base_items'].map((f) => json(`${root}/${f}.min.json`)))
  const art = (id: string | undefined) => { const dds = id && (bases as Any)[id]?.visual_identity?.dds_file; return dds ? `${root}/${path(dds.replace(/\.dds$/, '.png'))}` : undefined }
  // Supports are listed as "Added Fire Damage Support"; the item is called "Added Fire Damage".
  const name = (g: Any) => (g.is_support ? String(g.display_name).replace(/ Support$/, '') : (g.active_skill?.display_name ?? g.display_name))
  const rows = Object.values<Any>(gems).map((g) => [name(g), art(g.base_item?.id)] as [string, string | undefined])
  return byName(table(rows))
}) satisfies Source
