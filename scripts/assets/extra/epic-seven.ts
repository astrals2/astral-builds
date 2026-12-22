import { json, key, path, type Source } from '../lib'

type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any

/** Pictures in the calculator's repository, matched by name: heroes and artifacts each have a folder. */
const repo = 'dandancow874/epic7-calc-mobile'
const folders: Record<string, { dir: string; strip: RegExp }> = {
  hero: { dir: 'public/assets/heroes', strip: /(-icon)?\.png$/i },
  artifact: { dir: 'public/assets/artifacts', strip: /\.png$/i },
}

export default (async () => {
  const tables = new Map<string, Map<string, string>>()
  for (const [kind, { dir, strip }] of Object.entries(folders)) {
    const listing: Any[] = await json(`https://api.github.com/repos/${repo}/contents/${dir}`)
    tables.set(kind, new Map(listing.filter((f) => f.type === 'file' && /\.png$/i.test(f.name)).map((f) => [key(f.name.replace(strip, '')), `https://raw.githubusercontent.com/${repo}/HEAD/${path(dir, f.name)}`])))
  }
  return (item) => tables.get(item.kind)?.get(key(item.name))
}) satisfies Source
