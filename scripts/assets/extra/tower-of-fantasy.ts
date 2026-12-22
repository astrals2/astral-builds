// Weapon and matrix icons from tof-tools (MIT-licensed repository), matched by item id.
import { json, key, path, type Item, type Source } from '../lib'

const REPO = 'apache1123/tof-tools', SHA = 'e8429b63d7188c7480b1f69431f9392a74e9f131'
const raw = (file: string) => `https://raw.githubusercontent.com/${REPO}/${SHA}/${path(file)}`

export default (async () => {
  const { tree } = (await json(`https://api.github.com/repos/${REPO}/git/trees/${SHA}?recursive=1`)) as { tree: { path: string }[] }
  const icons = (dir: string) => new Map(tree.map((t) => t.path).filter((f) => f.startsWith(dir) && /\.(png|webp)$/i.test(f) && !f.slice(dir.length).includes('/')).map((f) => [key(f.split('/').pop()!.replace(/\.(png|webp)$/i, '')), raw(f)]))
  const weapons = icons('public/icons/weapons/')
  const matrices = icons('public/icons/matrices/')
  return (item: Item) => {
    if (item.kind === 'weapon') return weapons.get(key(item.id))
    if (item.kind === 'matrix') return matrices.get(key(item.id.replace(/^matrix-/, '')))
    return undefined
  }
}) satisfies Source
